#!/usr/bin/env bash
# 静山寺 · EC2 安装脚本（Ubuntu 22.04 / 24.04）。可以安全地重复执行。
#
# 第一次（在项目文件夹里执行）：
#   sudo bash deploy/setup-ec2.sh --domain jingshan.example.com --email you@example.com \
#        --deploy-key "ssh-ed25519 AAAA... github-deploy"
# 以后更新安装（不带参数，会读取上次保存的设定）：
#   sudo bash deploy/setup-ec2.sh
# 其他选项：
#   --cloudflare     域名开了 Cloudflare 代理（橙色云朵）时加上，才能看到访客的真实 IP
#   --no-domain      暂时没有域名，只用 http://IP 访问（不安全，只适合测试）
set -euo pipefail

[ "$(id -u)" = 0 ] || { echo "请用 sudo 执行：sudo bash $0 $*"; exit 1; }
SRC="$(cd "$(dirname "$0")/.." && pwd)"
CONF=/etc/jingshan.env

# ---------- 1. 读取并检查设定（先检查完，再动系统） ----------
DOMAIN="" EMAIL="" CLOUDFLARE="" NODOMAIN="" DEPLOY_KEY=""
[ -f "$CONF" ] && . "$CONF"
while [ $# -gt 0 ]; do
  case "$1" in
    --domain) DOMAIN="$2"; shift 2 ;;
    --email) EMAIL="$2"; shift 2 ;;
    --deploy-key) DEPLOY_KEY="$2"; shift 2 ;;
    --cloudflare) CLOUDFLARE=1; shift ;;
    --no-domain) NODOMAIN=1; DOMAIN=""; shift ;;
    *) echo "不认识的参数：$1"; exit 1 ;;
  esac
done
if [ -z "$DOMAIN" ] && [ -z "$NODOMAIN" ]; then echo "请提供 --domain 你的域名（或 --no-domain 先用 IP 测试）"; exit 1; fi
if [ -n "$DOMAIN" ] && [ -z "$EMAIL" ]; then echo "有域名时请同时提供 --email（用来接收证书到期提醒）"; exit 1; fi
if [ -n "$DEPLOY_KEY" ] && ! printf '%s' "$DEPLOY_KEY" | grep -Eq '^ssh-(ed25519|rsa) [A-Za-z0-9+/=]+( .*)?$'; then echo "--deploy-key 看起来不是 SSH 公钥"; exit 1; fi
ORIGINS=""; [ -n "$DOMAIN" ] && ORIGINS="https://$DOMAIN"
umask 077
cat > "$CONF" <<EOF
DOMAIN="$DOMAIN"
EMAIL="$EMAIL"
CLOUDFLARE="$CLOUDFLARE"
NODOMAIN="$NODOMAIN"
DEPLOY_KEY="$DEPLOY_KEY"
ALLOWED_ORIGINS="$ORIGINS"
PORT=3000
HOST=127.0.0.1
DATA_DIR=/var/lib/jingshan
MAX_PER_IP=10
EOF
chmod 644 "$CONF"; umask 022

# ---------- 2. 软件：nginx、certbot、Node.js 22（用 NodeSource 的签名软件源） ----------
echo "==> 安装软件"
export DEBIAN_FRONTEND=noninteractive
apt-get update -y
apt-get install -y nginx certbot rsync curl ca-certificates gnupg
if ! command -v node >/dev/null || [ "$(node -p 'process.versions.node.split(".")[0]')" -lt 20 ]; then
  install -d -m 0755 /etc/apt/keyrings
  curl -fsSL https://deb.nodesource.com/gpgkey/nodesource-repo.gpg.key | gpg --dearmor --yes -o /etc/apt/keyrings/nodesource.gpg
  echo "deb [signed-by=/etc/apt/keyrings/nodesource.gpg] https://deb.nodesource.com/node_22.x nodistro main" > /etc/apt/sources.list.d/nodesource.list
  apt-get update -y && apt-get install -y nodejs
fi
node -v

