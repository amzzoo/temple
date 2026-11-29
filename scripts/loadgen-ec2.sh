#!/bin/bash
# 压测机（EC2 c6a.xlarge，新加坡）开机、关机、跑一批压测（#72 / #172）。在工作机上执行（用工作机的 IAM Role，不用 Access Key）。
# 只动这一台：实例 ID、区域写死（环境变量改不了）；只 stop-instances，不创建、终止、升级任何实例。
#   scripts/loadgen-ec2.sh status          状态、公网 IP、谁拿着压测锁
#   scripts/loadgen-ec2.sh up              拿到压测锁、没在跑就开机，等到 status-ok、SSH 通，再拿压测机上的整批锁；印出公网 IP（停机再开会变，不要写死）。
#                                          两把锁一直拿着，down 才放（整批锁随停机消失）；开着的机器上有别的批次拿着整批锁就不接管
#   scripts/loadgen-ec2.sh down [--force]  拿到（或本来就拿着）压测锁、确认压测机上的整批锁不是别的批次的、上面没有压测程序才停；查不清楚就不停
#                                          --force：不查压测程序，整批锁查不到（SSH 不通）也停；查得到是别的批次的照样不停；照样要锁
#                                          已经发了停机、结果没确认：压测锁留着（记在 LOADGEN_HELD），之后的 down 接着用这把
#   scripts/loadgen-ec2.sh run 命令…       拿到压测锁 → 开机 → 压测机上拿整批锁 → 执行命令（环境变量 GEN_IP 是公网 IP）→ 停机 → 确认停了才放锁
#                                          已经开着的：上面没有压测程序才接管（结束时照样停）；有、或查不清楚就不跑
#   scripts/loadgen-ec2.sh unlock SHA      人工恢复：确认压测机停了、锁还是 SHA 那一把，才放掉（异常退出留下的锁；不会自动过期）
# 压测锁（#168，维护者批准的双锁方案）：
#   1. GitHub 上的 ref（默认 refs/heads/locks/loadtest）：每批产生一个独一无二的提交（记 owner、批次、开始时间、用途，不含密钥），
#      用 git push 的 --force-with-lease=ref:（空的预期 = ref 必须不存在）建立。git 的 ref 更新在服务器上是比较后交换，两边同时建只有一边成功。
#      放锁也比较 SHA（--force-with-lease=ref:SHA），不是自己的锁删不掉。结果不确定（断网）就用 ls-remote 核对；还是不确定就不开机、不放锁。
#      锁的 ref 只是协调用，不进 main、不触发 CI（deploy.yml 只在 main 和 PR 上跑）。
#   2. 压测机上的整批锁（~/.loadgen-batch.lock）：整批的所有分片共用一把，不是一个分片一把；SSH 断了也照样拿着，批次结束才放。
#   3. 工作机上的 flock（LOCK）照旧：同一台机器上同时只有一批。
# run 正常结束、出错、Ctrl-C、TERM 都会停机；停不下来就**留着锁**，人工确认后用 unlock。kill -9、工作机断电收不到信号，锁和机器都要人工处理。
# 钥匙只用 LOADGEN_KEY 指的文件（默认 ~/.ssh/loadtest.pem），不印、不复制。Git 用这台机器原本的 GitHub 凭证，不在这里读、不印。
set -u
readonly ID=i-01a7b05dbca858755 R=ap-southeast-1
PORT=${LOADGEN_SSH_PORT:-8443} KEY=${LOADGEN_KEY:-$HOME/.ssh/loadtest.pem}
LOCK=${LOADGEN_LOCK:-$HOME/.cache/loadgen-ec2.lock}
TRIES=${LOADGEN_SSH_TRIES:-6} GAP=${LOADGEN_SSH_GAP:-10} # 开机后等 SSH：试几次、隔几秒
SSH=(ssh -p "$PORT" -i "$KEY" -o IdentitiesOnly=yes -o BatchMode=yes -o ConnectTimeout=10 -o StrictHostKeyChecking=accept-new)
# 压测锁的位置：仓库固定；LOADGEN_LOCK_REMOTE 只给测试用（本机的 bare 仓库），ref 只能是 locks/loadtest 或测试用的 locks/loadtest-test…
LOCK_REMOTE=${LOADGEN_LOCK_REMOTE:-https://github.com/amzzoo/temple.git}
LOCK_REF=${LOADGEN_LOCK_REF:-refs/heads/locks/loadtest}
[[ $LOCK_REF =~ ^refs/heads/locks/loadtest(-test[a-z0-9-]*)?$ ]] || { echo "LOADGEN_LOCK_REF 只能是 refs/heads/locks/loadtest 或 …/loadtest-test…" >&2; exit 2; }
HELD=${LOADGEN_HELD:-$HOME/.cache/loadgen-ec2.held} # up 拿到的锁记在这里（SHA），down 用它确认是自己的
OWNER=${LOADGEN_OWNER:-$(id -un)@$(hostname -s 2> /dev/null || echo host)} PURPOSE=${LOADGEN_PURPOSE:-}

q() { aws ec2 describe-instances --instance-ids "$ID" --region "$R" --query "Reservations[0].Instances[0].$1" --output text; }
ip() { local a; a=$(q PublicIpAddress) || return 1; [ -n "$a" ] && [ "$a" != None ] && echo "$a"; }

# ---------- GitHub 上的压测锁 ----------
GD=$(mktemp -d) && git init -q --bare "$GD" || { echo "建不了暂存的 git 目录" >&2; exit 1; }
trap 'rm -rf -- "$GD"' EXIT
g() { git --git-dir="$GD" "$@"; }
# 远端现在的锁：印出 SHA（没有锁就印空的）；查不到回传 1
lock_now() {
  local out rc
  out=$(g ls-remote --exit-code "$LOCK_REMOTE" "$LOCK_REF" 2> /dev/null); rc=$?
  case $rc in 0) echo "${out%%[[:space:]]*}" ;; 2) echo '' ;; *) return 1 ;; esac
}
# 锁是谁的：lock.json（owner、批次、开始时间、用途；不含密钥）
lock_who() { { g fetch -q --no-tags "$LOCK_REMOTE" "$LOCK_REF" 2> /dev/null && g show FETCH_HEAD:lock.json 2> /dev/null | head -c 400; } || echo "SHA $1"; }
# 拿锁：成功印出这把锁的 SHA；已经有人拿着、或结果不确定都回传 1（不确定时如果其实建成了，印出 SHA 给人工 unlock）
lock_take() {
  local batch body blob tree sha now
  batch=$(date -u +%Y%m%d-%H%M%S)-$$-$RANDOM
  body=$(printf '{"owner":"%s","batch":"%s","start":"%s","purpose":"%s","instance":"%s"}' "${OWNER//\"/}" "$batch" "$(date -u +%FT%TZ)" "${PURPOSE//\"/}" "$ID")
  blob=$(printf '%s\n' "$body" | g hash-object -w --stdin) && tree=$(printf '100644 blob %s\tlock.json\n' "$blob" | g mktree) &&
    sha=$(GIT_AUTHOR_NAME=loadgen GIT_AUTHOR_EMAIL=loadgen@localhost GIT_COMMITTER_NAME=loadgen GIT_COMMITTER_EMAIL=loadgen@localhost g commit-tree "$tree" -m "loadtest lock $batch") ||
    { echo "建不了锁的提交" >&2; return 1; }
  if g push -q --no-verify --force-with-lease="$LOCK_REF:" "$LOCK_REMOTE" "$sha:$LOCK_REF" 2> "$GD/push.err"; then echo "$sha"; return 0; fi
  if now=$(lock_now); then
    [ "$now" = "$sha" ] && { echo "$sha"; return 0; } # push 报错但其实建成了
    if [ -n "$now" ]; then echo "压测锁已经有人拿着（$(lock_who "$now")），这里不开机、不跑" >&2
    else echo "拿不到压测锁（$(head -c 300 "$GD/push.err")），这里不开机、不跑" >&2; fi
  else
    echo "拿锁的结果不确定（查不到远端：$(head -c 300 "$GD/push.err")），这里不开机、不跑。之后看到锁是 $sha 的话，是这次留下的：确认压测机停着后 unlock $sha" >&2
  fi
  return 1
}
# 放锁：只放自己那一把（比较 SHA）。放掉了、或远端已经没有这把锁回传 0；放不掉、或结果不确定回传 1
lock_drop() {
  local sha=$1 now
  g push -q --no-verify --force-with-lease="$LOCK_REF:$sha" "$LOCK_REMOTE" ":$LOCK_REF" 2> "$GD/push.err" && return 0
  now=$(lock_now) || { echo "放锁的结果不确定（查不到远端），锁可能还在：$sha" >&2; return 1; }
  [ "$now" = "$sha" ] && { echo "放不掉压测锁 $sha（$(head -c 300 "$GD/push.err")）" >&2; return 1; }
  [ -n "$now" ] && echo "压测锁已经不是 $sha（现在是 $now），没有动它" >&2
  return 0
}

