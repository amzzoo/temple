#!/bin/bash
# 照分支上的 deploy/setup-ec2.sh 生出测试用 Nginx 的设定（同一段 LOCATIONS、同样的 limit 区域），只改：听 18082、转到压测服务器 3911、
# 暂存档放在自己的文件夹。变体：new（新的，照来源 IP）、old（原来的 limit_conn 20、没有速率）、test（照 X-Test-IP 当来源，模拟很多 IP）
set -eu
S=$1 OUT=$2
mkdir -p $OUT
HTTP=$(sed -n "/^cat > \/etc\/nginx\/conf.d\/jingshan-http.conf <<'EOF'$/,/^EOF$/p" $S | sed '1d;$d')
WS_PER_IP=200 WS_REQ_BURST=40
eval "$(sed -n '/^LOCATIONS=.$/,/manifest+json;.$/p' $S)"
WSZONE=$(grep -m1 'zone=js_ws_req' $S | sed 's/\\\$/$/g; s/\${WS_REQ_RATE}/10/')
for V in new old test; do
  L=${LOCATIONS//127.0.0.1:3000/172.26.13.151:3911}; H=$HTTP; Z=$WSZONE
  case $V in
    old) L=$(printf '%s' "$L" | sed 's/limit_conn js_conn 200;/limit_conn js_conn 20;/; /js_ws_req/d; /limit_conn_status 503;/d'); Z='' ;;
    test) H=${H//\$binary_remote_addr/\$http_x_test_ip}; Z=${Z//\$binary_remote_addr/\$http_x_test_ip}; L=${L//X-Forwarded-For \$remote_addr/X-Forwarded-For \$http_x_test_ip} ;;
  esac
  cat > $OUT/$V.conf <<NG
worker_processes 1; worker_rlimit_nofile 65536; pid ngx.pid; error_log error.log warn;
events { worker_connections 8192; }
http {
  access_log off; client_body_temp_path tmp-body; proxy_temp_path tmp-proxy; fastcgi_temp_path tmp-fcgi; uwsgi_temp_path tmp-uwsgi; scgi_temp_path tmp-scgi;
$H
$Z
  server {
    listen 18082 backlog=16384;
$L
  }
}
NG
done
