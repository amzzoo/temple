#!/usr/bin/env bash
# 静山寺 · EC2 安装脚本（Ubuntu 22.04 / 24.04）。可以安全地重复执行。
#
# 第一次（在项目文件夹里执行）：
#   sudo bash deploy/setup-ec2.sh --domain jingshan.example.com --email you@example.com \
#        --deploy-key "ssh-ed25519 AAAA... github-deploy"
# 以后更新安装（不带参数，会读取上次保存的设定）：
#   sudo bash deploy/setup-ec2.sh
# 其他选项：
#   --cloudflare     域名开了 Cloudflare 代理（橙色云朵）时加上，才能看到访客的真实 IP
#   --no-cloudflare  关闭 Cloudflare 代理配置
#   --no-domain      暂时没有域名，只用 http://IP 访问（不安全，只适合测试）
# 连线容量（#200；给了就存进 /etc/jingshan.env，之后不带参数照旧；系统已经比这高的不调低）：
#   --nginx-connections N   每个 Nginx worker 的连线数（默认 32768）
#   --nginx-nofile N        每个 Nginx worker 能开的文件数（默认 65536，要 ≥ 上一项）
#   --listen-backlog N      Nginx、Node 的 listen backlog，和 somaxconn、tcp_max_syn_backlog（默认 16384）
#   --port-range 低-高      本机连出去的临时端口范围（默认 10240-65535；只放宽，新的那一段有服务在听就不放宽）
#   --ws-per-ip N           /ws 每个 IP 同时几条连线（Nginx 防洪，默认 200；业务上的人数上限是后台的 maxPerIp，#200 方案 A）
#   --ws-rate N --ws-burst N  /ws 每个 IP 每秒新开几条、可以先攒几条（默认 10、40；只是候选值，照实测再调）
set -euo pipefail

[ "$(id -u)" = 0 ] || { echo "请用 sudo 执行：sudo bash $0 $*"; exit 1; }
SRC="$(cd "$(dirname "$0")/.." && pwd -P)"
CONF=/etc/jingshan.env

# 与 CI 一致：仅发布明确的 Git 提交，绝不从任意工作目录打包。
command -v git >/dev/null || { echo '安装需要 git 和可信的 Git checkout。' >&2; exit 1; }
# sudo 安装可能由普通用户 clone；仅对本次命令信任明确的源码目录。
source_git() { git -c safe.directory="$SRC" -C "$SRC" "$@"; }
if [ "$(source_git rev-parse --show-toplevel 2>/dev/null)" != "$SRC" ]; then
  echo '安装需要可信的 Git checkout 根目录（不接受任意解压目录）。' >&2
  exit 1
fi
RELEASE_COMMIT=$(source_git rev-parse --verify 'HEAD^{commit}')
for script in deploy/setup-ec2.sh deploy/jingshan-deploy.sh; do
  if ! source_git show "$RELEASE_COMMIT:$script" | cmp -s - "$SRC/$script"; then
    echo "安装脚本与 Git 提交不一致：$script；请先提交或检出正确版本。" >&2
    exit 1
  fi
done
source_git cat-file -e "$RELEASE_COMMIT:server/main.js"
echo "安装来源：$RELEASE_COMMIT（未提交内容不会进入发布包）"

