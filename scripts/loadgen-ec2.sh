#!/bin/bash
# 压测机（EC2 c6a.xlarge，新加坡）开机、关机、跑一批压测（#72 / #172）。在工作机上执行（用工作机的 IAM Role，不用 Access Key）。
# 只动这一台：实例 ID、区域写死，不从列表挑；不创建、终止、升级任何实例。关机是"停止"（stop-instances），不是终止。
#   scripts/loadgen-ec2.sh status          状态和公网 IP
#   scripts/loadgen-ec2.sh up              没在跑就开机，等到 status-ok、SSH 通；公网 IP 印出来（停机再开会变，不要写死）
#   scripts/loadgen-ec2.sh down [--force]  上面没有 loadtest.js 在跑才停（--force 不管），等到 stopped；停不下来退出码 1
#   scripts/loadgen-ec2.sh run 命令…       up → 执行命令（环境变量 GEN_IP 是公网 IP）→ 不论成功失败、中途被打断都 down
# 连续多轮压测只开关一次：把整批写成一个命令交给 run。钥匙只用 LOADGEN_KEY 指的文件（默认 ~/.ssh/loadtest.pem），不印、不复制。
set -u
ID=${LOADGEN_ID:-i-01a7b05dbca858755} R=${LOADGEN_REGION:-ap-southeast-1} PORT=${LOADGEN_SSH_PORT:-8443}
KEY=${LOADGEN_KEY:-$HOME/.ssh/loadtest.pem}
SSH=(ssh -p "$PORT" -i "$KEY" -o IdentitiesOnly=yes -o BatchMode=yes -o ConnectTimeout=10 -o StrictHostKeyChecking=accept-new)
q() { aws ec2 describe-instances --instance-ids "$ID" --region "$R" --query "Reservations[0].Instances[0].$1" --output text; }
ip() { local a; a=$(q PublicIpAddress) || return 1; [ -n "$a" ] && [ "$a" != None ] && echo "$a"; }

up() {
  local st; st=$(q State.Name) || { echo "查不到压测机状态" >&2; return 1; }
  echo "压测机 $ID：$st" >&2
  case $st in
    running) ;;
    stopped) aws ec2 start-instances --instance-ids "$ID" --region "$R" --output text > /dev/null || return 1
             aws ec2 wait instance-running --instance-ids "$ID" --region "$R" && aws ec2 wait instance-status-ok --instance-ids "$ID" --region "$R" || { echo "等不到 running / status-ok" >&2; return 1; } ;;
    pending) aws ec2 wait instance-running --instance-ids "$ID" --region "$R" && aws ec2 wait instance-status-ok --instance-ids "$ID" --region "$R" || return 1 ;;
    stopping) aws ec2 wait instance-stopped --instance-ids "$ID" --region "$R" && { up; return; } ;;
    *) echo "状态是 $st，不动它" >&2; return 1 ;;
  esac
  local a; a=$(ip) || { echo "查不到公网 IP" >&2; return 1; }
  for _ in 1 2 3 4 5 6; do "${SSH[@]}" "ubuntu@$a" true 2> /dev/null && { echo "$a"; return 0; }; sleep 10; done
  echo "SSH 不通：$a" >&2; return 1
}

down() {
  local st a n; st=$(q State.Name) || { echo "查不到压测机状态，没有关" >&2; return 1; }
  [ "$st" = stopped ] && { echo "压测机已经停了" >&2; return 0; }
  if [ "${1:-}" != --force ] && [ "$st" = running ] && a=$(ip); then
    n=$("${SSH[@]}" "ubuntu@$a" 'pgrep -fc "scripts/loadtest.js"' 2> /dev/null)
    [ "${n:-0}" -gt 0 ] 2> /dev/null && { echo "压测机上还有 $n 个压测程序在跑，没有关（确定要关加 --force）" >&2; return 1; }
  fi
  aws ec2 stop-instances --instance-ids "$ID" --region "$R" --output text > /dev/null || { echo "stop-instances 失败" >&2; return 1; }
  aws ec2 wait instance-stopped --instance-ids "$ID" --region "$R" || { echo "等不到 stopped" >&2; return 1; }
  echo "压测机已停止（$(date -u +%H:%M:%S) UTC）" >&2
}

case ${1:-} in
  status) echo "$(q State.Name) $(q PublicIpAddress) $(q InstanceType)" ;;
  up) up ;;
  down) shift; down "$@" ;;
  run)
    shift; [ $# -gt 0 ] || { echo "用法：$0 run 命令…" >&2; exit 2; }
    GEN_IP=$(up) || { echo "压测机没开起来，这批不跑" >&2; down; exit 1; }
    export GEN_IP
    trap 'down --force || echo "【注意】压测机没有停下来，要手动停" >&2' EXIT
    trap 'exit 130' INT TERM
    "$@"; code=$?
    echo "这批结束（退出码 $code），关压测机" >&2
    exit $code ;;
  *) sed -n '2,9p' "$0"; exit 2 ;;
esac
