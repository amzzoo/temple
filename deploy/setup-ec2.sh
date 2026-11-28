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
args = parser.parse_args(sys.argv[2:])
meta = ('DOMAIN', 'EMAIL', 'CLOUDFLARE', 'NODOMAIN', 'DEPLOY_KEY')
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
        if k in values and k in (*meta, *fixed, 'ALLOWED_ORIGINS'):
            fail(f'{k} 重复定义，请先人工整理')
        values[k] = v
        if k not in (*meta, 'ALLOWED_ORIGINS'):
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
for k, expected in fixed.items():
    if k in values and values[k] != expected:
        fail(f'{k} 与本安装脚本的固定配置冲突，请先人工处理')
    if k not in values:
        keep.append(f'{k}={expected}')
if 'MAX_PER_IP' not in values:
    keep.append('MAX_PER_IP=10')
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
print(D, E, C, N, K, 'END', sep='\n')
PY
)
mapfile -t setup_fields <<< "$setup_values"
[ "${#setup_fields[@]}" -eq 6 ] && [ "${setup_fields[5]}" = END ] || { echo "安装设定读取失败" >&2; exit 1; }
DOMAIN=${setup_fields[0]} EMAIL=${setup_fields[1]} CLOUDFLARE=${setup_fields[2]}
NODOMAIN=${setup_fields[3]} DEPLOY_KEY=${setup_fields[4]}
unset setup_values setup_fields

# ---------- 2. 软件：nginx、certbot、Node.js 22（用 NodeSource 的签名软件源） ----------
echo "==> 安装软件"
export DEBIAN_FRONTEND=noninteractive
apt-get update -y
apt-get install -y nginx certbot rsync curl ca-certificates gnupg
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
for u in fwupd.service fwupd-refresh.timer snapd.service snapd.socket multipathd.service multipathd.socket; do
  if systemctl list-unit-files --no-legend "$u" 2>/dev/null | grep -q .; then systemctl disable --now "$u" >/dev/null 2>&1 || echo "停不掉 $u（不影响安装）" >&2; fi
done

# ---------- 3. 用户：jingshan 运行服务（不能登录），deploy 只能部署 ----------
echo "==> 设置用户"
id jingshan >/dev/null 2>&1 || useradd --system --no-create-home --shell /usr/sbin/nologin jingshan
id deploy >/dev/null 2>&1 || useradd --create-home --shell /bin/bash deploy
passwd -l deploy >/dev/null
install -d -o deploy -g deploy -m 755 /opt/jingshan /opt/jingshan/releases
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
ExecStart=$(command -v node) server/main.js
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
# 连线数：每个 WebSocket 访客在 Nginx 用两个连线（访客 → Nginx、Nginx → Node）。Ubuntu 默认 worker_connections 768，
# 两个 worker 只撑得住约 740 人（#72 第十五次实测：1,000 人只进来 742 人）。调大，并把每个 worker 能开的文件数一起调大
sed -i 's/^\(\s*\)worker_connections [0-9]*;/\1worker_connections 8192;/' /etc/nginx/nginx.conf
grep -q '^worker_rlimit_nofile' /etc/nginx/nginx.conf || sed -i 's/^worker_processes \(.*\);/worker_processes \1;\nworker_rlimit_nofile 16384;/' /etc/nginx/nginx.conf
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
if [ -n "$CLOUDFLARE" ]; then
  # 两份官方列表都下载并验证成功后，才替换现有的 real-IP 信任配置。
  (
    set -euo pipefail
    cf_conf=/etc/nginx/conf.d/jingshan-cloudflare.conf
    cf_tmp=$(mktemp -d /etc/nginx/conf.d/.jingshan-cf.XXXXXX)
    trap 'rm -rf -- "$cf_tmp"' EXIT
    trap 'exit 129' HUP
    trap 'exit 130' INT
    trap 'exit 143' TERM
    curl -fsS --connect-timeout 5 --max-time 20 --max-filesize 65536 https://www.cloudflare.com/ips-v4 -o "$cf_tmp/v4"
    curl -fsS --connect-timeout 5 --max-time 20 --max-filesize 65536 https://www.cloudflare.com/ips-v6 -o "$cf_tmp/v6"
    python3 - "$cf_tmp" <<'PY'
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
    chmod 644 "$cf_tmp/candidate"
    mv -fT "$cf_tmp/candidate" "$cf_conf"
  )
else rm -f /etc/nginx/conf.d/jingshan-cloudflare.conf; fi

LOCATIONS='
    location = /ws {
        limit_conn js_conn 20;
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
    location = /health { return 404; }
    location / {
        limit_req_status 429;
        limit_req zone=js_dynamic burst=40 nodelay;
        limit_req zone=js_asset burst=300 nodelay;
        proxy_pass http://127.0.0.1:3000;
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-For $remote_addr;
    }
    gzip on;
    gzip_types text/css text/javascript application/javascript application/json image/svg+xml application/manifest+json;'

write_site() { # $1 = 是否已有证书
  if [ -z "$DOMAIN" ]; then
    printf 'server {\n    listen 80 default_server;\n    listen [::]:80 default_server;\n    server_name _;%s\n}\n' "$LOCATIONS" > /etc/nginx/sites-available/jingshan
  elif [ "$1" = yes ]; then
    cat > /etc/nginx/sites-available/jingshan <<EOF
server {
    listen 80;
    listen [::]:80;
    server_name $DOMAIN;
    location /.well-known/acme-challenge/ { root /var/www/certbot; }
    location / { return 301 https://\$host\$request_uri; }
}
server {
    listen 443 ssl http2;
    listen [::]:443 ssl http2;
    server_name $DOMAIN;
    ssl_certificate /etc/letsencrypt/live/$DOMAIN/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/$DOMAIN/privkey.pem;
    add_header Strict-Transport-Security "max-age=31536000" always;
$LOCATIONS
}
EOF
  else
    cat > /etc/nginx/sites-available/jingshan <<EOF
server {
    listen 80;
    listen [::]:80;
    server_name $DOMAIN;
    location /.well-known/acme-challenge/ { root /var/www/certbot; }
    location / { return 503; }
}
EOF
  fi
  ln -sf /etc/nginx/sites-available/jingshan /etc/nginx/sites-enabled/jingshan
  rm -f /etc/nginx/sites-enabled/default
  nginx -t && systemctl reload nginx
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
        /etc/ssh/sshd_config.d/50-jingshan.conf /etc/nginx/conf.d/jingshan-cloudflare.conf; do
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