# ---------- 1. 读取并检查设定（先检查完，再动系统） ----------
# EnvironmentFile 是数据，不是 shell 程序。保留维护者的其他单行设定；
# 遇到不支持的格式宁可停止，也不执行或覆盖它。Ubuntu 自带 python3。
command -v python3 >/dev/null || { echo "需要 python3 才能安全读取 $CONF" >&2; exit 1; }
setup_values=$(python3 - "$CONF" "$@" <<'PY'
import argparse
import os
import re
import stat
import sys
import tempfile
from pathlib import Path

p = Path(sys.argv[1])
parser = argparse.ArgumentParser(allow_abbrev=False, add_help=False)
domain = parser.add_mutually_exclusive_group()
domain.add_argument('--domain')
domain.add_argument('--no-domain', action='store_true')
cf = parser.add_mutually_exclusive_group()
cf.add_argument('--cloudflare', dest='cf', action='store_true', default=None)
cf.add_argument('--no-cloudflare', dest='cf', action='store_false')
parser.add_argument('--email')
parser.add_argument('--deploy-key')
# 连线容量（#200）：给了就存进设定，之后不带参数也照这个值
parser.add_argument('--nginx-connections')
parser.add_argument('--nginx-nofile')
parser.add_argument('--listen-backlog')
parser.add_argument('--port-range')
# 普通观礼（#200 第 4 部分第 4 步）：/watch.json、/watch/lease 每个 IP 每秒几个、可以先攒几个（防单一来源的洪水，不是人数上限）
parser.add_argument('--watch-rate')
parser.add_argument('--watch-burst')
parser.add_argument('--lease-rate')
parser.add_argument('--lease-burst')
# /ws（#200 方案 A，维护者 2026-11-29）：Nginx 这一层只防洪（同时几条、每秒新开几条），业务上每个 IP 几个人由后台 maxPerIp 决定
parser.add_argument('--ws-per-ip')
parser.add_argument('--ws-rate')
parser.add_argument('--ws-burst')
args = parser.parse_args(sys.argv[2:])
meta = ('DOMAIN', 'EMAIL', 'CLOUDFLARE', 'NODOMAIN', 'DEPLOY_KEY')
# 连线容量的默认值（#200，维护者 2026-11-28：底层不先挡掉正常访客，业务人数由后台决定）。1 GB 开发机实测见 docs/loadtest.md 第十五次的补充
cap = {'NGINX_WORKER_CONNECTIONS': '32768', 'NGINX_RLIMIT_NOFILE': '65536', 'LISTEN_BACKLOG': '16384', 'LOCAL_PORT_RANGE': '10240-65535',
       # NAT 后面很多人共用一个 IP（学校、公司、手机的 CGNAT）：每 5 秒拿一次，250 人才到每秒 50 个；快取命中只花 Nginx 一点 CPU，不进 Node
       'WATCH_REQ_RATE': '50', 'WATCH_REQ_BURST': '200', 'LEASE_REQ_RATE': '5', 'LEASE_REQ_BURST': '50',
       # 学校、佛学院、共修、CGNAT、公司出口：一个 IP 后面很多真人。原来写死 20，后台 maxPerIp 调到 20 以上就被 Nginx 先挡（503，不是如实的 bye:busy）。
       # 新开的速率挡「一个 IP 一直开新连线」；被 Node 拒绝的连线 closeMs（5 秒）内切断，所以同时占着的约 速率 × 5 秒（#200 设计）
       'WS_PER_IP': '200', 'WS_REQ_RATE': '10', 'WS_REQ_BURST': '40'}
fixed = {'PORT': '3000', 'HOST': '127.0.0.1', 'DATA_DIR': '/var/lib/jingshan'}
values, keep = {}, []

def fail(msg):
    raise SystemExit(f'{p}: {msg}')

if p.exists() or p.is_symlink():
    s = p.lstat()
    if not stat.S_ISREG(s.st_mode) or s.st_uid != 0 or s.st_mode & 0o022:
        fail('必须是 root 拥有且其他用户不可写的普通文件')
    for n, line in enumerate(p.read_text().splitlines(), 1):
        if any(ord(c) < 32 and c != '\t' for c in line):
            fail(f'第 {n} 行有控制字符')
        if not line.strip() or line.lstrip().startswith(('#', ';')):
            keep.append(line)
            continue
        m = re.fullmatch(r'[ \t]*([A-Za-z_][A-Za-z0-9_]*)=(.*)', line)
        if not m:
            fail(f'第 {n} 行不是受支持的单行赋值')
        k, raw = m.group(1), m.group(2).strip()
        if re.fullmatch(r'"[^"\\]*"', raw) or re.fullmatch(r"'[^']*'", raw):
            v = raw[1:-1]
        elif not any(c in raw for c in "\\\"'"):
            v = raw
        else:
            fail(f'第 {n} 行含复杂引号、转义或续行，请先人工迁移')
        if k in values and k in (*meta, *cap, *fixed, 'ALLOWED_ORIGINS'):
            fail(f'{k} 重复定义，请先人工整理')
        values[k] = v
        if k not in (*meta, *cap, 'ALLOWED_ORIGINS'):
            keep.append(line)

old_domain = values.get('DOMAIN', '')
for k in meta:
    values.setdefault(k, '')
if args.domain is not None:
    values.update(DOMAIN=args.domain, NODOMAIN='')
if args.no_domain:
    values.update(DOMAIN='', NODOMAIN='1')
if args.cf is not None:
    values['CLOUDFLARE'] = '1' if args.cf else ''
if args.email is not None:
    values['EMAIL'] = args.email
if args.deploy_key is not None:
    if not args.deploy_key:
        fail('空公钥不会撤销已有授权，请单独处理密钥撤销')
    values['DEPLOY_KEY'] = args.deploy_key
D, E, C, N, K = (values[k] for k in meta)
if C not in ('', '1') or N not in ('', '1'):
    fail('CLOUDFLARE/NODOMAIN 只能为空或 1')
if not D and not N:
    fail('请提供 --domain 或 --no-domain')
if D and (len(D) > 253 or not re.fullmatch(r'(?:[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?\.)+[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?', D)):
    fail('域名格式不合法（使用 ASCII/Punycode 域名）')
if (D and not E) or (E and not re.fullmatch(r'[A-Za-z0-9.!#$%&*+/_=?^`{|}~-]+@[A-Za-z0-9.-]+', E)):
    fail('请提供合法 email')
if K:
    m = re.fullmatch(r'(ssh-(?:ed25519|rsa) [A-Za-z0-9+/=]+)(?: [^\r\n]*)?', K)
    if not m:
        fail('公钥格式不合法')
    K = values['DEPLOY_KEY'] = m.group(1)  # 注释不是密钥的一部分，不写回授权行
# 只做基本检查（是正整数、彼此的关系对），不加人为的上限（CLAUDE.md）
for k, opt in zip(cap, (args.nginx_connections, args.nginx_nofile, args.listen_backlog, args.port_range, args.watch_rate, args.watch_burst, args.lease_rate, args.lease_burst, args.ws_per_ip, args.ws_rate, args.ws_burst), strict=True):
    v = (opt if opt is not None else values.get(k, cap[k])).strip()
    if k == 'LOCAL_PORT_RANGE':
        m = re.fullmatch(r'(\d+)-(\d+)', v)
        if not m or not 1024 <= int(m.group(1)) < int(m.group(2)) <= 65535:
            fail(f'{k} 要是「低-高」，1024 ≤ 低 < 高 ≤ 65535')
    elif not re.fullmatch(r'[1-9]\d{0,9}', v):
        fail(f'{k} 要是正整数')
    values[k] = v
if int(values['NGINX_RLIMIT_NOFILE']) < int(values['NGINX_WORKER_CONNECTIONS']):
    fail('NGINX_RLIMIT_NOFILE 要 ≥ NGINX_WORKER_CONNECTIONS（每个连线一个文件描述符）')
for k in cap:
    keep.append(f'{k}="{values[k]}"')
for k, expected in fixed.items():
    if k in values and values[k] != expected:
        fail(f'{k} 与本安装脚本的固定配置冲突，请先人工处理')
    if k not in values:
        keep.append(f'{k}={expected}')
if 'MAX_PER_IP' not in values:
    keep.append('MAX_PER_IP=10')
# 讲经素材目录（#76）：没设过才加；已经有的（维护者改过的）照旧
if 'LECTURE_MEDIA_DIR' not in values:
    keep.append('LECTURE_MEDIA_DIR=/var/lib/jingshan-media')
if 'LECTURE_PROGRAM_FILE' not in values:
    keep.append('LECTURE_PROGRAM_FILE=/var/lib/jingshan-media/lectures.json')
origins = values.get('ALLOWED_ORIGINS') if old_domain == D else None
if origins is None:
    origins = 'https://' + D if D else ''
# systemd 双引号中的反斜杠/引号有特殊含义；拒绝复杂的受管理值。
for k, v in [*((k, values[k]) for k in meta), ('ALLOWED_ORIGINS', origins)]:
    if any(c in v for c in '\\"\r\n') or any(ord(c) < 32 for c in v):
        fail(f'{k} 包含不支持的字符')
    keep.append(f'{k}="{v}"')
# 同目录原子替换；失败不破坏旧文件。systemd 由 root 读取此文件。
fd, tmp = tempfile.mkstemp(prefix='.jingshan.env.', dir=p.parent)
try:
    with os.fdopen(fd, 'w') as out:
        out.write('\n'.join(keep).strip('\n') + '\n')
        out.flush()
        os.fsync(out.fileno())
    os.replace(tmp, p)
finally:
    if os.path.exists(tmp):
        os.unlink(tmp)
print(D, E, C, N, K, *(values[k] for k in cap), 'END', sep='\n')
PY
)
mapfile -t setup_fields <<< "$setup_values"
[ "${#setup_fields[@]}" -eq 17 ] && [ "${setup_fields[16]}" = END ] || { echo "安装设定读取失败" >&2; exit 1; }
DOMAIN=${setup_fields[0]} EMAIL=${setup_fields[1]} CLOUDFLARE=${setup_fields[2]}
NODOMAIN=${setup_fields[3]} DEPLOY_KEY=${setup_fields[4]}
NGINX_CONNS=${setup_fields[5]} NGINX_NOFILE=${setup_fields[6]} BACKLOG=${setup_fields[7]} PORT_RANGE=${setup_fields[8]}
WATCH_REQ_RATE=${setup_fields[9]} WATCH_REQ_BURST=${setup_fields[10]} LEASE_REQ_RATE=${setup_fields[11]} LEASE_REQ_BURST=${setup_fields[12]}
WS_PER_IP=${setup_fields[13]} WS_REQ_RATE=${setup_fields[14]} WS_REQ_BURST=${setup_fields[15]}
unset setup_values setup_fields

