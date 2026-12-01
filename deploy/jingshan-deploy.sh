#!/usr/bin/env bash
# 静山寺 · 部署命令（安装在 /usr/local/bin/jingshan-deploy，由 root 拥有）
# 以 deploy 用户运行：从标准输入读入代码包（tar.gz），解压成一个新版本，切换过去，重启并检查。
# 检查失败就自动退回上一个版本。GitHub Actions 通过 SSH 调用它；deploy 用户除此之外什么都做不了。
set -euo pipefail
umask 022

BASE=/opt/jingshan
REL="$BASE/releases"
# 手动安装和 CI 共用这把锁，避免并发切换 current。
exec 9>"$BASE/.deploy.lock"
flock -n 9 || { echo "已有部署正在运行" >&2; exit 1; }
NEW="$(mktemp -d "$REL/$(date -u +%Y%m%d-%H%M%S)-XXXXXX")"
PREV=""
phase=staging

switch() { ln -sfn "$1" "$BASE/current.tmp" && mv -Tf "$BASE/current.tmp" "$BASE/current"; }
# 先记下「试过重启」再重启（#342 ChatGPT 审计）：重启可能已经停掉旧进程、新的却没起来，这时回滚一定要再重启一次，不能只把 current 换回去
restart() { restarted=1; sudo -n /usr/bin/systemctl restart jingshan; }
restarted=0
# /health 里的 release（进程从哪一版的目录跑起来，#328）；不是发布目录的名字就当空的
release_of() { python3 -c 'import json,sys,re
try: r=json.load(sys.stdin).get("release","")
except Exception: r=""
print(r if isinstance(r,str) and re.fullmatch(r"[0-9]{8}-[0-9]{6}-[A-Za-z0-9]{6}",r) else "")' 2>/dev/null || true; }
health() { curl -fsS --connect-timeout 2 --max-time 5 http://127.0.0.1:3000/health 2>/dev/null; }
# 进程自己报的那一版；问不到（旧进程、没在跑）就是空的
running() { { health | release_of; } || true; } # 服务没在跑（第一次装、当掉了）：curl 失败不能让 set -e / pipefail 中断部署
# 健康检查（#328，#144 D5）：重启后正好是所有人一起重连，/health 和重连的人排同一个队列，人多时会慢。
# 进程还活着（systemd 说 active）就一直等，最多 120 秒（照时间算，不照次数）；进程死了马上判失败。
# 给了 want 就还要核对进程报的版本是 want：健康的却是别的版本，不算发布成功（#342 ChatGPT 审计）
healthy() {
  local want=${1:-} t0=$SECONDS body got
  while (( SECONDS - t0 < 120 )); do
    sleep 1
    if body=$(health); then
      [ -z "$want" ] && return 0
      got=$(release_of <<<"$body")
      [ "$got" = "$want" ] && return 0
      echo "健康检查：在跑的是「${got:-没报版本}」，不是 $want" >&2; return 1
    fi
    if (( SECONDS - t0 >= 5 )) && ! systemctl is-active --quiet jingshan; then echo "服务没有在跑" >&2; return 1; fi
  done
  echo "健康检查：120 秒内没有回应" >&2; return 1
}
# 服务器进程用得到的档（程序、规则、网页、讲经、依赖）和那一版完全一样：不用重启（#328，#144 D1）。
# 只改了 .github、scripts、test、deploy、docs 的合并就只换 current，在寺的人不断线
same_runtime() {
  local a=$1 b=$2 p skip
  # 目录里每个档的杂凑（排好序）；skip 是要略过的那一个路径。不解析 diff 的文字输出（档名有特殊字元时 diff 会加引号）
  sums() { (cd "$1" && find . -type f ! -path "$2" -print0 | LC_ALL=C sort -z | xargs -0r sha256sum) 2>/dev/null || echo "读不到 $1"; }
  for p in server shared public; do
    [ -e "$a/$p" ] || [ -e "$b/$p" ] || continue
    [ -d "$a/$p" ] && [ -d "$b/$p" ] || return 1
    # server/version.txt 是 git archive 填进去的提交 SHA（.gitattributes 的 export-subst），每一版都不一样：只略过这一个路径（#342 审计）
    skip=/none; [ "$p" = server ] && skip=./version.txt
    [ "$(sums "$a/$p" "$skip")" = "$(sums "$b/$p" "$skip")" ] || return 1
  done
  for p in package.json package-lock.json; do
    if [ -e "$a/$p" ] || [ -e "$b/$p" ]; then cmp -s -- "$a/$p" "$b/$p" || return 1; fi
  done
}
finish() {
  local rc=$?
  trap - EXIT
  trap '' HUP INT TERM
  if [ "$phase" = switching ]; then
    rc=1
    if [ -n "$PREV" ] && [ -d "$PREV" ]; then
      echo "新版本部署失败，退回上一个版本" >&2
      # 重启过（或试过）：重启回旧版、核对是旧版；没重启过：进程还是原来那个，核对它还在、还是它
      if [ "$restarted" = 1 ]; then want="$(basename "$PREV")"; else want="$RUN"; fi
      if switch "$PREV" && { [ "$restarted" = 0 ] || restart; } && healthy "$want"; then
        echo "旧版本已恢复并通过健康检查" >&2
        phase=staging
      else
        echo "回滚失败：保留两个版本，需人工检查" >&2
      fi
    else
      echo "首次部署失败，没有旧版本可回滚，保留现场" >&2
    fi
  fi
  if [ "$phase" = staging ]; then
    # 只删除未发布或已成功回滚的本次目录。
    rm -rf -- "$NEW" || rc=1
  fi
  rm -f -- "$BASE/current.tmp" || rc=1
  exit "$rc"
}
trap finish EXIT
trap 'exit 129' HUP
trap 'exit 130' INT
trap 'exit 143' TERM
# mktemp 默认 0700，服务由另一个用户运行，需要可读的发布目录。
chmod 755 "$NEW"

# 完整读取并限制压缩包、解压大小和可用磁盘空间。
command -v python3 >/dev/null || { echo "部署需要 python3" >&2; exit 1; }
python3 -c 'import gzip
import os
import shutil
import sys
import tarfile
import tempfile
from pathlib import Path, PurePosixPath

root = Path(sys.argv[1])
MIB = 1024 * 1024
PACK_MAX = 128 * MIB
TAR_MAX = 512 * MIB
RESERVE = 256 * MIB
ENTRY_MAX = 20000


def space(n=0):
    if shutil.disk_usage(root).free < RESERVE + n:
        raise ValueError('\''磁盘剩余空间不足（保留 256 MiB）'\'')


def bounded_copy(src, dst, limit, label):
    total = 0
    while True:
        chunk = src.read(min(MIB, limit - total + 1))
        if not chunk:
            return
        total += len(chunk)
        if total > limit:
            raise ValueError(f'\''{label}超过 {limit // MIB} MiB'\'')
        space(len(chunk))
        dst.write(chunk)


try:
    # 临时文件与发布目录同盘，关闭时删除；完整读取而不是静默截断。
    with tempfile.TemporaryFile(dir=root) as packed, tempfile.TemporaryFile(dir=root) as raw:
        bounded_copy(sys.stdin.buffer, packed, PACK_MAX, '\''压缩包'\'')
        packed.seek(0)
        with gzip.GzipFile(fileobj=packed) as gz:
            bounded_copy(gz, raw, TAR_MAX, '\''解压后的 tar'\'')
        raw.seek(0)
        count = total = 0
        with tarfile.open(fileobj=raw, mode='\''r:'\'') as archive:
            for member in archive:
                count += 1
                if count > ENTRY_MAX:
                    raise ValueError('\''归档条目过多'\'')
                name = PurePosixPath(member.name)
                if name.is_absolute() or '\''..'\'' in name.parts:
                    raise ValueError('\''不安全的归档路径'\'')
                target = root.joinpath(*name.parts)
                if member.isdir():
                    target.mkdir(parents=True, exist_ok=True)
                    continue
                if member.type not in (tarfile.REGTYPE, tarfile.AREGTYPE) or member.sparse is not None or target == root or member.size < 0:
                    raise ValueError('\''只接受普通文件和目录，不接受链接、稀疏文件或特殊文件'\'')
                total += member.size
                if total > TAR_MAX:
                    raise ValueError('\''文件总大小超过解压预算'\'')
                space(member.size)
                target.parent.mkdir(parents=True, exist_ok=True)
                with archive.extractfile(member) as src, target.open('\''xb'\'') as dst:
                    bounded_copy(src, dst, member.size, '\''文件'\'')
                if target.stat().st_size != member.size:
                    raise ValueError('\''归档文件不完整'\'')
                target.chmod(0o755 if member.mode & 0o111 else 0o644)
            # tarfile 可能把坏 header 当结束；必须确有两个零块。
            raw.seek(archive.offset)
            if raw.read(1024) != bytes(1024):
                raise ValueError('\''tar 结束标记缺失或无效'\'')
    space()
except (OSError, ValueError, EOFError, tarfile.TarError) as exc:
    print(f'\''部署包拒绝：{exc}'\'', file=sys.stderr)
    sys.exit(1)
' "$NEW"
if [ ! -f "$NEW/server/main.js" ]; then echo "代码包不完整，取消部署"; exit 1; fi

cd "$NEW"
if [ -f package-lock.json ]; then npm ci --omit=dev --no-audit --no-fund --ignore-scripts --loglevel=error
else npm install --omit=dev --no-audit --no-fund --ignore-scripts --loglevel=error; fi

PREV="$(readlink -e "$BASE/current" 2>/dev/null || true)"
if [ -e "$BASE/current" ] && [ ! -L "$BASE/current" ]; then
  echo "current 不是符号链接，取消部署" >&2; exit 1
fi
RUN="$(running)"; RUNDIR=""; want=""
[ -n "$RUN" ] && [ -d "$REL/$RUN" ] && RUNDIR="$REL/$RUN"
phase=switching
switch "$NEW"
if [ -n "$RUNDIR" ] && same_runtime "$NEW" "$RUNDIR"; then
  echo "服务器用到的档和在跑的 $RUN 一样：只换 current，不重启（#328）"
else
  restart
fi
if [ "$restarted" = 1 ]; then healthy "$(basename "$NEW")"; else healthy "$RUN"; fi
phase=committed
[ "$restarted" = 1 ] && RUNDIR="$(readlink -e "$BASE/current")"

# 保留当前、上一个版本及最多一个其他最近版本；清理失败不影响已验证的服务。
kept=0
while IFS= read -r -d '' entry; do
  dir="${entry#* }"
  if [ "$dir" = "$NEW" ] || [ "$dir" = "$PREV" ] || [ "$dir" = "$RUNDIR" ]; then continue; fi # 进程在跑的那一版一定留着：worker 重开要从那里读档（#328）
  if [ "$kept" -lt 1 ]; then kept=$((kept+1)); continue; fi
  rm -rf -- "$dir" || echo "旧版本清理失败：$dir" >&2
done < <(find "$REL" -mindepth 1 -maxdepth 1 -type d -printf '%T@ %p\0' | sort -zrn)
echo "部署完成：$(basename "$NEW")"

# 业务代码部署成功不等于系统配置已经应用。只告警，不执行提权操作。
(
  warn() { printf '警告：系统配置检查：%s\n' "$1" >&2; }
  applied=/etc/jingshan-deploy-applied.sha256
  if ! cmp -s "$NEW/deploy/jingshan-deploy.sh" /usr/local/bin/jingshan-deploy; then
    warn '发布包中的部署 helper 与已安装版本不同或缺失，请管理员核对。'
  fi
  if [ ! -f "$applied" ] || [ -L "$applied" ] || [ "$(stat -c '%u:%a' "$applied" 2>/dev/null)" != 0:644 ]; then
    warn '没有可信的完整 setup 记录；首次安装或局部更新需管理员核对，不能确认系统配置版本。'
    exit 0
  fi
  expected_hash() { awk -v key="$1" '$2 == key { print $1 }' "$applied"; }
  current_hash() { sha256sum -- "$1" 2>/dev/null | awk '{print $1}'; }
  expected=$(expected_hash setup)
  actual=$(current_hash "$NEW/deploy/setup-ec2.sh") || actual=''
  if [ -z "$actual" ] || [ "$expected" != "$actual" ]; then
    warn '发布包中的 setup 与最后一次完整安装记录不同或缺失，请管理员核对系统配置。'
  fi
  for file in /etc/systemd/system/jingshan.service /etc/nginx/nginx.conf \
      /etc/nginx/conf.d/jingshan-http.conf /etc/nginx/sites-available/jingshan \
      /etc/ssh/sshd_config.d/50-jingshan.conf /etc/nginx/conf.d/jingshan-cloudflare.conf /etc/sysctl.d/60-jingshan.conf; do
    expected=$(expected_hash "$file")
    if [ "$file" = /etc/nginx/conf.d/jingshan-cloudflare.conf ] && [ ! -e "$file" ] && [ ! -L "$file" ]; then
      actual=absent
    else
      actual=$(current_hash "$file") || actual=''
    fi
    if [ -z "$actual" ] || [ "$expected" != "$actual" ]; then
      warn "$file 与上次记录不同、缺失或不可读（可能是有意的本地调整）。"
    fi
  done
) || printf '警告：系统配置检查未能完成，请管理员核对。\n' >&2
