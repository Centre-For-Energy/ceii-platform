#!/usr/bin/env bash
# Full off-site backup of centreforenergy.org to this computer.
#
#   bash deploy/backup.sh            # code + live data + server configuration
#   bash deploy/backup.sh --mirror   # also a static HTML copy of the public site
#
# Everything needed to rebuild the site on another host if the hosting
# provider fails:
#   code/            the source tree (git bundle with full history + working copy)
#   server/data/     a consistent snapshot of the CMS database, uploads, subscribers
#   server/config/   .env settings, crontab, .htaccess, app entry, watchdog, SSL account
#   server/release/  the build currently live
#   mirror/          (optional) static HTML of the public pages
#   RESTORE.md       how to bring it back
#
# Backups go to ~/CEII-Backups/<timestamp>/ (override with BACKUP_DIR), readable
# only by you, and the newest 10 are kept. The folder holds secrets (.env):
# keep it on an encrypted disk and never upload it to a public place.
set -euo pipefail
# PROJECT_DIR lets a scheduled copy of this script (outside ~/Desktop, which
# macOS shields from background jobs) still find the project when it can.
PROJECT_DIR="${PROJECT_DIR:-$(cd "$(dirname "$0")/.." && pwd)}"
CODE=1
cd "$PROJECT_DIR" 2>/dev/null && [[ -r package.json ]] || { CODE=0; cd "$HOME"; }
[[ $CODE == 1 && -f deploy/deploy.env ]] && source deploy/deploy.env
: "${DEPLOY_HOST:=server313.web-hosting.com}" "${DEPLOY_USER:=centntta}" "${DEPLOY_PORT:=21098}" "${APP_ROOT:=Production}"
: "${DEPLOY_SSH_KEY:=$HOME/.ssh/ceii_deploy_ed25519}" "${SITE_URL:=https://centreforenergy.org}"
ROOT="${BACKUP_DIR:-$HOME/CEII-Backups}"
STAMP="$(date +%Y%m%d-%H%M%S)"
OUT="$ROOT/$STAMP"
SSH=(ssh -p "$DEPLOY_PORT" -i "$DEPLOY_SSH_KEY" -o BatchMode=yes "$DEPLOY_USER@$DEPLOY_HOST")
RSYNC=(rsync -a -e "ssh -p $DEPLOY_PORT -i $DEPLOY_SSH_KEY -o BatchMode=yes")
say() { printf '\033[1;32m▸ %s\033[0m\n' "$*"; }

umask 077
mkdir -p "$OUT"/{code,server/data,server/config,server/release}
# Shared hosting occasionally drops a long SSH session: retry a failed step before giving up.
retry() { local n=1; until "$@"; do if (( n >= 3 )); then return 1; fi; n=$((n + 1)); echo "  (retry $n)"; sleep 8; done; }

if [[ $CODE == 1 ]]; then
say "Code"
git bundle create "$OUT/code/ceii.bundle" --all 2>/dev/null || true
tar --exclude=node_modules --exclude=dist --exclude=.astro --exclude=.git --exclude='var/cache' --exclude=release --exclude=.release \
    --exclude=Assets --exclude='.cache' -czf "$OUT/code/working-tree.tgz" . 2>/dev/null || echo "  (code not readable from here; skipped)"
else
  say "Code (from GitHub; the project folder is not reachable from a background job)"
  GIT_URL="${CODE_URL:-https://github.com/Centre-For-Energy/ceii-platform.git}"
  if git clone --quiet --bare "$GIT_URL" "$OUT/code/repo.git" 2>/dev/null; then
    git -C "$OUT/code/repo.git" bundle create "$OUT/code/ceii.bundle" --all 2>/dev/null || true
    git -C "$OUT/code/repo.git" archive --format=tar.gz --prefix=ceii/ HEAD > "$OUT/code/working-tree.tgz" 2>/dev/null || true
    rm -rf "$OUT/code/repo.git"
    echo "  (latest main branch from GitHub; local-only branches are not included)"
  else
    echo "  (GitHub not reachable; the live release below still holds the built site)"
  fi
fi

