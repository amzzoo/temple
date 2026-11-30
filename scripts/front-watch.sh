#!/usr/bin/env bash
# #301 快速触发：每 10 秒用 git ls-remote 看 temple-front main 的 SHA（git 请求，不算 GitHub API 的次数）；
# 变了才用一次 API 触发 Front sync（workflow_dispatch）。同一个 SHA 只触发一次（记在 STATE）；失败退避 10 秒起、加倍、最多 10 分钟。
# 30 分钟的定时任务照旧是备用。由 systemd 服务 temple-front-watch 以独立的 frontwatch 帐户执行（CI 的 ghrunner 读不到它的 token，#309 Codex）（scripts/front-watch-install.sh）
set -u
TOKEN_FILE=${TOKEN_FILE:-/etc/temple-front-watch/token} STATE=${STATE:-/var/lib/temple-front-watch/sha}
API=https://api.github.com/repos/amzzoo/temple/actions/workflows/front-sync.yml/dispatches
last=$(cat "$STATE" 2>/dev/null || true) back=10
log(){ echo "$(date -u +%FT%TZ) $*"; }
fail(){ log "$1，${back} 秒后再试"; sleep "$back"; back=$(( back * 2 > 600 ? 600 : back * 2 )); }
while :; do
  sha=$(timeout 20 git ls-remote https://github.com/amzzoo/temple-front.git refs/heads/main 2>/dev/null | cut -f1)
  if [ -z "$sha" ]; then fail "拿不到公开 main 的 SHA"; continue; fi
  if [ "$sha" != "$last" ]; then
    # token 经标准输入交给 curl（-K -），不出现在进程参数里（#309 Codex）；printf 是 shell 内建的
    code=$(printf 'header = "Authorization: Bearer %s"\n' "$(<"$TOKEN_FILE")" | curl -s -K - -o /dev/null -w '%{http_code}' --max-time 20 -X POST -H "Accept: application/vnd.github+json" "$API" -d '{"ref":"main"}')
    if [ "$code" != 204 ]; then fail "触发失败（HTTP $code）"; continue; fi
    log "公开 main ${sha:0:7}：已触发 Front sync"; last=$sha; echo "$sha" > "$STATE"
  fi
  back=10; sleep 10
done
