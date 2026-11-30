#!/usr/bin/env bash
# #301：在工作机装 temple-front-watch。用法：sudo bash scripts/front-watch-install.sh
# 以独立的系统帐户 frontwatch 执行（不是 CI 的 ghrunner：PR 的测试读不到这个 token，#309 Codex）
# 会要你输入只有 temple「Actions: Read and write」的 token（不显示、不进历史），存在只有 frontwatch 读得到的档案
set -euo pipefail
cd "$(dirname "$0")"
id frontwatch >/dev/null 2>&1 || useradd --system --no-create-home --shell /usr/sbin/nologin frontwatch
read -rs -p "Actions token: " TOK; echo
[ -n "$TOK" ] || { echo "没有输入 token"; exit 1; }
install -d -o root -g frontwatch -m 750 /etc/temple-front-watch
install -o frontwatch -g frontwatch -m 600 /dev/null /etc/temple-front-watch/token
printf '%s' "$TOK" > /etc/temple-front-watch/token; unset TOK
install -d -o frontwatch -g frontwatch -m 700 /var/lib/temple-front-watch
install -o root -g root -m 755 front-watch.sh /usr/local/bin/temple-front-watch
cat > /etc/systemd/system/temple-front-watch.service <<'UNIT'
[Unit]
Description=temple-front main watcher (#301)
After=network-online.target
Wants=network-online.target

[Service]
User=frontwatch
ExecStart=/usr/local/bin/temple-front-watch
Restart=always
RestartSec=30
NoNewPrivileges=yes
ProtectSystem=strict
ProtectHome=yes
ReadWritePaths=/var/lib/temple-front-watch
PrivateTmp=yes

[Install]
WantedBy=multi-user.target
UNIT
systemctl daemon-reload
systemctl enable --now temple-front-watch
sleep 3; systemctl --no-pager status temple-front-watch | head -5; journalctl -u temple-front-watch -n 3 --no-pager
echo "== ghrunner 读不读得到 token（应该显示 Permission denied）："
sudo -u ghrunner cat /etc/temple-front-watch/token 2>&1 | head -1 || true
echo "完成"