# ---------- 3. 用户：jingshan 运行服务（不能登录），deploy 只能部署 ----------
echo "==> 设置用户"
id jingshan >/dev/null 2>&1 || useradd --system --no-create-home --shell /usr/sbin/nologin jingshan
id deploy >/dev/null 2>&1 || useradd --create-home --shell /bin/bash deploy
passwd -l deploy >/dev/null
install -d -o deploy -g deploy -m 755 /opt/jingshan /opt/jingshan/releases
install -o root -g root -m 755 "$SRC/deploy/jingshan-deploy.sh" /usr/local/bin/jingshan-deploy
cat > /etc/sudoers.d/jingshan-deploy <<'EOF'
deploy ALL=(root) NOPASSWD: /usr/bin/systemctl restart jingshan
EOF
chmod 440 /etc/sudoers.d/jingshan-deploy
visudo -cf /etc/sudoers.d/jingshan-deploy >/dev/null
if [ -n "$DEPLOY_KEY" ]; then
  install -d -o deploy -g deploy -m 700 /home/deploy/.ssh
  # 这把钥匙登录后只能执行部署命令：不能开终端、不能转发端口
  echo "command=\"/usr/local/bin/jingshan-deploy\",no-pty,no-port-forwarding,no-agent-forwarding,no-X11-forwarding $DEPLOY_KEY" > /home/deploy/.ssh/authorized_keys
  chown deploy:deploy /home/deploy/.ssh/authorized_keys; chmod 600 /home/deploy/.ssh/authorized_keys
fi

# ---------- 4. SSH：只允许密钥登录 ----------
cat > /etc/ssh/sshd_config.d/50-jingshan.conf <<'EOF'
PasswordAuthentication no
KbdInteractiveAuthentication no
PermitRootLogin no
EOF
sshd -t && { systemctl reload ssh 2>/dev/null || systemctl reload sshd 2>/dev/null || true; }

# ---------- 5. systemd 服务（加固：专用用户、代码只读、限内存） ----------
echo "==> 设置服务"
# 主 unit 由安装脚本管理；维护者的本地参数放在 jingshan.service.d/ 下。
# 首次接管或发现本地改动时，不静默覆盖不同的主 unit。
(
  set -euo pipefail
  unit=/etc/systemd/system/jingshan.service
  stamp=/etc/systemd/system/.jingshan.service.sha256
  unit_tmp=$(mktemp -d /etc/systemd/system/.jingshan-unit.XXXXXX)
  trap 'rm -rf -- "$unit_tmp"' EXIT
  trap 'exit 129' HUP
  trap 'exit 130' INT
  trap 'exit 143' TERM
  cat > "$unit_tmp/jingshan.service" <<EOF_UNIT
[Unit]
Description=Jingshan Temple realtime server
After=network.target

[Service]
User=jingshan
Group=jingshan
EnvironmentFile=$CONF
WorkingDirectory=/opt/jingshan/current
ExecStart=$(command -v node) server/main.js
Restart=always
RestartSec=3
StateDirectory=jingshan
StateDirectoryMode=0700
NoNewPrivileges=true
ProtectSystem=strict
ProtectHome=true
PrivateTmp=true
PrivateDevices=true
ProtectKernelTunables=true
ProtectControlGroups=true
RestrictSUIDSGID=true
MemoryMax=600M
LimitNOFILE=4096
TimeoutStopSec=10

[Install]
WantedBy=multi-user.target
EOF_UNIT
  if [ -L "$unit" ] || { [ -e "$unit" ] && [ ! -f "$unit" ]; }; then
    echo "systemd 主配置不是普通文件，拒绝替换：$unit" >&2
    exit 1
  fi
  if [ -f "$unit" ]; then cp -p -- "$unit" "$unit_tmp/previous"; fi
  if [ -f "$unit" ] && ! cmp -s "$unit" "$unit_tmp/jingshan.service"; then
    old_hash=$(sha256sum "$unit" | cut -d' ' -f1)
    managed_hash=""
    if [ -f "$stamp" ] && [ ! -L "$stamp" ]; then
      managed_hash=$(cat "$stamp")
    fi
    if [ "$old_hash" != "$managed_hash" ] && [ "${JINGSHAN_REPLACE_UNIT:-0}" != 1 ]; then
      echo 'systemd 主配置存在本地修改或尚未登记；保留原文件，停止安装。' >&2
      echo '请先比较现有 unit 与安装脚本，迁移本地参数到 jingshan.service.d/。确认后可用 sudo JINGSHAN_REPLACE_UNIT=1 bash deploy/setup-ec2.sh 重新执行。' >&2
      exit 1
    fi
  fi
  chmod 644 "$unit_tmp/jingshan.service"
  systemd-analyze verify "$unit_tmp/jingshan.service"
  sha256sum "$unit_tmp/jingshan.service" | cut -d' ' -f1 > "$unit_tmp/stamp"
  chmod 644 "$unit_tmp/stamp"
  mv -fT -- "$unit_tmp/jingshan.service" "$unit"
  if ! systemctl daemon-reload; then
    if [ -f "$unit_tmp/previous" ]; then
      mv -fT -- "$unit_tmp/previous" "$unit"
    else
      rm -f -- "$unit"
    fi
    systemctl daemon-reload || true
    echo 'systemd daemon-reload 失败；已尝试恢复原配置，请检查后再重试。' >&2
    exit 1
  fi
  mv -fT -- "$unit_tmp/stamp" "$stamp"
)
systemctl enable jingshan >/dev/null

