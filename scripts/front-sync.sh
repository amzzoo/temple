#!/usr/bin/env bash
# #301 前端同步（维护者 2026-11-29 同意的做法：两边同一份档案，靠 git 同步）
#   pull   temple-front main 的 public/ → 私有仓库，开（或更新）分支 front-sync 的 PR；提交带 Front-Sync: <公开 SHA>
#   push   私有 main 的 shared/ → temple-front，开（或更新）分支 shared-sync 的 PR（公开侧审核合并）
#   merge  front-sync 的 PR：CI 成功、没有删档、只改白名单里的画面档（#318）才合并（合并后照常部署）；不然留给人看
# 只跑 git 和 GitHub API，不执行公开仓库的程序。需要 GH_TOKEN（两个仓库的 contents、pull requests 写入）
set -euo pipefail
FRONT=amzzoo/temple-front PRIV=amzzoo/temple
# token 不上命令行（#374）：同一台机器上别的帐户读得到每个进程的命令行（/proc/<pid>/cmdline）。
# curl：Authorization 标头从 --config 的档案描述符读（printf 是 shell 内建，不另开进程）；有的请求的 body 走标准输入，所以不用 -H @-
# git：网址不带 token，改用只从环境变量读的 credential helper（单引号里命令行上只有字面的 $GH_TOKEN）；第一个空的 helper 清掉机器上别的
export GH_TOKEN
api(){ curl -fsS -K <(printf 'header = "Authorization: Bearer %s"\n' "$GH_TOKEN") -H "Accept: application/vnd.github+json" "$@"; }
url(){ echo "https://github.com/$1.git"; }
g(){ git -c credential.helper= -c 'credential.helper=!f(){ test "$1" = get || return 0; echo username=x-access-token; echo "password=$GH_TOKEN"; }; f' "$@"; }
# 带 token 的网址只放在每个指令自己的参数里，不写进 .git/config（自托管是常驻的机器，#307 Codex）；origin 不用、不改
priv(){ g fetch -q "$(url $PRIV)" "+refs/heads/main:refs/remotes/origin/main" "$@"; }
openpr(){ # 仓库 分支 标题 内容：已经开着就只更新内容
  local n; n=$(api "https://api.github.com/repos/$1/pulls?state=open&head=${1%%/*}:$2" | jq -r '.[0].number // empty')
  if [ -n "$n" ]; then jq -n --arg b "$4" '{body:$b}' | api -X PATCH "https://api.github.com/repos/$1/pulls/$n" -d @- > /dev/null; echo "更新 $1#$n"
  else jq -n --arg t "$3" --arg b "$4" --arg h "$2" '{title:$t, body:$b, head:$h, base:"main"}' | api -X POST "https://api.github.com/repos/$1/pulls" -d @- | jq -r '"开了 \(.html_url)"'; fi
}
# 自动合并的白名单（#318，#144 e）：只有画面的档（scene3d 模块、模型、贴图、预生成的几何资料、其他画面小模块）不经人看就合并。
# 联网和入寺的入口（app / conn / watch / httpwatch / reload-mark / hold / edge）、翻译（会进 innerHTML）、index.html、manifest、图示、
# 讲经节目单和媒体（服务器在用）、vendor/（第三方程序），以及白名单以外的任何档，都留给人看。
# 用法：allow < 档名清单（一行一个）→ 印出不在白名单里的；不需要 GH_TOKEN、不碰 git
allowed(){
  [[ "$1" =~ ^public/(scene3d/[a-z0-9-]+\.js|court/(actions\.json|(sweep|incense)\.bin)|models/[a-z0-9-]+\.(bin|jpg|png|webp)|textures/[a-z0-9-]+\.webp|scene-data/([0-9a-f]{64}\.bin|manifest\.json)|(models|textures)/README\.md|[a-z0-9-]+\.js)$ ]] &&
    ! [[ "$1" =~ ^public/(app|conn|watch|httpwatch|reload-mark|hold|edge|i18n)\.js$ ]]
}
# 只有服务器用的档（scripts/shared-private.txt，照私有仓库那个提交读）→ 全域 only（清单）、ex（git pathspec 的 exclude），比较 shared/ 时当作不存在（pull、push 共用，#579）
privex(){
  local p; only=$(git show "$1:scripts/shared-private.txt" 2>/dev/null | sed -e 's/#.*//' -e 's/[[:space:]]*$//' -e '/^$/d' || true)
  ex=(); while IFS= read -r p; do if [ -n "$p" ]; then ex+=(":(exclude)$p"); fi; done <<<"$only"
}
if [ "${1:-}" = allow ]; then while IFS= read -r p; do [ -z "$p" ] || allowed "$p" || echo "$p"; done; exit 0; fi
git config user.name "front-sync" && git config user.email "front-sync@users.noreply.github.com"

