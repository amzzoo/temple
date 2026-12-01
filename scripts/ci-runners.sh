#!/usr/bin/env bash
# 孟买的测试 runner（EC2 temple-ci-runner-mumbai，上面跑 mumbai-test-1、mumbai-test-2，标签 temple-test，#404）：照排队自动开关机，省钱。
#   scripts/ci-runners.sh status        现在的状态：机器、两个 runner、排队的测试
#   scripts/ci-runners.sh start|stop    手动开、关
#   scripts/ci-runners.sh auto          看一次：有 temple-test 的测试在排、机器是关的 → 开；
#                                       机器开着、两个 runner 都闲、也没有在排的 → 闲了 IDLE_MIN 分钟才关（有 runner 在跑就绝不关）
#   scripts/ci-runners.sh loop          每 60 秒 auto 一次（在维护者的 Windows 上背景跑；关了这个就只靠 cc-test-1，不会出错）
# 要 gh（登入过）和 AWS CLI（这台机器的 IAM 使用者只能开、关、看这台机器）。只开关机器，不改机器上的东西。
set -euo pipefail
ID=${CI_RUNNER_ID:-i-0d08d2290e523f856} R=${CI_RUNNER_REGION:-ap-south-1} REPO=${CI_REPO:-amzzoo/temple}
IDLE_MIN=${IDLE_MIN:-20} STATE=${CI_RUNNER_STATE:-${TMPDIR:-/tmp}/ci-runners.last-busy}
AWS=${AWS:-$(command -v aws || echo "/c/Program Files/Amazon/AWSCLIV2/aws.exe")}
aws_() { "$AWS" ec2 "$@" --region "$R" --output text; }
state() { aws_ describe-instances --instance-ids "$ID" --query 'Reservations[0].Instances[0].State.Name'; }
# 两个孟买 runner 有几个在跑（GitHub 看到的；机器关着时是 offline、0 个）
busy() { gh api "repos/$REPO/actions/runners" --jq '[.runners[] | select(.name | startswith("mumbai-")) | select(.busy)] | length'; }
# 在排的测试有几个：「Test and deploy」的第一个 job 就是测试，run 还是 queued 就表示测试在等 runner（#408 审计：一次 API 就够，
# 原来每个 run 各问一次，最坏每分钟 60 多次，而这台机器上所有会话共用同一个 gh 的额度）
queued() { gh api "repos/$REPO/actions/runs?status=queued&per_page=100" --jq '[.workflow_runs[] | select(.name == "Test and deploy")] | length'; }
now() { date +%s; }
log() { echo "$(date -u +%H:%M:%S) $*"; }
case "${1:-status}" in
  status) log "机器 $(state)；孟买 runner 在跑 $(busy) 个；在排的测试 $(queued) 个" ;;
  start) aws_ start-instances --instance-ids "$ID" > /dev/null; log "开机：$ID" ;;
  stop)
    [ "$(busy)" = 0 ] || { log "有孟买 runner 在跑，不关"; exit 1; }
    aws_ stop-instances --instance-ids "$ID" > /dev/null; log "关机：$ID" ;;
  auto)
    s=$(state) q=$(queued) b=$(busy)
    if [ "$q" -gt 0 ] || [ "$b" -gt 0 ]; then now > "$STATE"; fi
    if [ "$s" = stopped ] && [ "$q" -gt 0 ]; then aws_ start-instances --instance-ids "$ID" > /dev/null; log "有 $q 个测试在排、机器是关的 → 开机"; exit 0; fi
    if [ "$s" = running ] && [ "$q" = 0 ] && [ "$b" = 0 ]; then
      last=$(cat "$STATE" 2>/dev/null || echo 0); [ "$last" -gt 0 ] || { now > "$STATE"; last=$(now); }
      idle=$(( ($(now) - last) / 60 ))
      # 关之前再问一次在跑的（#408 审计）：判断到关机之间要是刚好有 job 分到孟买 runner，就不关
      if [ "$idle" -ge "$IDLE_MIN" ] && [ "$(busy)" = 0 ]; then aws_ stop-instances --instance-ids "$ID" > /dev/null; log "闲了 $idle 分钟 → 关机"; rm -f "$STATE"; exit 0; fi
      log "机器开着、闲了 $idle / $IDLE_MIN 分钟"
    else log "机器 $s；在排 $q 个；孟买 runner 在跑 $b 个"; fi ;;
  loop) while true; do "$0" auto || true; sleep 60; done ;;
  *) echo "用法：$0 status|start|stop|auto|loop" >&2; exit 2 ;;
esac