# ---------- 压测机上的整批锁 ----------
# 拿锁：flock 由背景的 sleep 拿着（setsid），SSH 断了也不放；owner 是这批的、锁确实被拿着才算拿到
# 开机后 SSH 有时通了一下又断一阵（第二十二、二十三、三十五次都遇过）：SSH 本身失败（退出码 255）就照 up 的 TRIES / GAP 再试。
# 远端那段可以重跑：上一次其实拿到了，这次看到 owner 是自己、锁拿着，照样是 ok
remote_take() {
  local out i rc
  for ((i = 1; i <= TRIES; i++)); do
    out=$(remote_take_once "$1" "$2"); rc=$?
    [ $rc -ne 255 ] && break
    [ $i -lt $TRIES ] && { echo "压测机上的整批锁：SSH 第 $i 次失败，$GAP 秒后再试" >&2; sleep "$GAP"; }
  done
  [ $rc -eq 0 ] || { echo "压测机上的整批锁：SSH 失败" >&2; return 1; }
  case $out in remote-lock=ok) return 0 ;; *) echo "压测机上的整批锁被别的批次拿着（${out#remote-lock=busy}）" >&2; return 1 ;; esac
}
remote_take_once() {
  "${SSH[@]}" "ubuntu@$1" "f=\$HOME/.loadgen-batch
    if flock -n \$f.lock true; then
      rm -f \$f.owner
      setsid nohup flock -n \$f.lock sh -c 'echo \$\$ > \$0.pid; echo \"\$1\" > \$0.owner; exec sleep 86400' \$f '$2' > /dev/null 2>&1 < /dev/null &
      for i in 1 2 3 4 5 6 7 8 9 10; do [ -s \$f.owner ] && ! flock -n \$f.lock true && break; sleep 0.2; done
    fi
    if [ \"\$(cat \$f.owner 2> /dev/null)\" = '$2' ] && ! flock -n \$f.lock true; then echo remote-lock=ok; else echo \"remote-lock=busy \$(cat \$f.owner 2> /dev/null)\"; fi" 2> /dev/null
}
# 现在谁拿着整批锁：印出 owner（没人拿着印空的；拿着但没有 owner 印 ?）；SSH 或检查失败回传 1
# 两个回合之间压测程序（loadtest.js）都结束了，只看 pgrep 会以为没人在用；整批锁整批都拿着（#224 评审 P1）
remote_state() {
  local a out w; a=$(ip) || return 1
  out=$("${SSH[@]}" "ubuntu@$a" "f=\$HOME/.loadgen-batch; if flock -n \$f.lock true; then echo remote-state=free; else echo \"remote-state=held \$(cat \$f.owner 2> /dev/null)\"; fi" 2> /dev/null) || return 1
  case $out in
    remote-state=free) echo '' ;;
    remote-state=held*) w=${out#remote-state=held}; w=${w# }; echo "${w:-?}" ;;
    *) return 1 ;;
  esac
}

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
  [ "$(q State.Name)" = stopped ] || { echo "停机后查到的状态不是 stopped" >&2; return 1; }
  echo "压测机已停止（$(date -u +%H:%M:%S) UTC）" >&2
}