# ---------- 2. 软件：nginx、certbot、Node.js 22（用 NodeSource 的签名软件源） ----------
echo "==> 安装软件"
export DEBIAN_FRONTEND=noninteractive
apt-get update -y
apt-get install -y nginx libnginx-mod-http-brotli-static certbot rsync curl ca-certificates gnupg # brotli_static：部署时压好的 .br（#354）
if ! command -v node >/dev/null || [ "$(node -p 'process.versions.node.split(".")[0]')" -lt 20 ]; then
  install -d -m 0755 /etc/apt/keyrings
  curl -fsSL https://deb.nodesource.com/gpgkey/nodesource-repo.gpg.key | gpg --dearmor --yes -o /etc/apt/keyrings/nodesource.gpg
  echo "deb [signed-by=/etc/apt/keyrings/nodesource.gpg] https://deb.nodesource.com/node_22.x nodistro main" > /etc/apt/sources.list.d/nodesource.list
  apt-get update -y && apt-get install -y nodejs
fi
node -v

# 用不到的背景服务（维护者 #169，2026-11-28）：停掉并 disable，省约 60 MB 内存，照 #170 的比例一并算进去
# - fwupd：韧体更新，云端虚拟机没有可更新的韧体
# - snapd：snap 的管理程序。已装的 snap（例如 amazon-ssm-agent）有自己的 systemd 服务，照常跑；只是不再自动更新 snap
# - multipathd：多路径存储，这台机器只有一颗 NVMe 磁盘
# 新的机器上没有这个服务就跳过；可重复执行
# fwupd.service 是 static unit，有程序经 D-Bus 叫它就会起来，disable 挡不住（2026-11-28 重跑 setup 后实测又起来了，#143），所以 mask；
# 要恢复：sudo systemctl unmask fwupd.service
for u in fwupd.service fwupd-refresh.timer snapd.service snapd.socket multipathd.service multipathd.socket; do
  if systemctl list-unit-files --no-legend "$u" 2>/dev/null | grep -q .; then
    if [ "$u" = fwupd.service ]; then how=mask; else how=disable; fi
    systemctl "$how" --now "$u" >/dev/null 2>&1 || echo "停不掉 $u（不影响安装）" >&2
  fi
done

# ---------- 2b. 系统的连线容量（#200，维护者 2026-11-28） ----------
# 底层不先挡掉正常访客：同时在寺的人数由后台 seats 决定，这里只让系统接得住；防洪照旧在 Nginx（#187）和服务器里。
# 只往上调：机器上已经比这里高的（例如维护者自己调过）照旧，不调低。
echo "==> 系统连线容量"
(
  raise_to() { local cur; cur=$(sysctl -n "$1" 2>/dev/null) || return 1; if [ "$cur" -ge "$2" ] 2>/dev/null; then echo "$cur"; else echo "$2"; fi; }
  nr_open_want=$(( NGINX_NOFILE > 1048576 ? NGINX_NOFILE : 1048576 ))
  lines=()
  for kv in "fs.file-max $nr_open_want" "fs.nr_open $nr_open_want" "net.core.somaxconn $BACKLOG" "net.ipv4.tcp_max_syn_backlog $BACKLOG"; do
    set -- $kv
    if v=$(raise_to "$1" "$2"); then lines+=("$1 = $v"); else echo "读不到 $1，跳过" >&2; fi
  done
  # 本机连出去的临时端口（Nginx → Node 每个 WebSocket 一个）：只放宽，而且新放进来的那一段不能有服务在听
  if read -r plo phi < <(sysctl -n net.ipv4.ip_local_port_range 2>/dev/null); then
    wlo=${PORT_RANGE%-*} whi=${PORT_RANGE#*-}
    nlo=$(( wlo < plo ? wlo : plo )) nhi=$(( whi > phi ? whi : phi ))
    clash=$(ss -Htuln 2>/dev/null | awk -v a="$nlo" -v b="$nhi" -v c="$plo" -v d="$phi" '{ n = $5; sub(/.*:/, "", n); n += 0; if (n >= a && n <= b && (n < c || n > d)) print n }' | sort -un | tr '\n' ' ') || clash='ss 量不到在听的端口' # 查不清楚就不放宽
    if [ -n "$clash" ]; then
      echo "临时端口范围不放宽：新的那一段有服务在听（$clash），照旧 $plo-$phi" >&2
    else
      lines+=("net.ipv4.ip_local_port_range = $nlo $nhi")
    fi
  fi
  sysctl_conf=/etc/sysctl.d/60-jingshan.conf
  sysctl_tmp=$(mktemp /etc/sysctl.d/.60-jingshan.XXXXXX)
  trap 'rm -f -- "$sysctl_tmp"' EXIT
  { echo '# deploy/setup-ec2.sh 产生（#200）：只往上调，不调低机器上已有的值。要改照 --listen-backlog / --port-range 重跑安装'; printf '%s\n' "${lines[@]}"; } > "$sysctl_tmp"
  chmod 644 "$sysctl_tmp"
  mv -fT -- "$sysctl_tmp" "$sysctl_conf"
  sysctl -q -p "$sysctl_conf" || echo "有的内核参数没有套用（例如容器里不能改），不影响安装：$sysctl_conf" >&2
  # 连线追踪（conntrack）开着就照实印出来，不在这里盲调（要照真实连线和内存量过再定）
  [ -r /proc/sys/net/netfilter/nf_conntrack_max ] && echo "conntrack：上限 $(cat /proc/sys/net/netfilter/nf_conntrack_max)，现在 $(cat /proc/sys/net/netfilter/nf_conntrack_count 2>/dev/null || echo ?)"
  # Nginx 的文件数上限：机器上已经够高（Ubuntu 默认 524288）就不加；不够才加 drop-in，不调低
  ngx_hard=$(systemctl show nginx -p LimitNOFILE --value 2>/dev/null || echo 0)
  case $ngx_hard in infinity) ngx_hard=$NGINX_NOFILE ;; ''|*[!0-9]*) ngx_hard=0 ;; esac
  if [ "$ngx_hard" -lt "$NGINX_NOFILE" ]; then
    install -d -m 755 /etc/systemd/system/nginx.service.d
    printf '[Service]\nLimitNOFILE=%s\n' "$NGINX_NOFILE" > /etc/systemd/system/nginx.service.d/60-jingshan-nofile.conf
    systemctl daemon-reload
  fi
)

