#!/usr/bin/env bash
# #301：在工作机装 temple-front-watch（以 ghrunner 执行 scripts/front-watch.sh）。用法：sudo bash scripts/front-watch-install.sh
# 会要你输入只有 temple「Actions: Read and write」的 token（不显示、不进历史），存在只有 ghrunner 读得到的档案
set -euo pipefail
cd "$(dirname "$0")"
read -rs -p "Actions token: " TOK; echo
[ -n "$TOK" ] || { echo "没有输入 token"; exit 1; }
install -o ghrunner -g ghrunner -m 600 /dev/null /opt/ghrunner/.front-watch-token
printf '%s' "$TOK" > /opt/ghrunner/.front-watch-token; unset TOK
install -o root -g root -m 755 front-watch.sh /usr/local/bin/temple-front-watch
cat > /etc/systemd/system/temple-front-watch.service <<'UNIT'
[Unit]
Description=temple-front main watcher (#301)
After=network-online.target
Wants=network-online.target

[Service]
User=ghrunner
ExecStart=/usr/local/bin/temple-front-watch
Restart=always
RestartSec=30
NoNewPrivileges=yes

[Install]
WantedBy=multi-user.target
UNIT
systemctl daemon-reload
systemctl enable --now temple-front-watch
sleep 3; systemctl --no-pager status temple-front-watch | head -5; journalctl -u temple-front-watch -n 3 --no-pager
echo "完成"