# 停机（已经拿着压测锁才叫）：$1 = 这把压测锁的 SHA（压测机上的整批锁是它的不算别人）；$2 = --force 时不查压测程序
# 回传 0 = 停了；1 = 没有动手（查过不该停、或查不清楚），机器照原样；3 = 发了停机但没确认停下来（结果不确定，#224 评审 P2）
halt() {
  local sha=$1 force=${2:-} st n w; st=$(q State.Name) || { echo "查不到压测机状态，没有关" >&2; return 1; }
  [ "$st" = stopped ] && { echo "压测机已经停了" >&2; return 0; }
  if [ "$st" = running ]; then
    if w=$(remote_state); then
      if [ -n "$w" ] && [ "$w" != "$sha" ]; then echo "压测机上的整批锁被别的批次拿着（$w），没有关（--force 也不关：先确认那一批结束）" >&2; return 1; fi
    elif [ "$force" != --force ]; then
      echo "查不清楚压测机上有没有压测（SSH 或检查失败），没有关（确定要关加 --force）" >&2; return 1
    else echo "查不到压测机上的整批锁（SSH 或检查失败），--force：照样关" >&2; fi
    if [ "$force" != --force ]; then
      n=$(busy) || { echo "查不清楚压测机上有没有压测程序（SSH 或检查失败），没有关（确定要关加 --force）" >&2; return 1; }
      [ "$n" -gt 0 ] && { echo "压测机上还有 $n 个压测程序在跑，没有关（确定要关加 --force）" >&2; return 1; }
    fi
  fi
  stop || return 3
}