# ---------- 6. 安装当前代码（和 GitHub 自动部署走同一条路） ----------
echo "==> 安装程序"
tar -C "$SRC" --exclude=.git --exclude=node_modules --exclude=data -cz . | sudo -u deploy -H /usr/local/bin/jingshan-deploy

# ---------- 7. Nginx：网页 + WebSocket、限流、安全头、HTTPS ----------
echo "==> 设置 Nginx"
mkdir -p /var/www/certbot
cat > /etc/nginx/conf.d/jingshan-http.conf <<'EOF'
map $http_upgrade $connection_upgrade { default upgrade; '' close; }
limit_conn_zone $binary_remote_addr zone=js_conn:10m;
limit_req_zone  $binary_remote_addr zone=js_req:10m rate=10r/s;
EOF
if [ -n "$CLOUDFLARE" ]; then
  { echo "# Cloudflare 代理：用 CF-Connecting-IP 当作访客真实 IP（安装时下载的最新 IP 段）"
    for ip in $(curl -fsS https://www.cloudflare.com/ips-v4) $(curl -fsS https://www.cloudflare.com/ips-v6); do echo "set_real_ip_from $ip;"; done
    echo "real_ip_header CF-Connecting-IP;"; } > /etc/nginx/conf.d/jingshan-cloudflare.conf
else rm -f /etc/nginx/conf.d/jingshan-cloudflare.conf; fi

LOCATIONS='
    location = /ws {
        limit_conn js_conn 20;
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection $connection_upgrade;
        proxy_set_header Host $host;
        proxy_set_header Origin $http_origin;
        proxy_set_header X-Forwarded-For $remote_addr;
        proxy_read_timeout 3600s;
        proxy_send_timeout 3600s;
    }
    location = /health { return 404; }
    location / {
        limit_req zone=js_req burst=40 nodelay;
        proxy_pass http://127.0.0.1:3000;
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-For $remote_addr;
    }
    gzip on;
    gzip_types text/css text/javascript application/javascript application/json image/svg+xml application/manifest+json;'

write_site() { # $1 = 是否已有证书
  if [ -z "$DOMAIN" ]; then
    printf 'server {\n    listen 80 default_server;\n    listen [::]:80 default_server;\n    server_name _;%s\n}\n' "$LOCATIONS" > /etc/nginx/sites-available/jingshan
  elif [ "$1" = yes ]; then
    cat > /etc/nginx/sites-available/jingshan <<EOF
server {
    listen 80;
    listen [::]:80;
    server_name $DOMAIN;
    location /.well-known/acme-challenge/ { root /var/www/certbot; }
    location / { return 301 https://\$host\$request_uri; }
}
server {
    listen 443 ssl http2;
    listen [::]:443 ssl http2;
    server_name $DOMAIN;
    ssl_certificate /etc/letsencrypt/live/$DOMAIN/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/$DOMAIN/privkey.pem;
    add_header Strict-Transport-Security "max-age=31536000" always;
$LOCATIONS
}
EOF
  else
    cat > /etc/nginx/sites-available/jingshan <<EOF
server {
    listen 80;
    listen [::]:80;
    server_name $DOMAIN;
    location /.well-known/acme-challenge/ { root /var/www/certbot; }
    location / { return 503; }
}
EOF
  fi
  ln -sf /etc/nginx/sites-available/jingshan /etc/nginx/sites-enabled/jingshan
  rm -f /etc/nginx/sites-enabled/default
  nginx -t && systemctl reload nginx
}

if [ -n "$DOMAIN" ]; then
  if [ ! -f "/etc/letsencrypt/live/$DOMAIN/fullchain.pem" ]; then
    write_site no
    echo "==> 申请免费 HTTPS 证书（Let's Encrypt）"
    certbot certonly --webroot -w /var/www/certbot -d "$DOMAIN" --email "$EMAIL" --agree-tos --non-interactive --deploy-hook "systemctl reload nginx"
  fi
  write_site yes
else
  write_site no
fi

# ---------- 8. 完成 ----------
IP=$(curl -fsS --max-time 3 https://checkip.amazonaws.com || echo "你的公网IP")
echo ""
echo "✅ 静山寺已开门：$([ -n "$DOMAIN" ] && echo "https://$DOMAIN" || echo "http://$IP")"
echo "   日志：sudo journalctl -u jingshan -f      状态：curl -s http://127.0.0.1:3000/health"
if [ -n "$DEPLOY_KEY" ]; then
  echo ""
  echo "GitHub 自动部署需要的 EC2_KNOWN_HOSTS（整行复制）："
  echo "$IP $(cut -d' ' -f1,2 /etc/ssh/ssh_host_ed25519_key.pub)"
fi