# ---------- 3. 用户：jingshan 运行服务（不能登录），deploy 只能部署 ----------
echo "==> 设置用户"
id jingshan >/dev/null 2>&1 || useradd --system --no-create-home --shell /usr/sbin/nologin jingshan
id deploy >/dev/null 2>&1 || useradd --create-home --shell /bin/bash deploy
passwd -l deploy >/dev/null
# /opt/jingshan/static/r：照内容的发布前缀（#329），部署脚本放进去、留有界的几个旧的，不随旧版本目录一起删
install -d -o deploy -g deploy -m 755 /opt/jingshan /opt/jingshan/releases /opt/jingshan/static /opt/jingshan/static/r
# 讲经素材（#76）：音视频原档和节目单不进 Git、部署不会换掉；root 拥有、服务只读。素材由维护者 / 管理的人用 ubuntu 账号放进来（新服务器要另外搬，#83）
install -d -o root -g jingshan -m 0750 /var/lib/jingshan-media
[ -e /var/lib/jingshan-media/lectures.json ] || { printf '{"version":1,"firstDay":"2026-12-01","episodes":[]}\n' > /var/lib/jingshan-media/lectures.json; chown root:jingshan /var/lib/jingshan-media/lectures.json; chmod 0640 /var/lib/jingshan-media/lectures.json; }
install -o root -g root -m 755 "$SRC/deploy/jingshan-deploy.sh" /usr/local/bin/jingshan-deploy
cat > /etc/sudoers.d/jingshan-deploy <<'EOF'
deploy ALL=(root) NOPASSWD: /usr/bin/systemctl restart jingshan
EOF
chmod 440 /etc/sudoers.d/jingshan-deploy
visudo -cf /etc/sudoers.d/jingshan-deploy >/dev/null
if [ -n "$DEPLOY_KEY" ]; then
  install -d -o deploy -g deploy -m 700 /home/deploy/.ssh
  # 这把钥匙登录后只能执行部署命令：不能开终端、不能转发端口
  echo "command=\"/usr/local/bin/jingshan-deploy\",no-pty,no-port-forwarding,no-agent-forwarding,no-X11-forwarding $DEPLOY_KEY" > /home/deploy/.ssh/authorized_keys
  chown deploy:deploy /home/deploy/.ssh/authorized_keys; chmod 600 /home/deploy/.ssh/authorized_keys
fi

# ---------- 4. SSH：只允许密钥登录 ----------
(
  ssh_conf=/etc/ssh/sshd_config.d/50-jingshan.conf
  ssh_tmp=$(mktemp -d /etc/ssh/sshd_config.d/.jingshan-ssh.XXXXXX)
  ssh_changed=0
  ssh_reload() { systemctl reload ssh || systemctl reload sshd; }
  ssh_finish() {
    local rc=$?
    trap - EXIT
    trap '' HUP INT TERM
    if [ "$ssh_changed" = 1 ]; then
      if { [ -f "$ssh_tmp/previous" ] && mv -fT -- "$ssh_tmp/previous" "$ssh_conf"; } ||
         { [ ! -e "$ssh_tmp/previous" ] && [ "$ssh_had_previous" = 0 ] && rm -f -- "$ssh_conf"; }; then
        if sshd -t && ssh_reload; then
          echo 'SSH 配置已恢复并重新加载。' >&2
        else
          echo 'SSH 原配置已恢复到磁盘，但校验或 reload 失败，请人工检查。' >&2
        fi
      else
        echo "SSH 配置恢复失败，备份保留在 $ssh_tmp，请人工检查。" >&2
        exit 1
      fi
      rc=1
    fi
    rm -rf -- "$ssh_tmp"
    exit "$rc"
  }
  trap ssh_finish EXIT
  trap 'exit 129' HUP
  trap 'exit 130' INT
  trap 'exit 143' TERM
  ssh_had_previous=0
  if [ -L "$ssh_conf" ] || { [ -e "$ssh_conf" ] && [ ! -f "$ssh_conf" ]; }; then
    echo "SSH 配置不是普通文件，拒绝替换：$ssh_conf" >&2
    exit 1
  fi
  if [ -f "$ssh_conf" ]; then
    cp -p -- "$ssh_conf" "$ssh_tmp/previous"
    ssh_had_previous=1
  fi
  cat > "$ssh_tmp/candidate" <<'SSH_CONF'
PasswordAuthentication no
KbdInteractiveAuthentication no
PermitRootLogin no
SSH_CONF
  chmod 644 "$ssh_tmp/candidate"
  ssh_changed=1
  mv -fT -- "$ssh_tmp/candidate" "$ssh_conf"
  sshd -t
  ssh_effective=$(sshd -T)
  for option in 'passwordauthentication no' 'kbdinteractiveauthentication no' 'permitrootlogin no'; do
    if ! grep -Fxq -- "$option" <<< "$ssh_effective"; then
      echo "SSH 全局有效配置与预期不同：$option" >&2
      exit 1
    fi
  done
  ssh_reload
  ssh_changed=0
)

# ---------- 5. systemd 服务（加固：专用用户、代码只读、限内存） ----------
echo "==> 设置服务"
# 主 unit 由安装脚本管理；维护者的本地参数放在 jingshan.service.d/ 下。
# 首次接管或发现本地改动时，不静默覆盖不同的主 unit。
(
  set -euo pipefail
  unit=/etc/systemd/system/jingshan.service
  stamp=/etc/systemd/system/.jingshan.service.sha256
  unit_tmp=$(mktemp -d /etc/systemd/system/.jingshan-unit.XXXXXX)
  trap 'rm -rf -- "$unit_tmp"' EXIT
  trap 'exit 129' HUP
  trap 'exit 130' INT
  trap 'exit 143' TERM
  cat > "$unit_tmp/jingshan.service" <<EOF_UNIT
[Unit]
Description=Jingshan Temple realtime server
After=network.target

[Service]
User=jingshan
Group=jingshan
EnvironmentFile=$CONF
WorkingDirectory=/opt/jingshan/current
# V8 的参数（后台设定 node.semiSpaceMB，#72）只在启动时读：先跑 server/flags.js 印出参数（出错就什么都不印），再 exec 换成 node（PID 不变）
ExecStart=/bin/sh -c 'exec $(command -v node) \$\$($(command -v node) server/flags.js) server/main.js'
Restart=always
RestartSec=3
StateDirectory=jingshan
StateDirectoryMode=0700
NoNewPrivileges=true
ProtectSystem=strict
ProtectHome=true
PrivateTmp=true
PrivateDevices=true
ProtectKernelTunables=true
ProtectControlGroups=true
RestrictSUIDSGID=true
# 内存上限按机器内存的比例（维护者 2026-11-28）：909 MB 的机器上 50% ≈ 455 MB，接近公式"总量 − 系统 − Nginx − 100 MB"算出的 460 MB（#72 第十五次）；
# 换成 2 GB、4 GB 的机器不用改这里，照 docs/loadtest.md 第十五次的量法再量，要调再调比例
MemoryMax=50%
# 每个连线一个文件描述符：不在这里替座位数（后台 seats）设上限（#72 第十五次：4096 只够约 4,000 人）
LimitNOFILE=65536
TimeoutStopSec=10

[Install]
WantedBy=multi-user.target
EOF_UNIT
  if [ -L "$unit" ] || { [ -e "$unit" ] && [ ! -f "$unit" ]; }; then
    echo "systemd 主配置不是普通文件，拒绝替换：$unit" >&2
    exit 1
  fi
  if [ -f "$unit" ]; then cp -p -- "$unit" "$unit_tmp/previous"; fi
  if [ -f "$unit" ] && ! cmp -s "$unit" "$unit_tmp/jingshan.service"; then
    old_hash=$(sha256sum "$unit" | cut -d' ' -f1)
    managed_hash=""
    if [ -f "$stamp" ] && [ ! -L "$stamp" ]; then
      managed_hash=$(cat "$stamp")
    fi
    if [ "$old_hash" != "$managed_hash" ] && [ "${JINGSHAN_REPLACE_UNIT:-0}" != 1 ]; then
      echo 'systemd 主配置存在本地修改或尚未登记；保留原文件，停止安装。' >&2
      echo '请先比较现有 unit 与安装脚本，迁移本地参数到 jingshan.service.d/。确认后可用 sudo JINGSHAN_REPLACE_UNIT=1 bash deploy/setup-ec2.sh 重新执行。' >&2
      exit 1
    fi
  fi
  chmod 644 "$unit_tmp/jingshan.service"
  systemd-analyze verify "$unit_tmp/jingshan.service"
  sha256sum "$unit_tmp/jingshan.service" | cut -d' ' -f1 > "$unit_tmp/stamp"
  chmod 644 "$unit_tmp/stamp"
  mv -fT -- "$unit_tmp/jingshan.service" "$unit"
  if ! systemctl daemon-reload; then
    if [ -f "$unit_tmp/previous" ]; then
      mv -fT -- "$unit_tmp/previous" "$unit"
    else
      rm -f -- "$unit"
    fi
    systemctl daemon-reload || true
    echo 'systemd daemon-reload 失败；已尝试恢复原配置，请检查后再重试。' >&2
    exit 1
  fi
  mv -fT -- "$unit_tmp/stamp" "$stamp"
)
systemctl enable jingshan >/dev/null