case "${1:-}" in
pull)
  g fetch -q "$(url $FRONT)" main && F=$(git rev-parse FETCH_HEAD)
  priv
  last=$(git log origin/main -1 --grep='^Front-Sync: ' --format=%B | sed -n 's/^Front-Sync: //p' | tail -1)
  [ "$F" = "$last" ] && { echo "已经同步到 ${F:0:7}"; exit 0; }
  git diff --quiet origin/main "$F" -- public && { echo "public/ 一样（${F:0:7}），不用同步"; exit 0; }
  # 开着的同步 PR 已经是这个 SHA（等 CI、失败或要人看）就不重推，免得重复跑 CI（#309 Codex）。
  # 只看开着的 PR：分支推上去了、开 PR 失败的，下一次照样重推、重开 PR
  pend=$(api "https://api.github.com/repos/$PRIV/pulls?state=open&head=amzzoo:front-sync" | jq -r '.[0].head.sha // empty')
  if [ -n "$pend" ] && g fetch -q "$(url $PRIV)" "$pend" && git log -1 --format=%B FETCH_HEAD | grep -qx "Front-Sync: $F"; then echo "同步 PR 已经是 ${F:0:7}，不重推"; exit 0; fi
  git checkout -q -B front-sync origin/main
  git rm -rq public && git checkout -q "$F" -- public
  del=$(git diff --cached --no-renames --name-only --diff-filter=D origin/main | tr '\n' ' ') # 改名也算删掉原来的网址（#307 Codex）
  privex origin/main # 公开侧本来就没有只给服务器用的档：不排除的话每次都报「不一样」，把真的分歧盖掉（#579 Fable 7414595932 第 4 点）
  sh=$(git diff --quiet origin/main "$F" -- shared "${ex[@]}" && echo 一样 || echo "**不一样**（公开侧不该改 shared/，这次不同步它）")
  stat=$(git diff --cached --stat origin/main | tail -1)
  git commit -qm "前端同步：temple-front ${F:0:7}（#301）

Front-Sync: $F"
  g push -qf "$(url $PRIV)" front-sync
  openpr $PRIV front-sync "【前端同步】temple-front ${F:0:7}" "#301 自动同步：temple-front main \`$F\` 的 \`public/\`（上次 \`${last:-（第一次）}\`）。

