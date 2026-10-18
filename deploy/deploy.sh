#!/usr/bin/env bash
#
# One-command deploy to Namecheap shared hosting (cPanel + Passenger).
#
#   npm run deploy            build, test, upload, switch, verify
#   npm run deploy -- --skip-tests
#
# What it does
#   1. Builds a self-contained release (all dependencies bundled — the server
#      never runs npm install) stamped with a release id.
#   2. Uploads it over SSH to  ~/$APP_ROOT/releases/<id>/  alongside app.cjs.
#   3. Atomically repoints  ~/$APP_ROOT/current  and restarts Passenger.
#   4. Polls $SITE_URL/api/health until it reports the new release id.
#      If it does not within 90 s, it switches back to the previous release.
#   5. Warms the data cache and prunes old releases.
#
# Configuration: deploy/deploy.env (see deploy.env.example) or environment.
set -euo pipefail
cd "$(dirname "$0")/.."

[[ -f deploy/deploy.env ]] && set -a && source deploy/deploy.env && set +a
: "${DEPLOY_HOST:?Set DEPLOY_HOST in deploy/deploy.env}"
: "${DEPLOY_USER:?Set DEPLOY_USER in deploy/deploy.env}"
: "${SITE_URL:?Set SITE_URL in deploy/deploy.env}"
DEPLOY_PORT="${DEPLOY_PORT:-21098}"
APP_ROOT="${APP_ROOT:-ceii-app}"
KEEP_RELEASES="${KEEP_RELEASES:-5}"
SKIP_TESTS=0
[[ "${1:-}" == "--skip-tests" ]] && SKIP_TESTS=1

say() { printf '\n\033[1;32m▸ %s\033[0m\n' "$*"; }
die() { printf '\n\033[1;31m✗ %s\033[0m\n' "$*" >&2; exit 1; }

KEY_OPT=(); [[ -n "${DEPLOY_SSH_KEY:-}" ]] && KEY_OPT=(-i "$DEPLOY_SSH_KEY")
SSH=(ssh -p "$DEPLOY_PORT" "${KEY_OPT[@]}" -o BatchMode=yes -o ConnectTimeout=15 "$DEPLOY_USER@$DEPLOY_HOST")
REMOTE="$DEPLOY_USER@$DEPLOY_HOST"
SHA="$(git rev-parse --short HEAD 2>/dev/null || echo nogit)"
[[ -n "$(git status --porcelain 2>/dev/null)" ]] && SHA="$SHA-dirty"
REL="$(date -u +%Y%m%d%H%M%S)-$SHA"

# Remote command: copy a release's static files into ~/$APP_ROOT/public.
publish_static() {
  echo "cd ~/$APP_ROOT && mkdir -p public/_astro && rsync -a --delete --exclude '_astro/' --exclude '.htaccess' releases/$1/dist/client/ public/ && rsync -a releases/$1/dist/client/_astro/ public/_astro/ && find public/_astro -type f -name '*.*' ! -name '.htaccess' -mtime +30 -delete"
}

say "Checking SSH access to $REMOTE (port $DEPLOY_PORT)"
"${SSH[@]}" "mkdir -p ~/$APP_ROOT/releases ~/$APP_ROOT/var/cache ~/$APP_ROOT/tmp" || die "SSH failed. Is your key added in cPanel → SSH Access?"

say "Building release $REL"
[[ -d node_modules ]] || npm ci
if [[ $SKIP_TESTS -eq 0 ]]; then npm test; fi
PUBLIC_RELEASE="$REL" npx astro check
PUBLIC_RELEASE="$REL" npx astro build

STAGE=".release/$REL"
rm -rf .release && mkdir -p "$STAGE"
cp -R dist "$STAGE/dist"
cp -R seed "$STAGE/seed"
[[ -d data ]] && cp -R data "$STAGE/data"
printf '{ "name": "ceii-platform", "private": true, "type": "module", "release": "%s" }\n' "$REL" > "$STAGE/package.json"

say "Uploading"
rsync -az --delete -e "ssh -p $DEPLOY_PORT ${DEPLOY_SSH_KEY:+-i $DEPLOY_SSH_KEY}" "$STAGE/" "$REMOTE:$APP_ROOT/releases/$REL/"
rsync -az -e "ssh -p $DEPLOY_PORT ${DEPLOY_SSH_KEY:+-i $DEPLOY_SSH_KEY}" deploy/app.cjs deploy/watchdog.cjs "$REMOTE:$APP_ROOT/"

say "Publishing static files"
# The web server serves these straight from ~/$APP_ROOT/public, so robots.txt,
# icons, scripts and images keep working during the app restart. Fingerprinted
# scripts are kept for 30 days for pages already open in a browser.
rsync -az -e "ssh -p $DEPLOY_PORT ${DEPLOY_SSH_KEY:+-i $DEPLOY_SSH_KEY}" deploy/public.htaccess "$REMOTE:$APP_ROOT/public/.htaccess"
"${SSH[@]}" "$(publish_static "$REL")"
rsync -az -e "ssh -p $DEPLOY_PORT ${DEPLOY_SSH_KEY:+-i $DEPLOY_SSH_KEY}" deploy/astro.htaccess "$REMOTE:$APP_ROOT/public/_astro/.htaccess"

say "Switching to $REL"
PREV="$("${SSH[@]}" "readlink ~/$APP_ROOT/current 2>/dev/null || true")"
"${SSH[@]}" "cd ~/$APP_ROOT && ln -sfn releases/$REL current.next && mv -Tf current.next current && touch tmp/restart.txt"

say "Verifying $SITE_URL/api/health"
ok=0
for _ in $(seq 1 30); do
  body="$(curl -fsS --max-time 5 "$SITE_URL/api/health" 2>/dev/null || true)"
  if [[ "$body" == *"\"version\":\"$REL\""* ]]; then ok=1; break; fi
  sleep 3
done

if [[ $ok -ne 1 ]]; then
  if [[ -n "$PREV" ]]; then
    "${SSH[@]}" "$(publish_static "$(basename "$PREV")") && cd ~/$APP_ROOT && ln -sfn $PREV current.next && mv -Tf current.next current && touch tmp/restart.txt"
    die "Release $REL failed its health check. Rolled back to $PREV."
  fi
  die "Release $REL failed its health check and there is no previous release to roll back to. Check cPanel → Setup Node.js App → logs."
fi

if [[ -n "${REFRESH_TOKEN:-}" ]]; then
  say "Warming data cache"
  # Cached data lives outside releases, so a missed warm-up only means the next scheduled refresh does it.
  curl -fsS --max-time 280 -X POST -H "Authorization: Bearer $REFRESH_TOKEN" "$SITE_URL/api/refresh" >/dev/null && echo "  cache refreshed" || echo "  warm-up skipped (a refresh was already running or slow); cached data stays live"
fi

say "Pruning old releases (keeping $KEEP_RELEASES)"
"${SSH[@]}" "cd ~/$APP_ROOT/releases && ls -1t | tail -n +$((KEEP_RELEASES + 1)) | xargs -r rm -rf"

rm -rf .release
say "Live: $SITE_URL  (release $REL)"
