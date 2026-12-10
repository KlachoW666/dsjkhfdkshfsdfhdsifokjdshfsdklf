#!/usr/bin/env bash
# Установка проекта на Debian 13 и привязка домена.
# Запуск из папки проекта: sudo bash install.sh
# Необязательно: DOMAIN=bet-fury.eu CERTBOT_EMAIL=csgo2123@mail.ru sudo -E bash install.sh
set -euo pipefail

DOMAIN=${DOMAIN:-bet-fury.eu}
CERTBOT_EMAIL=${CERTBOT_EMAIL:-csgo2123@mail.ru}
APP_DIR=/opt/betfury
DATA_DIR=/var/lib/betfury/data
ENV_DIR=/etc/betfury
ENV_FILE=$ENV_DIR/betfury.env
SERVICE_USER=betfury
PORT=4173
SOURCE_DIR=$(CDPATH= cd -- $(dirname -- $0) && pwd)

if [ $(id -u) -ne 0 ]; then
  printf 'Запустите скрипт от root: sudo bash install.sh\n' >&2
  exit 1
fi

if [ ! -f $SOURCE_DIR/package.json ]; then
  printf 'Не найден package.json рядом с install.sh. Положите скрипт в корень проекта.\n' >&2
  exit 1
fi

export DEBIAN_FRONTEND=noninteractive
apt-get update
apt-get install -y ca-certificates curl gnupg rsync nginx certbot python3-certbot-nginx

node_ok() {
  command -v node >/dev/null 2>&1 || return 1
  ver=$(node -v | sed 's/^v//')
  major=$(printf %s $ver | cut -d. -f1)
  minor=$(printf %s $ver | cut -d. -f2)
  [ $major -gt 22 ] || { [ $major -eq 22 ] && [ $minor -ge 13 ]; }
}

if ! node_ok; then
  curl -fsSL https://deb.nodesource.com/setup_22.x | bash -
  apt-get install -y nodejs
fi

printf 'Node: %s, npm: %s\n' $(node -v) $(npm -v)

if ! id -u $SERVICE_USER >/dev/null 2>&1; then
  useradd --system --home /var/lib/betfury --shell /usr/sbin/nologin $SERVICE_USER
fi

mkdir -p $APP_DIR $DATA_DIR $ENV_DIR

if [ $SOURCE_DIR != $APP_DIR ]; then
  rsync -a --delete --exclude node_modules --exclude .next --exclude data --exclude .git --exclude .env $SOURCE_DIR/ $APP_DIR/
fi

chown -R $SERVICE_USER:$SERVICE_USER $APP_DIR /var/lib/betfury

touch $ENV_FILE
sed -i '/^NODE_ENV=/d; /^DATA_DIR=/d; /^PUBLIC_ORIGINS=/d' $ENV_FILE
cat >> $ENV_FILE <<EOF
NODE_ENV=production
DATA_DIR=$DATA_DIR
PUBLIC_ORIGINS=https://$DOMAIN,https://www.$DOMAIN
EOF
grep -q '^GOLDSLOT_API_KEY=' $ENV_FILE || printf 'GOLDSLOT_API_URL=https://agent.goldslotpalase.com\nGOLDSLOT_API_KEY=\n' >> $ENV_FILE
chmod 600 $ENV_FILE

runuser -u $SERVICE_USER -- env HOME=/var/lib/betfury sh -c 'cd /opt/betfury && npm ci && npm run build'

cat > /etc/systemd/system/betfury.service <<EOF
[Unit]
Description=BetFury local project
After=network.target

[Service]
Type=simple
User=$SERVICE_USER
Group=$SERVICE_USER
WorkingDirectory=$APP_DIR
EnvironmentFile=$ENV_FILE
ExecStart=$APP_DIR/node_modules/.bin/next start --hostname 127.0.0.1 --port $PORT
Restart=always
RestartSec=5
NoNewPrivileges=true
PrivateTmp=true
ProtectSystem=full
ReadWritePaths=/var/lib/betfury $APP_DIR/.next

[Install]
WantedBy=multi-user.target
EOF

NGINX_SITE=/etc/nginx/sites-available/$DOMAIN
if ! grep -q 'listen 443' $NGINX_SITE 2>/dev/null; then
  cat > $NGINX_SITE <<EOF
server {
    listen 80;
    listen [::]:80;
    server_name $DOMAIN www.$DOMAIN;
    client_max_body_size 2m;

    location / {
        proxy_pass http://127.0.0.1:$PORT;
        proxy_http_version 1.1;
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$remote_addr;
        proxy_set_header X-Forwarded-Proto \$scheme;
        proxy_set_header Upgrade \$http_upgrade;
        proxy_set_header Connection '';
    }
}
EOF
fi
ln -sf $NGINX_SITE /etc/nginx/sites-enabled/$DOMAIN
rm -f /etc/nginx/sites-enabled/default
nginx -t

systemctl daemon-reload
systemctl enable betfury
systemctl restart betfury
systemctl enable --now nginx
systemctl reload nginx

if command -v ufw >/dev/null 2>&1 && ufw status | grep -q '^Status: active'; then
  ufw allow 'Nginx Full' || true
fi

# HTTPS: выпускаем сертификат только если домен уже резолвится.
if getent hosts $DOMAIN >/dev/null 2>&1; then
  cert_args=(-d $DOMAIN)
  if getent hosts www.$DOMAIN >/dev/null 2>&1; then
    cert_args+=(-d www.$DOMAIN)
  fi
  if [ -n ${CERTBOT_EMAIL:-} ]; then
    certbot --nginx ${cert_args[*]} --non-interactive --agree-tos --redirect -m $CERTBOT_EMAIL || printf 'Certbot не выпустил сертификат. Проверьте DNS A-записи для %s и www.%s, затем повторите запуск.\n' $DOMAIN $DOMAIN >&2
  else
    certbot --nginx ${cert_args[*]} --non-interactive --agree-tos --redirect --register-unsafely-without-email || printf 'Certbot не выпустил сертификат. Проверьте DNS A-записи для %s и www.%s, затем повторите запуск.\n' $DOMAIN $DOMAIN >&2
  fi
else
  printf 'Домен %s пока не резолвится: HTTPS пропущен. Направьте A-записи %s и www.%s на IP сервера и запустите скрипт ещё раз.\n' $DOMAIN $DOMAIN $DOMAIN >&2
fi

ok=0
for i in 1 2 3 4 5 6 7 8 9 10; do
  if curl -fsS http://127.0.0.1:$PORT/api/me >/dev/null 2>&1; then
    ok=1
    break
  fi
  sleep 2
done

if [ $ok -ne 1 ]; then
  printf 'Служба не ответила на 127.0.0.1:%s. Логи: journalctl -u betfury -n 100\n' $PORT >&2
  exit 1
fi

printf '\nГотово. Сайт: https://%s\n' $DOMAIN
printf 'Первый администратор создаётся один раз на пустой базе: https://%s/admin\n' $DOMAIN
printf 'Служба: systemctl status betfury | Логи: journalctl -u betfury -f\n'
printf 'Настройки и ключ Goldslot: %s (после правки: systemctl restart betfury)\n' $ENV_FILE
