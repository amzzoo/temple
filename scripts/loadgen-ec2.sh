#!/bin/bash
# 压测机（EC2 c6a.xlarge，新加坡）开机、关机、跑一批压测（#72 / #172）。在工作机上执行（用工作机的 IAM Role，不用 Access Key）。
# 只动这一台：实例 ID、区域写死（环境变量改不了）；只 stop-instances，不创建、终止、升级任何实例。
#   scripts/loadgen-ec2.sh status          状态和公网 IP
#   scripts/loadgen-ec2.sh up              没在跑就开机，等到 status-ok、SSH 通；印出公网 IP（停机再开会变，不要写死）
#   scripts/loadgen-ec2.sh down [--force]  确认没有一批在用、上面没有压测程序才停；查不清楚就不停（--force 不管）；停不下来退出码 1
#   scripts/loadgen-ec2.sh run 命令…       拿到锁 → 开机 → 执行命令（环境变量 GEN_IP 是公网 IP）→ 停机。连续多轮只开关一次
#                                          已经开着的：上面没有压测程序才接管（结束时照样停）；有、或查不清楚就不跑
# run 拿着工作机上的锁（LOCK），同一时间只能有一批；手动 down 看到锁被拿着就不停。
# run 正常结束、出错、Ctrl-C、TERM 都会停机；kill -9、工作机断电这类收不到信号的情况停不了，要手动 down。
# 钥匙只用 LOADGEN_KEY 指的文件（默认 ~/.ssh/loadtest.pem），不印、不复制。
set -u
readonly ID=i-01a7b05dbca858755 R=ap-southeast-1
PORT=${LOADGEN_SSH_PORT:-8443} KEY=${LOADGEN_KEY:-$HOME/.ssh/loadtest.pem}
LOCK=${LOADGEN_LOCK:-$HOME/.cache/loadgen-ec2.lock}
TRIES=${LOADGEN_SSH_TRIES:-6} GAP=${LOADGEN_SSH_GAP:-10} # 开机后等 SSH：试几次、隔几秒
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
  for ((i = 1; i <= TRIES; i++)); do "${SSH[@]}" "ubuntu@$a" true 2> /dev/null && { echo "$a"; return 0; }; [ $i -lt $TRIES ] && sleep "$GAP"; done
  echo "SSH 不通：$a" >&2; return 1
}

# 压测机上有几个压测程序：印出个数；SSH 或检查本身失败就回传 1（不能当成"没有"）
# 用 [s]cripts 当样式：执行这个检查的 shell 自己的命令行里没有 "scripts/loadtest.js"，不会算到自己
busy() {
  local a out; a=$(ip) || return 1
  out=$("${SSH[@]}" "ubuntu@$a" 'n=$(pgrep -fc "[s]cripts/loadtest\.js"); rc=$?; [ $rc -le 1 ] && echo "n=$n"') || return 1
  case $out in n=[0-9]*) echo "${out#n=}" ;; *) return 1 ;; esac
}

stop() {
  aws ec2 stop-instances --instance-ids "$ID" --region "$R" --output text > /dev/null || { echo "stop-instances 失败" >&2; return 1; }
  aws ec2 wait instance-stopped --instance-ids "$ID" --region "$R" || { echo "等不到 stopped" >&2; return 1; }
  echo "压测机已停止（$(date -u +%H:%M:%S) UTC）" >&2
}

down() {
  local st n; st=$(q State.Name) || { echo "查不到压测机状态，没有关" >&2; return 1; }
  [ "$st" = stopped ] && { echo "压测机已经停了" >&2; return 0; }
  if [ "${1:-}" != --force ]; then
    if ! flock -n 9; then echo "有一批压测正拿着锁（$LOCK），没有关（确定要关加 --force）" >&2; return 1; fi
    if [ "$st" = running ]; then
      n=$(busy) || { echo "查不清楚压测机上有没有压测程序（SSH 或检查失败），没有关（确定要关加 --force）" >&2; return 1; }
      [ "$n" -gt 0 ] && { echo "压测机上还有 $n 个压测程序在跑，没有关（确定要关加 --force）" >&2; return 1; }
    fi
  fi
  stop
}

mkdir -p "$(dirname "$LOCK")"; exec 9>> "$LOCK"
case ${1:-} in
  status) echo "$(q State.Name) $(q PublicIpAddress) $(q InstanceType)" ;;
  up) flock -n 9 || { echo "有一批压测正拿着锁（$LOCK），这里不开机" >&2; exit 1; }; up ;; # 和 run、down 用同一把锁（run 里面的 up 不再拿锁）
  down) shift; down "$@" ;;
  run)
    shift; [ $# -gt 0 ] || { echo "用法：$0 run 命令…" >&2; exit 2; }
    flock -n 9 || { echo "另一批压测正在用压测机（$LOCK），这批不跑" >&2; exit 1; }
    # 已经开着（不是这批开的，例如维护者手动开了、直接在上面跑）：先确认上面没有压测程序才接管；
    # 有，或查不清楚，就不跑、也不挂会停机的清理（不能停掉别人的那批，#182 复审）。pending / stopping 这类中间状态也不接管
    st=$(q State.Name) || { echo "查不到压测机状态，这批不跑" >&2; exit 1; }
    case $st in
      stopped) ;;
      running) n=$(busy) || { echo "压测机已经开着，查不清楚上面有没有压测程序，这批不接管、不跑" >&2; exit 1; }
               [ "$n" -gt 0 ] && { echo "压测机已经开着，上面有 $n 个压测程序在跑（不是这批的），这批不接管、不跑" >&2; exit 1; } ;;
      *) echo "压测机是 $st（不是这批开的），这批不接管、不跑" >&2; exit 1 ;;
    esac
    # 到这里才算这批负责开关：清理在第一次可能开机之前就挂上（开机、等 SSH 的时候被打断也会停）
    code=1
    cleanup() { trap - EXIT INT TERM; if stop_out=$(down --force 2>&1); then echo "$stop_out" >&2; else echo "$stop_out" >&2; echo "【注意】压测机没有停下来，要手动停（$0 down --force）" >&2; [ "$code" -eq 0 ] && code=1; fi; exit "$code"; }
    child=
    trap cleanup EXIT; trap 'code=130; [ -n "$child" ] && { pkill -TERM -P "$child" 2> /dev/null; kill "$child" 2> /dev/null; }; exit 130' INT TERM
    GEN_IP=$(up) || { echo "压测机没开起来，这批不跑" >&2; code=1; exit 1; }
    export GEN_IP
    # 命令放到背景、用 wait 等：bash 要等前景命令结束才处理信号，wait 才能马上被 Ctrl-C / TERM 打断
    "$@" & child=$!
    wait "$child"; code=$?; child=
    echo "这批结束（退出码 $code），关压测机" >&2
    exit "$code" ;;
  *) sed -n '2,11p' "$0"; exit 2 ;;
esac