# ---------- 6. 安装当前代码（和 GitHub 自动部署走同一条路） ----------
echo "==> 安装程序"
source_git archive --format=tar.gz "$RELEASE_COMMIT" | sudo -u deploy -H /usr/local/bin/jingshan-deploy

# ---------- 7. Nginx：网页 + WebSocket、限流、安全头、HTTPS ----------
echo "==> 设置 Nginx"
mkdir -p /var/www/certbot
# 这一组设定一起换（#218）：先把要下载的都下载、验证好，再备份整组、写入、检查。
# 中途失败（下载、写入、nginx -t、reload、申请证书）就整组恢复成原来的，不会留下一半新、一半旧（例如新的限流 zone 配旧的站点）。
# （下面的 here-document 结尾必须顶格，所以这个子 shell 里不缩排）
(
ngx_files=(/etc/nginx/nginx.conf /etc/nginx/conf.d/jingshan-http.conf /etc/nginx/conf.d/jingshan-cloudflare.conf
           /etc/nginx/sites-available/jingshan /etc/nginx/sites-enabled/jingshan /etc/nginx/sites-enabled/default)
ngx_tmp=$(mktemp -d /etc/nginx/.jingshan-nginx.XXXXXX) # 不在 conf.d、sites-enabled 里，Nginx 不会读到
ngx_changed=0
ngx_saved() { printf '%s/saved%s' "$ngx_tmp" "$(printf %s "$1" | tr / _)"; }
ngx_finish() {
  local rc=$? f ok=1
  trap - EXIT
  trap '' HUP INT TERM
  if [ "$ngx_changed" = 1 ]; then
    for f in "${ngx_files[@]}"; do
      rm -f -- "$f" || ok=0
      if [ -e "$(ngx_saved "$f")" ] || [ -L "$(ngx_saved "$f")" ]; then cp -a -- "$(ngx_saved "$f")" "$f" || ok=0; fi
    done
    if [ "$ok" = 1 ] && nginx -t >/dev/null 2>&1 && systemctl reload nginx; then
      echo 'Nginx 设定没有换成功：整组已恢复成原来的，并重新加载。' >&2
    else
      echo "Nginx 设定恢复不完整，或恢复后检查、reload 失败；备份留在 $ngx_tmp，请人工检查。" >&2
      exit 1
    fi
    rc=1
  fi
  rm -rf -- "$ngx_tmp"
  exit "$rc"
}
trap ngx_finish EXIT
trap 'exit 129' HUP
trap 'exit 130' INT
trap 'exit 143' TERM

# 先下载：Cloudflare 两份官方列表都下载并验证成功，才开始改设定
if [ -n "$CLOUDFLARE" ]; then
  curl -fsS --connect-timeout 5 --max-time 20 --max-filesize 65536 https://www.cloudflare.com/ips-v4 -o "$ngx_tmp/v4"
  curl -fsS --connect-timeout 5 --max-time 20 --max-filesize 65536 https://www.cloudflare.com/ips-v6 -o "$ngx_tmp/v6"
  python3 - "$ngx_tmp" <<'PY'
import ipaddress
import sys
from pathlib import Path

root = Path(sys.argv[1])
networks = []
for family in (4, 6):
    path = root / f'v{family}'
    if not 0 < path.stat().st_size <= 65536:
        raise SystemExit(f'Cloudflare IPv{family} 列表为空或过大')
    lines = path.read_text(encoding='ascii').splitlines()
    family_nets = set()
    for line in lines:
        line = line.strip()
        if not line:
            continue
        try:
            if '/' not in line:
                raise ValueError('缺少 CIDR 前缀')
            net = ipaddress.ip_network(line, strict=True)
            if (net.version != family or not net.is_global or net.prefixlen == 0
                    or net.is_multicast or net.is_link_local or net.is_reserved):
                raise ValueError('地址类型或范围不合法')
        except ValueError as exc:
            raise SystemExit(f'Cloudflare IPv{family} 列表校验失败：{exc}')
        family_nets.add(net)
    if not family_nets:
        raise SystemExit(f'Cloudflare IPv{family} 列表没有有效网段')
    networks.extend(sorted(family_nets))
with (root / 'candidate').open('w', encoding='ascii') as out:
    out.write('# Cloudflare official IP ranges\n')
    for net in networks:
        out.write(f'set_real_ip_from {net};\n')
    out.write('real_ip_header CF-Connecting-IP;\n')
PY
  chmod 644 "$ngx_tmp/candidate"
fi

# 备份整组（原来没有的就不留，恢复时照样删掉）
for f in "${ngx_files[@]}"; do
  if [ -e "$f" ] || [ -L "$f" ]; then cp -a -- "$f" "$(ngx_saved "$f")"; fi
done
ngx_changed=1

# 连线数：每个 WebSocket 访客在 Nginx 用两个连线（访客 → Nginx、Nginx → Node）。Ubuntu 默认 worker_connections 768，
# 两个 worker 只撑得住约 740 人（#72 第十五次）。默认 32768（#200）：1 GB 开发机实测每个 worker 多约 10 MB（预先配置，docs/loadtest.md 第十五次的补充）。
# 每个 worker 能开的文件数一起调；已经有这一行也照新的值改（原来只在没有时才加，改不了）
sed -i "s/^\(\s*\)worker_connections [0-9]*;/\1worker_connections $NGINX_CONNS;/" /etc/nginx/nginx.conf
if grep -q '^\s*worker_rlimit_nofile' /etc/nginx/nginx.conf; then
  sed -i "s/^\(\s*\)worker_rlimit_nofile [0-9]*;/\1worker_rlimit_nofile $NGINX_NOFILE;/" /etc/nginx/nginx.conf
else
  sed -i "s/^worker_processes \(.*\);/worker_processes \1;\nworker_rlimit_nofile $NGINX_NOFILE;/" /etc/nginx/nginx.conf
fi
grep -Eq "^\s*worker_connections $NGINX_CONNS;" /etc/nginx/nginx.conf && grep -Eq "^\s*worker_rlimit_nofile $NGINX_NOFILE;" /etc/nginx/nginx.conf ||
  { echo 'nginx.conf 的 worker_connections / worker_rlimit_nofile 没有改到（格式和预期不同），请人工检查' >&2; exit 1; }
cat > /etc/nginx/conf.d/jingshan-http.conf <<'EOF'
map $http_upgrade $connection_upgrade { default upgrade; '' close; }
limit_conn_zone $binary_remote_addr zone=js_conn:10m;
# Static module/texture/model bursts must not share the page/API request budget.
# Empty limit_req keys are not counted; both zones stay bounded.
map $uri $js_asset {
    default 0;
    ~*\.(?:js|mjs|css|webp|png|jpe?g|gif|svg|ico|avif|woff2?|glb|gltf|bin|ktx2|wasm)$ 1;
}
map $js_asset $js_dynamic_key { 0 $binary_remote_addr; 1 ""; }
map $js_asset $js_asset_key { 0 ""; 1 $binary_remote_addr; }
limit_req_zone $js_dynamic_key zone=js_dynamic:10m rate=10r/s;
limit_req_zone $js_asset_key zone=js_asset:10m rate=100r/s;
EOF
# 普通观礼（#200 第 4 部分第 4 步）：共享画面 /watch.json 用 Nginx 自己的快取一秒，大家同一份、进 Node 的每秒约一个；
# 不读服务的数据夹（StateDirectoryMode=0700 不放宽）。快取放在 Nginx 自己的 /var/cache/nginx 下，只有一个键（gzip / 不 gzip 两份）。
# Ubuntu 的 nginx 套件没有 /var/cache/nginx，Nginx 只建最后一层（jingshan-watch），上一层要先建好，不然 nginx -t 失败（Codex 在 #241 指出）
install -d -m 755 /var/cache/nginx
cat >> /etc/nginx/conf.d/jingshan-http.conf <<EOF
proxy_cache_path /var/cache/nginx/jingshan-watch levels=1 keys_zone=js_watch:1m max_size=10m inactive=1m use_temp_path=off;
limit_req_zone \$binary_remote_addr zone=js_watch_req:10m rate=${WATCH_REQ_RATE}r/s;
limit_req_zone \$binary_remote_addr zone=js_lease_req:10m rate=${LEASE_REQ_RATE}r/s;
# /ws 新开连线的速率（#200 方案 A）。注意：limit_req 在 TLS 握手之后才算，挡不住 TCP / TLS 层的洪水或分布式攻击，只挡单一 IP 一直开新连线
limit_req_zone \$binary_remote_addr zone=js_ws_req:10m rate=${WS_REQ_RATE}r/s;
# 普通观礼的两个路径对 Node 用 keepalive：不然每个请求（主要是候补租约的续约）都开一条新的 TCP 连线。
# 第二十三次：开发机上同样的租约量，Node CPU 22% → 15–16%、Nginx 25% → 22%（docs/loadtest.md）。
# keepalive_timeout 要比 Node 的 keepAliveTimeout（默认 5 秒）短：Node 先关掉闲着的连线时 Nginx 正好拿来送 POST 会变成 502（POST 不重试）
upstream jingshan_watch {
    server 127.0.0.1:3000;
    keepalive 32;
    keepalive_timeout 4s;
}
EOF

if [ -n "$CLOUDFLARE" ]; then install -m 644 "$ngx_tmp/candidate" /etc/nginx/conf.d/jingshan-cloudflare.conf
else rm -f /etc/nginx/conf.d/jingshan-cloudflare.conf; fi

# 静态档由 Nginx 直接给（#329，#144 D2）：Node 主线程不再回静态请求，只改 public/ 的部署不用重启 Node。
# 档是部署时 scripts/build-static.mjs 照 server/static-routes.js 的路由表做的（只有表里的档，README、lecture-media 不在里面）：
#   /r/<P>/…  照内容的发布前缀（不可变网址，一年快取），放在 /opt/jingshan/static/r（部署脚本留有界的几个旧前缀）
#   其他       /opt/jingshan/current/static/live（不带前缀、index.html 指到 /r/<P>/）；每个请求都重走 current 这个符号链接，部署换 current 就生效，不用 reload
# 不在里面的（/cfg.json、/lectures.json、/lecture-media/…、未知路径）照旧转给 Node，由 Node 判断、带 Node 的安全标头。
# add_header：location 里一加，server 层的 HSTS 就不继承，所以每个静态 location 自己带安全标头（和 server/static-routes.js 的 SECURITY 一样，
# test/static-release.test.js 核对；部署时 jingshan-deploy 也问 Nginx 和 Node 比对），HTTPS 时 #js-hsts# 换成 HSTS（write_site）。
# disable_symlinks ... from=<root>：root 以下不跟符号链接（root 里的 current 照旧可以是链接）；目录请求 403（autoindex 关），不列档。
# from 写字面的路径，不写 $document_root：Ubuntu 的 brotli_static（1.0.0~rc）遇到变量就整个不给 .br（#354，开发机上量过）；意思一样，root 就是这个路径
# .gz / .br 只给 gzip_static / brotli_static 内部用，直接打网址 404
STATIC_LOCATIONS=$(cat <<'EOF'

    location ^~ /r/ {
        limit_req_status 429;
        limit_req zone=js_dynamic burst=40 nodelay;
        limit_req zone=js_asset burst=300 nodelay;
        root /opt/jingshan/static;
        disable_symlinks on from=/opt/jingshan/static;
        autoindex off;
        #js-static#
        add_header Cache-Control "public, max-age=31536000, immutable";
        #js-headers#
        location ~ \.(gz|br)$ { return 404; }
        try_files $uri @strip;
    }
    location / {
        limit_req_status 429;
        limit_req zone=js_dynamic burst=40 nodelay;
        limit_req zone=js_asset burst=300 nodelay;
        root /opt/jingshan/current/static/live;
        disable_symlinks on from=/opt/jingshan/current/static/live;
        autoindex off;
        index index.html;
        #js-static#
        add_header Cache-Control "no-cache";
        #js-headers#
        location ~ \.(gz|br)$ { return 404; }
        try_files $uri $uri/index.html @node; # 首页 / 也照静态发布给（只写 $uri 的话目录不算档，/ 会掉到 Node、拿到没改写的 index.html）
    }
    location @node {
        proxy_pass http://127.0.0.1:3000;
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-For $remote_addr;
        proxy_max_temp_file_size 0; # 不把 Node 的回应先写进暂存档：讲经素材照听众的速度送（#496）
    }
    location @strip {
        rewrite ^/r/[^/]+(/lectures\.json|/lecture-media/.+)$ $1 break;
        rewrite ^ /r/ break;
        proxy_pass http://127.0.0.1:3000;
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-For $remote_addr;
        proxy_max_temp_file_size 0; # 不把 Node 的回应先写进暂存档：讲经素材照听众的速度送（#496）
    }
EOF
)
# proxy_max_temp_file_size 0（#496）：Nginx 默认把上游回应先读进暂存档（每个请求最多 1 GB）。讲经素材一个档 5–120 MB，
# 听众（<audio> 送 Range: bytes=0-）每秒只拿 24 KB，Nginx 却马上把整档从 Node 拉完写进磁盘：20 人同时开始听，
# Node 15 秒读档 2.3 GB、约六成单核，Nginx 写盘 2.3 GB；1,000 人就是约 115 GB，磁盘只有 49 GB。设 0 以后只用记忆体里的缓冲，
# Node 照听众的速度送（实测见 docs/loadtest.md 第四十九次）。别的转给 Node 的回应都小于缓冲，没有差别。
# @strip：模块相对自己拿的讲经节目单、素材（/r/<P>/lectures.json）去掉前缀交给 Node；其他拿不到的（旧前缀已经清掉）
# 一律 404（改成 /r/ 问 Node，Node 不认），不让旧页面拿到另一版的档、混版（#315 更正 1）
# 档的类型和 Node 一样（server/static-routes.js 的 TYPES）；不在线上现压（gzip off），只给部署时压好的 .gz、.br
STATIC_TYPES=$(cat <<'EOF'
types {
            text/html html;
            text/javascript js;
            image/svg+xml svg;
            image/webp webp;
            image/png png;
            application/manifest+json webmanifest;
            application/octet-stream bin;
            model/gltf-binary glb;
            image/jpeg jpg;
            application/json json;
        }
        default_type application/octet-stream;
        charset utf-8;
        charset_types text/javascript; # text/html 本来就在预设里，再写一次 Nginx 会警告 duplicate MIME type
        gzip off;
        gzip_static on;
        brotli_static on; # 能收 br 的浏览器给部署时压好的 .br（#354：人物 VAT 5.3 MB → 1.5 MB）；没有 .br 照旧 .gz
        gzip_vary on;
EOF
)
STATIC_HEADERS=$(cat <<'EOF'
add_header X-Content-Type-Options "nosniff" always;
        add_header Referrer-Policy "no-referrer" always;
        add_header Content-Security-Policy "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'" always;
        #js-hsts#
EOF
)
STATIC_LOCATIONS=${STATIC_LOCATIONS//'#js-static#'/"$STATIC_TYPES"}
STATIC_LOCATIONS=${STATIC_LOCATIONS//'#js-headers#'/"$STATIC_HEADERS"}

LOCATIONS='
    location = /ws {
        limit_conn js_conn '"$WS_PER_IP"';
        limit_conn_status 503;
        limit_req zone=js_ws_req burst='"$WS_REQ_BURST"' nodelay;
        limit_req_status 429;
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection $connection_upgrade;
        proxy_set_header Host $host;
        proxy_set_header Origin $http_origin;
        proxy_set_header X-Forwarded-For $remote_addr;
        proxy_read_timeout 3600s;
        proxy_send_timeout 3600s;
    }
    location = /health { return 404; }'"$STATIC_LOCATIONS"'
    gzip on;
    gzip_types text/css text/javascript application/javascript application/json image/svg+xml application/manifest+json;'
# 普通观礼（#200 第 4 部分第 4 步）。/watch.json：一秒的快取（proxy_cache_lock：过期时只放一个请求进 Node，其他人等它；
# Node 卡住、重启时先给上一份，浏览器照生成时间 t 判断新旧，太旧就如实说"更新暂停"）。快取键不含查询字串（?xxx 打不穿快取）。
# 不加 add_header：location 里一加，server 层的 HSTS 就不继承了。/watch/lease：个人的，不快取，body 很小
WATCH_LOCATIONS="
    location = /watch.json {
        limit_req_status 429;
        limit_req zone=js_watch_req burst=$WATCH_REQ_BURST nodelay;
        proxy_pass http://jingshan_watch;
        proxy_http_version 1.1;
        proxy_set_header Connection \"\";
        proxy_set_header Host \$host;
        proxy_set_header X-Forwarded-For \$remote_addr;
        proxy_cache js_watch;
        proxy_cache_key \$uri;
        proxy_cache_valid 200 1s;
        proxy_cache_lock on;
        proxy_cache_lock_timeout 5s;
        proxy_cache_use_stale updating error timeout http_502 http_503;
    }
    location = /watch/lease {
        limit_req_status 429;
        limit_req zone=js_lease_req burst=$LEASE_REQ_BURST nodelay;
        client_max_body_size 1k;
        proxy_pass http://jingshan_watch;
        proxy_http_version 1.1;
        proxy_set_header Connection \"\";
        proxy_set_header Host \$host;
        proxy_set_header Origin \$http_origin;
        proxy_set_header X-Forwarded-For \$remote_addr;
    }"
LOCATIONS="$WATCH_LOCATIONS$LOCATIONS"

# backlog：还没 accept 的连线最多排几个（同时重连、开门时用；Linux 默认 511）。和 net.core.somaxconn 一起调（上面 2b）
write_site() { # $1 = 是否已有证书
  # 静态 location 自己的 add_header 盖掉了 server 层的 HSTS，HTTPS 时在每个静态 location 里再带一次（#329）
  local tls_locations=${LOCATIONS//'#js-hsts#'/'add_header Strict-Transport-Security "max-age=31536000" always;'}
  local http_locations=${LOCATIONS//'#js-hsts#'/'# 没有 HTTPS：不发 HSTS'}
  if [ -z "$DOMAIN" ]; then
    printf 'server {\n    listen 80 default_server backlog=%s;\n    listen [::]:80 default_server backlog=%s;\n    server_name _;%s\n}\n' "$BACKLOG" "$BACKLOG" "$http_locations" > /etc/nginx/sites-available/jingshan
  elif [ "$1" = yes ]; then
    cat > /etc/nginx/sites-available/jingshan <<EOF
server {
    listen 80 backlog=$BACKLOG;
    listen [::]:80 backlog=$BACKLOG;
    server_name $DOMAIN;
    location /.well-known/acme-challenge/ { root /var/www/certbot; }
    location / { return 301 https://\$host\$request_uri; }
}
server {
    listen 443 ssl http2 backlog=$BACKLOG;
    listen [::]:443 ssl http2 backlog=$BACKLOG;
    server_name $DOMAIN;
    ssl_certificate /etc/letsencrypt/live/$DOMAIN/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/$DOMAIN/privkey.pem;
    add_header Strict-Transport-Security "max-age=31536000" always;
$tls_locations
}
EOF
  else
    cat > /etc/nginx/sites-available/jingshan <<EOF
server {
    listen 80 backlog=$BACKLOG;
    listen [::]:80 backlog=$BACKLOG;
    server_name $DOMAIN;
    location /.well-known/acme-challenge/ { root /var/www/certbot; }
    location / { return 503; }
}
EOF
  fi
  ln -sf /etc/nginx/sites-available/jingshan /etc/nginx/sites-enabled/jingshan
  rm -f /etc/nginx/sites-enabled/default
  nginx -t
  systemctl reload nginx
}

if [ -n "$DOMAIN" ]; then
  if [ ! -f "/etc/letsencrypt/live/$DOMAIN/fullchain.pem" ]; then
    write_site no
    echo "==> 申请免费 HTTPS 证书（Let's Encrypt）"
    certbot certonly --webroot -w /var/www/certbot -d "$DOMAIN" --email "$EMAIL" --agree-tos --non-interactive --deploy-hook "systemctl reload nginx"
  fi
  write_site yes
else
  write_site no
fi
ngx_changed=0
)

# 检查真正的 Nginx 入口，不只检查 Node 的 /health。
# 本机回环保留 Host/SNI 和证书校验，不依赖公网 DNS 或 Cloudflare。
smoke_url=http://127.0.0.1
smoke_curl=(curl --noproxy '*' --silent --show-error --connect-timeout 3 --max-time 10)
if [ -n "$DOMAIN" ]; then
  smoke_url="https://$DOMAIN"
  smoke_curl+=(--resolve "$DOMAIN:443:127.0.0.1")
fi
smoke_http() {
  local route="$1" expected="$2" status
  if ! status=$("${smoke_curl[@]}" -o /dev/null -w '%{http_code}' "$smoke_url$route") || [ "$status" != "$expected" ]; then
    echo "Nginx 入口检查失败：$route，期望 $expected，实际 ${status:-无响应}" >&2
    return 1
  fi
}
for route in / /app.js /cfg.json /scene3d/index.js /scene3d/materials.js /vendor/three.module.min.js; do
  smoke_http "$route" 200
done
smoke_http /health 404
# Nginx 直接给的静态档（#329）：带前缀的 200、表外的 404，静态档的安全标头都在（HTTPS 时还要有 HSTS）
static_prefix=$(cat /opt/jingshan/current/static/PREFIX 2>/dev/null || true)
[[ "$static_prefix" =~ ^[0-9a-f]{16}$ ]] || { echo "找不到这一版的静态发布前缀（/opt/jingshan/current/static/PREFIX）" >&2; exit 1; }
for route in "/r/$static_prefix/app.js" "/r/$static_prefix/scene-data/manifest.json" "/r/$static_prefix/lectures.json" /scene-data/manifest.json; do
  smoke_http "$route" 200
done
for route in /server/main.js /.env /app.js.gz /app.js.br /textures/README.md /lecture-media/README.md "/r/$static_prefix/server/main.js" /r/0000000000000000/app.js; do
  smoke_http "$route" 404
done
for route in / /app.js "/r/$static_prefix/app.js"; do
  smoke_headers=$("${smoke_curl[@]}" -o /dev/null -D - "$smoke_url$route" | tr -d '\r' | tr 'A-Z' 'a-z')
  for h in 'content-security-policy: default-src' 'x-content-type-options: nosniff' 'referrer-policy: no-referrer'; do
    grep -q "^$h" <<<"$smoke_headers" || { echo "Nginx 静态档缺安全标头：$route（$h）" >&2; exit 1; }
  done
  if [ -n "$DOMAIN" ] && ! grep -q '^strict-transport-security:' <<<"$smoke_headers"; then echo "Nginx 静态档缺 HSTS：$route" >&2; exit 1; fi
done
# 首页 / 要是静态发布那一份（指到这一版的前缀）：/ 掉到 Node 的话拿到的是没改写的首页，没有不混版的保证（#365，审计 7296945236）
smoke_home=$("${smoke_curl[@]}" "$smoke_url/" 2>/dev/null) || smoke_home=''
grep -qF "/r/$static_prefix/" <<<"$smoke_home" || { echo "Nginx 首页 / 没有指到这一版的静态前缀 /r/$static_prefix/（/ 是不是掉到 Node 了？）" >&2; exit 1; }
# 只验证升级，不发 hello、不创建访客。升级成功后 curl 等待至超时是预期行为。
ws_headers=$(mktemp)
ws_rc=0
"${smoke_curl[@]}" --http1.1 --max-time 2 -D "$ws_headers" -o /dev/null \
  -H 'Connection: Upgrade' -H 'Upgrade: websocket' -H 'Sec-WebSocket-Version: 13' \
  -H 'Sec-WebSocket-Key: dGhlIHNhbXBsZSBub25jZQ==' -H "Origin: $smoke_url" \
  "$smoke_url/ws" 2>/dev/null || ws_rc=$?
if { [ "$ws_rc" -ne 0 ] && [ "$ws_rc" -ne 28 ]; } ||
   ! grep -Eq '^HTTP/1\.[01] 101([[:space:]]|$)' "$ws_headers" ||
   ! awk 'tolower($1) == "sec-websocket-accept:" { sub(/\r$/, "", $2); if ($2 == "s3pPLMBiTxaQ9kYGzzhZRbK+xOo=") ok=1 } END { exit !ok }' "$ws_headers"; then
  rm -f -- "$ws_headers"
  echo 'Nginx WebSocket 升级检查失败' >&2
  exit 1
fi
rm -f -- "$ws_headers"
echo 'Nginx 本机入口检查通过（HTTP、关键资源、WebSocket 升级）'

# ---------- 8. 完成 ----------
IP=$(curl -fsS --max-time 3 https://checkip.amazonaws.com || echo "你的公网IP")
# 记录本次完整 setup 的版本及非敏感配置文件指纹；不包含环境变量或密钥。
(
  applied=/etc/jingshan-deploy-applied.sha256
  applied_tmp=$(mktemp /etc/.jingshan-deploy-applied.XXXXXX)
  trap 'rm -f -- "$applied_tmp"' EXIT
  {
    sha256sum -- "$SRC/deploy/setup-ec2.sh" | awk '{print $1, "setup"}'
    for file in /etc/systemd/system/jingshan.service /etc/nginx/nginx.conf \
        /etc/nginx/conf.d/jingshan-http.conf /etc/nginx/sites-available/jingshan \
        /etc/ssh/sshd_config.d/50-jingshan.conf /etc/nginx/conf.d/jingshan-cloudflare.conf /etc/sysctl.d/60-jingshan.conf; do
      if [ "$file" = /etc/nginx/conf.d/jingshan-cloudflare.conf ] && [ ! -e "$file" ] && [ ! -L "$file" ]; then
        printf 'absent %s\n' "$file"
      else
        sha256sum -- "$file"
      fi
    done
  } > "$applied_tmp"
  chmod 644 "$applied_tmp"
  mv -fT -- "$applied_tmp" "$applied"
)
echo ""
echo "✅ 静山寺已开门：$([ -n "$DOMAIN" ] && echo "https://$DOMAIN" || echo "http://$IP")"
echo "   日志：sudo journalctl -u jingshan -f      状态：curl -s http://127.0.0.1:3000/health"
if [ -n "$DEPLOY_KEY" ]; then
  echo ""
  echo "GitHub 自动部署需要的 EC2_KNOWN_HOSTS（整行复制）："
  echo "$IP $(cut -d' ' -f1,2 /etc/ssh/ssh_host_ed25519_key.pub)"
fi
