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
restart() { sudo -n /usr/bin/systemctl restart jingshan; }
healthy() {
  local i
  for ((i=0; i<30; i++)); do
    sleep 0.5
    if curl -fsS --connect-timeout 1 --max-time 2 http://127.0.0.1:3000/health >/dev/null 2>&1; then return 0; fi
  done
  return 1
}
finish() {
  local rc=$?
  trap - EXIT
  trap '' HUP INT TERM
  if [ "$phase" = switching ]; then
    rc=1
    if [ -n "$PREV" ] && [ -d "$PREV" ]; then
      echo "新版本部署失败，退回上一个版本" >&2
      if switch "$PREV" && restart && healthy; then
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

# 最多读 50 MB；压缩包/解压空间预算另行处理。
head -c 52428800 | tar -xz -C "$NEW" --no-same-owner --no-same-permissions
if [ ! -f "$NEW/server/main.js" ]; then echo "代码包不完整，取消部署"; exit 1; fi

cd "$NEW"
if [ -f package-lock.json ]; then npm ci --omit=dev --no-audit --no-fund --ignore-scripts --loglevel=error
else npm install --omit=dev --no-audit --no-fund --ignore-scripts --loglevel=error; fi

PREV="$(readlink -e "$BASE/current" 2>/dev/null || true)"
if [ -e "$BASE/current" ] && [ ! -L "$BASE/current" ]; then
  echo "current 不是符号链接，取消部署" >&2; exit 1
fi
phase=switching
switch "$NEW"
restart
healthy
phase=committed

# 保留当前、上一个版本及最多一个其他最近版本；清理失败不影响已验证的服务。
kept=0
while IFS= read -r -d '' entry; do
  dir="${entry#* }"
  if [ "$dir" = "$NEW" ] || [ "$dir" = "$PREV" ]; then continue; fi
  if [ "$kept" -lt 1 ]; then kept=$((kept+1)); continue; fi
  rm -rf -- "$dir" || echo "旧版本清理失败：$dir" >&2
done < <(find "$REL" -mindepth 1 -maxdepth 1 -type d -printf '%T@ %p\0' | sort -zrn)
echo "部署完成：$(basename "$NEW")"