- 改动：$stat
- 删掉的档案：${del:-没有}
- 公开侧的 \`shared/\` 和私有 main：$sh
- CI 成功、没有删档才自动合并（\`scripts/front-sync.sh merge\`）；有删档的留给人看。";;
push)
  priv && M=$(git rev-parse origin/main)
  g fetch -q "$(url $FRONT)" main && F=$(git rev-parse FETCH_HEAD)
  privex "$M" # 只有服务器用的档：当作不存在，不推、不比
  git diff --quiet "$F" "$M" -- shared "${ex[@]}" && { echo "shared/ 一样"; exit 0; }
  # 只更新公开仓库已经有的档案（维护者确认公开的那一份，#307 Codex）；私有这边多了或少了档案就整批停下，留给人审
  pub=$(git ls-tree -r --name-only "$F" -- shared) mine=$(git ls-tree -r --name-only "$M" -- shared | grep -vxF -f <(printf '%s\n' "$only") || true)
  hit=$(grep -xF -f <(printf '%s\n' "$only") <<<"$pub" || true)
  [ -z "$only" ] || [ -z "$hit" ] || { echo "公开仓库已经有不公开清单里的档，不推，要人审：$hit"; exit 1; }
  [ "$pub" = "$mine" ] || { echo "shared/ 的档案清单和公开仓库不一样，不自动推，要人审："; diff <(echo "$pub") <(echo "$mine") || true; exit 1; }
  W=$(mktemp -d); trap 'rm -rf "$W"' EXIT
  git clone -q --no-checkout "https://github.com/$FRONT.git" "$W" && git -C "$W" checkout -q -B shared-sync "$F" # 公开仓库，不用 token；分支从刚才核对的那个 SHA 建（#307 Codex）
  git -C "$W" rm -rq shared 2>/dev/null || true
  git archive "$M" shared | tar x -C "$W"
  while IFS= read -r p; do if [ -n "$p" ]; then rm -f -- "$W/$p"; fi; done <<<"$only"
  git -C "$W" add -A shared
  # 推之前照实际暂存的差异再核一次：只能是这份基线里已有的档案被修改，不能新增、删除
  bad=$(git -C "$W" diff --cached --no-renames --name-status "$F" | awk -F'\t' -v L="$pub" 'BEGIN{n=split(L,a,"\n"); for(i=1;i<=n;i++) ok[a[i]]=1} $1!="M" || !ok[$2]')
  [ -z "$bad" ] || { echo "要推的差异超出公开的档案，不推："; echo "$bad"; exit 1; }
  git -C "$W" -c user.name=front-sync -c user.email=front-sync@users.noreply.github.com commit -qm "shared/ 同步自私有仓库 ${M:0:7}（#301，只读复本）

Private-Sync: $M"
  # clone 之后、推之前，公开 main 都要还是核对过的 $F；变了就整批停下，下次重取清单（#307 Codex）
  [ "$(git -C "$W" rev-parse origin/main)" = "$F" ] || { echo "公开 main 在核对以后变了，这次不推"; exit 1; }
  [ "$(git ls-remote "https://github.com/$FRONT.git" refs/heads/main | cut -f1)" = "$F" ] || { echo "公开 main 在推之前变了，这次不推"; exit 1; }
  g -C "$W" push -qf "$(url $FRONT)" shared-sync
  openpr $FRONT shared-sync "【共享规则同步】私有仓库 ${M:0:7}" "私有仓库 main \`${M:0:7}\` 的 \`shared/\`（只读复本，公开侧不改）。改动：$(git diff --stat "$F" "$M" -- shared "${ex[@]}" | tail -1)";;
merge)
  pr=$(api "https://api.github.com/repos/$PRIV/pulls?state=open&head=amzzoo:front-sync" | jq '.[0] // empty')
  [ -n "$pr" ] || { echo "没有开着的同步 PR"; exit 0; }
  n=$(jq -r .number <<<"$pr") h=$(jq -r .head.sha <<<"$pr")
  # 改了什么在本机用 git 算（#307 Codex）：不分页、改名算删掉、拿不到就停（set -e），不靠 API 的档案列表和 PR 说明
  priv "+refs/pull/$n/head:refs/remotes/front-sync-pr"
  [ "$(git rev-parse refs/remotes/front-sync-pr)" = "$h" ] || { echo "#$n 的 head 刚变了，下次再看"; exit 0; }
  ch=$(git diff --no-renames --name-status origin/main...refs/remotes/front-sync-pr)
  del=$(awk -F'\t' '$1=="D"{print $2}' <<<"$ch"); out=$(awk -F'\t' '$2 !~ /^public\//{print $2}' <<<"$ch")
  [ -z "$del" ] || { echo "#$n 有删档（$(echo $del)），留给人看"; exit 0; }
  [ -z "$out" ] || { echo "#$n 动到 public/ 以外（$(echo $out)），留给人看"; exit 0; }
  out=$(awk -F'\t' '{print $2}' <<<"$ch" | while IFS= read -r p; do allowed "$p" || echo "$p"; done)
  [ -z "$out" ] || { echo "#$n 改到白名单以外的档（$(echo $out)），留给人看（#318）"; exit 0; }
  ci=$(api "https://api.github.com/repos/$PRIV/actions/runs?head_sha=$h&event=pull_request" | jq -r '[.workflow_runs[] | select(.name=="Test and deploy")] | sort_by(.created_at) | last | "\(.status) \(.conclusion)"')
  [ "$ci" = "completed success" ] || { echo "#$n CI：$ci，还不合并"; exit 0; }
  jq -n --arg s "$h" '{merge_method:"merge", sha:$s}' | api -X PUT "https://api.github.com/repos/$PRIV/pulls/$n/merge" -d @- | jq -r '"合并 #'"$n"'：\(.message)"';;
*) echo "用法：$0 pull|push|merge"; exit 2;;
esac
