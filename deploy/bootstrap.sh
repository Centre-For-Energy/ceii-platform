#!/usr/bin/env bash
#
# One-time server setup on Namecheap shared hosting, entirely over SSH.
#
#   npm run bootstrap
#
# Creates (idempotently — safe to re-run):
#   • the cPanel Node.js application (CloudLinux `cloudlinux-selector`),
#     root ~/$APP_ROOT, startup file app.cjs, bound to $DOMAIN
#   • ~/$APP_ROOT/{releases,var/cache,tmp}
#   • ~/$APP_ROOT/.env with a freshly generated REFRESH_TOKEN (never overwritten)
#   • a cron job that refreshes live data every 15 minutes
# Then prints the REFRESH_TOKEN so deploy/deploy.env can be completed.
set -euo pipefail
cd "$(dirname "$0")/.."
[[ -f deploy/deploy.env ]] && set -a && source deploy/deploy.env && set +a
: "${DEPLOY_HOST:?Set DEPLOY_HOST in deploy/deploy.env}"
: "${DEPLOY_USER:?Set DEPLOY_USER in deploy/deploy.env}"
DEPLOY_PORT="${DEPLOY_PORT:-21098}"
APP_ROOT="${APP_ROOT:-ceii-app}"
DOMAIN="${DOMAIN:-centreforenergy.org}"
KEY_OPT=(); [[ -n "${DEPLOY_SSH_KEY:-}" ]] && KEY_OPT=(-i "$DEPLOY_SSH_KEY")

ssh -p "$DEPLOY_PORT" "${KEY_OPT[@]}" -o ConnectTimeout=20 "$DEPLOY_USER@$DEPLOY_HOST" \
  APP_ROOT="$APP_ROOT" DOMAIN="$DOMAIN" bash -s <<'REMOTE'
set -euo pipefail
cd ~
mkdir -p "$APP_ROOT/releases" "$APP_ROOT/var/cache" "$APP_ROOT/tmp"

if command -v cloudlinux-selector >/dev/null 2>&1; then
  if cloudlinux-selector get --json --interpreter nodejs 2>/dev/null | grep -q "\"app_root\": \"$APP_ROOT\""; then
    echo "• Node.js app already registered at ~/$APP_ROOT"
  else
    VERSION="$(cloudlinux-selector get --json --interpreter nodejs 2>/dev/null | python3 -c '
import json,sys
d=json.load(sys.stdin); vs=d.get("available_versions",{})
ok=[v for v,i in vs.items() if (i.get("enabled",True) if isinstance(i,dict) else True) and int(v.split(".")[0])>=20]
print(sorted(ok,key=lambda v:[int(x) for x in v.split(".")])[-1] if ok else "")' || true)"
    [[ -n "$VERSION" ]] || { echo "✗ No Node.js 20+ available on this server. Ask Namecheap support to enable it."; exit 1; }
    echo "• Creating Node.js $VERSION app for $DOMAIN at ~/$APP_ROOT"
    cloudlinux-selector create --json --interpreter nodejs --version "$VERSION" \
      --app-root "$APP_ROOT" --domain "$DOMAIN" --app-uri / --app-mode production --startup-file app.cjs
  fi
else
  echo "! cloudlinux-selector not found: create the app in cPanel → Setup Node.js App (root $APP_ROOT, startup app.cjs)."
fi

if [[ ! -f "$APP_ROOT/.env" ]]; then
  TOKEN="$(head -c 32 /dev/urandom | od -An -tx1 | tr -d ' \n')"
  cat > "$APP_ROOT/.env" <<ENV
PUBLIC_SITE_URL=https://$DOMAIN
REFRESH_TOKEN=$TOKEN
# Optional integrations — fill in when available:
EIA_API_KEY=
RAPIDAPI_KEY=
RAPIDAPI_NEWS_HOST=real-time-news-data.p.rapidapi.com
RAPIDAPI_FUEL_HOST=
SMTP_HOST=
SMTP_PORT=465
SMTP_USER=
SMTP_PASS=
CONTACT_TO=info@centreforenergy.org
ENV
  chmod 600 "$APP_ROOT/.env"
  echo "• Wrote ~/$APP_ROOT/.env"
fi
TOKEN="$(grep '^REFRESH_TOKEN=' "$APP_ROOT/.env" | cut -d= -f2-)"

CRON="*/15 * * * * curl -fsS -m 120 -X POST -H 'Authorization: Bearer $TOKEN' https://$DOMAIN/api/refresh >/dev/null 2>&1"
# Edit crontab through a file: piping `crontab -l` into `crontab -` can wipe it on CloudLinux/CageFS.
CRONFILE="$(mktemp)"
crontab -l 2>/dev/null > "$CRONFILE" || true
if ! grep -q "$DOMAIN/api/refresh" "$CRONFILE"; then
  echo "$CRON" >> "$CRONFILE"
  echo "• Added 15-minute data refresh cron job"
fi
BRIEF="0 6 * * 1 curl -fsS -m 900 -X POST -H 'Authorization: Bearer $TOKEN' https://$DOMAIN/api/newsletter/send >/dev/null 2>&1"
if ! grep -q "$DOMAIN/api/newsletter/send" "$CRONFILE"; then
  echo "$BRIEF" >> "$CRONFILE"
  echo "• Added weekly Energy Brief cron job"
fi
ALERTS="15 7 * * * curl -fsS -m 600 -X POST -H 'Authorization: Bearer $TOKEN' https://$DOMAIN/api/watchlist/send >/dev/null 2>&1"
if ! grep -q "$DOMAIN/api/watchlist/send" "$CRONFILE"; then
  echo "$ALERTS" >> "$CRONFILE"
  echo "• Added daily watchlist alert cron job"
fi
WATCH="* * * * * \$HOME/nodevenv/$APP_ROOT/24/bin/node \$HOME/$APP_ROOT/watchdog.cjs >/dev/null 2>&1"
if ! grep -q "watchdog.cjs" "$CRONFILE"; then
  echo "$WATCH" >> "$CRONFILE"
  echo "• Added website watchdog (checks every 15 seconds)"
fi
crontab "$CRONFILE" && rm -f "$CRONFILE"
echo "REFRESH_TOKEN=$TOKEN"
REMOTE

echo
echo "Bootstrap complete. Copy the REFRESH_TOKEN above into deploy/deploy.env, then run: npm run deploy"
