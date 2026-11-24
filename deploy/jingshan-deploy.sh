#!/usr/bin/env bash
# 静山寺 · 部署命令（安装在 /usr/local/bin/jingshan-deploy，由 root 拥有）
# 以 deploy 用户运行：从标准输入读入代码包（tar.gz），解压成一个新版本，切换过去，重启并检查。
# 检查失败就自动退回上一个版本。GitHub Actions 通过 SSH 调用它；deploy 用户除此之外什么都做不了。
set -euo pipefail
umask 022

BASE=/opt/jingshan
REL="$BASE/releases"
NEW="$REL/$(date -u +%Y%m%d-%H%M%S)"
mkdir -p "$NEW"

# 最多读 50 MB，防止被塞爆磁盘
head -c 52428800 | tar -xz -C "$NEW" --no-same-owner --no-same-permissions
if [ ! -f "$NEW/server/main.js" ]; then echo "代码包不完整，取消部署"; rm -rf "$NEW"; exit 1; fi

cd "$NEW"
if [ -f package-lock.json ]; then npm ci --omit=dev --no-audit --no-fund --ignore-scripts --loglevel=error
else npm install --omit=dev --no-audit --no-fund --ignore-scripts --loglevel=error; fi

PREV="$(readlink -f "$BASE/current" 2>/dev/null || true)"
switch() { ln -sfn "$1" "$BASE/current.tmp" && mv -Tf "$BASE/current.tmp" "$BASE/current"; }
switch "$NEW"
sudo /usr/bin/systemctl restart jingshan

ok=""
for _ in $(seq 1 30); do
  sleep 0.5
  if curl -fsS http://127.0.0.1:3000/health >/dev/null 2>&1; then ok=1; break; fi
done

if [ -z "$ok" ]; then
  echo "新版本启动失败，退回上一个版本"
  if [ -n "$PREV" ] && [ -d "$PREV" ]; then switch "$PREV"; sudo /usr/bin/systemctl restart jingshan; fi
  exit 1
fi

# 只保留最近 3 个版本
ls -1dt "$REL"/*/ 2>/dev/null | tail -n +4 | xargs -r rm -rf
echo "部署完成：$(basename "$NEW")"