held() { [ -s "$HELD" ] && cat "$HELD"; }

mkdir -p "$(dirname "$LOCK")" "$(dirname "$HELD")"; exec 9>> "$LOCK"
case ${1:-} in
  status)
    echo "$(q State.Name) $(q PublicIpAddress) $(q InstanceType)"
    if now=$(lock_now); then if [ -n "$now" ]; then echo "压测锁：$now $(lock_who "$now")"; else echo "压测锁：没有人拿着"; fi
    else echo "压测锁：查不到" >&2; fi ;;
  up)
    flock -n 9 || { echo "有一批压测正拿着锁（$LOCK），这里不开机" >&2; exit 1; }
    sha=$(held) new=0; if [ -z "$sha" ] || [ "$(lock_now)" != "$sha" ]; then sha=$(lock_take) || exit 1; echo "$sha" > "$HELD"; new=1; fi
    a=$(up) || { echo "没开起来；压测锁还拿着（$sha），确认机器状态后用 down 停机、放锁" >&2; exit 1; }
    if ! remote_take "$a" "$sha"; then # 开着的机器上有别的批次（或查不清楚）：不接管；这次才拿的压测锁放回去，机器照原样
      if [ "$new" = 1 ]; then lock_drop "$sha" && rm -f "$HELD"; fi
      echo "不接管压测机（$a）" >&2; exit 1
    fi
    echo "$a" ;;
  down)
    shift
    flock -n 9 || { echo "有一批压测正拿着锁（$LOCK），没有关" >&2; exit 1; }
    sha=$(held); mine=1
    if [ -z "$sha" ] || [ "$(lock_now)" != "$sha" ]; then sha=$(lock_take) || exit 1; mine=0; fi
    halt "$sha" "$@"; rc=$?
    if [ $rc = 0 ]; then
      lock_drop "$sha" || exit 1
      if [ "$(held)" = "$sha" ]; then rm -f "$HELD"; fi
    elif [ $rc = 3 ]; then # 发了停机、结果不确定：不管锁是不是这次才拿的都留着，记下来给下一次 down 用
      echo "$sha" > "$HELD"
      echo "【注意】停机没有确认；压测锁留着（$sha）：确认机器状态后再 down（会用这把锁），或手动停机后 unlock $sha" >&2; exit 1
    else
      if [ "$mine" = 0 ]; then lock_drop "$sha"; else echo "没有停；压测锁还拿着（$sha）" >&2; fi # 这次才拿的锁、没有动手：放回去（机器照原样）
      exit 1
    fi ;;
  unlock)
    sha=${2:-}; [[ $sha =~ ^[0-9a-f]{40}$ ]] || { echo "用法：$0 unlock <锁的 40 位 SHA>（status 看得到）" >&2; exit 2; }
    flock -n 9 || { echo "这台机器上有一批压测正拿着锁（$LOCK），不能 unlock" >&2; exit 1; }
    now=$(lock_now) || { echo "查不到远端的锁，没有动" >&2; exit 1; }
    [ "$now" = "$sha" ] || { echo "现在的锁不是 $sha（是「${now:-没有}」），没有动" >&2; exit 1; }
    st=$(q State.Name) || { echo "查不到压测机状态，没有动锁" >&2; exit 1; }
    [ "$st" = stopped ] || { echo "压测机是 $st，不是 stopped：先确认那一批真的结束、停机，再 unlock" >&2; exit 1; }
    lock_drop "$sha" || exit 1
    if [ "$(held)" = "$sha" ]; then rm -f "$HELD"; fi
    echo "压测锁 $sha 已放掉" >&2 ;;
  run)
    shift; [ $# -gt 0 ] || { echo "用法：$0 run 命令…" >&2; exit 2; }
    flock -n 9 || { echo "另一批压测正在用压测机（$LOCK），这批不跑" >&2; exit 1; }
    sha=$(lock_take) || exit 1
    give_back() { lock_drop "$sha" || echo "【注意】压测锁没放掉（$sha），确认后 unlock" >&2; exit 1; }
    # 已经开着（不是这批开的，例如维护者手动开了、直接在上面跑）：先确认上面没有压测程序才接管；
    # 有，或查不清楚，就不跑、也不挂会停机的清理（不能停掉别人的那批，#182 复审）。pending / stopping 这类中间状态也不接管
    st=$(q State.Name) || { echo "查不到压测机状态，这批不跑" >&2; give_back; }
    case $st in
      stopped) ;;
      running) n=$(busy) || { echo "压测机已经开着，查不清楚上面有没有压测程序，这批不接管、不跑" >&2; give_back; }
               [ "$n" -gt 0 ] && { echo "压测机已经开着，上面有 $n 个压测程序在跑（不是这批的），这批不接管、不跑" >&2; give_back; } ;;
      *) echo "压测机是 $st（不是这批开的），这批不接管、不跑" >&2; give_back ;;
    esac
    # 到这里才算这批负责开关：清理在第一次可能开机之前就挂上（开机、等 SSH 的时候被打断也会停）
    code=1 GEN_IP= keep=0
    cleanup() {
      trap - EXIT INT TERM
      # 压测机上的整批锁不先放：停机期间一直拿着，机器停了它就没了（#224 评审 P1）；halt 认得出是这批的
      if [ "$keep" = 1 ]; then # 压测机上有别的批次（没走这个入口）：不停它，只放回压测锁
        lock_drop "$sha" || echo "【注意】压测锁没放掉（$sha），确认后 unlock" >&2
      elif stop_out=$(halt "$sha" --force 2>&1); then
        echo "$stop_out" >&2
        lock_drop "$sha" || { echo "【注意】压测机停了，但压测锁没放掉（$sha）：unlock $sha" >&2; [ "$code" -eq 0 ] && code=1; }
      else
        echo "$stop_out" >&2; echo "【注意】压测机没有停下来，压测锁留着（$sha）：手动停机、确认后 unlock $sha" >&2; [ "$code" -eq 0 ] && code=1
      fi
      rm -rf -- "$GD"; exit "$code"
    }
    child=
    trap cleanup EXIT; trap 'code=130; [ -n "$child" ] && { pkill -TERM -P "$child" 2> /dev/null; kill "$child" 2> /dev/null; }; exit 130' INT TERM
    GEN_IP=$(up) || { echo "压测机没开起来，这批不跑" >&2; GEN_IP=; code=1; exit 1; }
    if ! remote_take "$GEN_IP" "$sha"; then
      [ "$st" = running ] && keep=1 # 接管的那台上有别人拿着整批锁：不是这批开的，不停
      GEN_IP=; echo "这批不跑" >&2; code=1; exit 1
    fi
    export GEN_IP LOADGEN_LOCK_SHA=$sha
    # 命令放到背景、用 wait 等：bash 要等前景命令结束才处理信号，wait 才能马上被 Ctrl-C / TERM 打断
    "$@" & child=$!
    wait "$child"; code=$?; child=
    echo "这批结束（退出码 $code），关压测机" >&2
    exit "$code" ;;
  *) sed -n '2,20p' "$0"; exit 2 ;;
esac