say "Live data (consistent database snapshot)"
retry "${SSH[@]}" "cd ~/$APP_ROOT && rm -f var/backup.db && ~/nodevenv/$APP_ROOT/24/bin/node -e \"const {DatabaseSync}=require('node:sqlite');const d=new DatabaseSync('var/data/ceii.db');d.exec(\\\"VACUUM INTO 'var/backup.db'\\\")\" 2>/dev/null || true"
retry "${RSYNC[@]}" "$DEPLOY_USER@$DEPLOY_HOST:$APP_ROOT/var/backup.db" "$OUT/server/data/ceii.db" || echo "  (no database yet)"
retry "${RSYNC[@]}" --exclude='ceii.db*' "$DEPLOY_USER@$DEPLOY_HOST:$APP_ROOT/var/data/" "$OUT/server/data/files/"
retry "${RSYNC[@]}" "$DEPLOY_USER@$DEPLOY_HOST:$APP_ROOT/var/cache/" "$OUT/server/data/cache/"
retry "${SSH[@]}" "rm -f ~/$APP_ROOT/var/backup.db"

say "Server configuration"
retry "${RSYNC[@]}" "$DEPLOY_USER@$DEPLOY_HOST:$APP_ROOT/.env" "$DEPLOY_USER@$DEPLOY_HOST:$APP_ROOT/app.cjs" "$DEPLOY_USER@$DEPLOY_HOST:$APP_ROOT/watchdog.cjs" "$OUT/server/config/"
"${RSYNC[@]}" "$DEPLOY_USER@$DEPLOY_HOST:public_html/.htaccess" "$OUT/server/config/htaccess" 2>/dev/null || true
retry "${SSH[@]}" "crontab -l" > "$OUT/server/config/crontab.txt"
"${RSYNC[@]}" --exclude='*.log' "$DEPLOY_USER@$DEPLOY_HOST:.acme.sh/" "$OUT/server/config/acme.sh/" 2>/dev/null || true
"${RSYNC[@]}" "$DEPLOY_USER@$DEPLOY_HOST:bin/" "$OUT/server/config/bin/" 2>/dev/null || true

say "Live release"
REL="$(retry "${SSH[@]}" "cd ~/$APP_ROOT && readlink -f current")"
retry "${RSYNC[@]}" "$DEPLOY_USER@$DEPLOY_HOST:$REL/" "$OUT/server/release/"
echo "$REL" > "$OUT/server/release/RELEASE_PATH.txt"

if [[ "${1:-}" == "--mirror" ]]; then
  say "Static mirror of the public site (this takes a while)"
  mkdir -p "$OUT/mirror"
  (cd "$OUT/mirror" && wget -q -e robots=off --mirror --page-requisites --adjust-extension --convert-links --no-parent \
     --reject-regex '/(admin|api)/' --wait=0.2 --user-agent='CEII-Backup' "$SITE_URL/" || true)
fi

cat > "$OUT/RESTORE.md" <<EOF
# Restoring centreforenergy.org (backup $STAMP)

1. Any host with Node.js 22.13+ (shared cPanel host, VPS, or Render/Railway/Fly).
2. Code: \`git clone code/ceii.bundle ceii\` (or unpack code/working-tree.tgz), then \`npm ci && npm run build\`.
   The prebuilt live release is also in server/release/ (run \`node dist/server/entry.mjs\`).
3. Settings: copy server/config/.env next to the app, or set the same variables in the host's panel.
   DATA_DIR must point at a folder containing the files from server/data/files/ plus server/data/ceii.db.
   DATA_CACHE_DIR can start from server/data/cache/ so pages render immediately.
4. Scheduled jobs: re-create the entries in server/config/crontab.txt (data refresh, Desk, newsletter, watchdog).
5. Web server: server/config/htaccess holds the HTTPS redirect for Apache hosts.
6. DNS: point centreforenergy.org at the new host (or at Cloudflare, which then points at it).
   SSL: issue a new Let's Encrypt certificate; the old acme.sh account is in server/config/acme.sh/.
7. Offline copy: mirror/ (if made) is a static snapshot that any web server can serve while the full site is restored.
EOF

# Only you can read the backup (it contains .env secrets).
chmod -R go-rwx "$OUT"

# Keep the newest 10 backups.
ls -1d "$ROOT"/2* 2>/dev/null | sort -r | tail -n +11 | while read -r old; do rm -rf "$old"; done

du -sh "$OUT" | awk '{print "Backup complete: " $2 " in '"$OUT"'"}'
