#!/usr/bin/env bash
# Switch the live site back to the previous release (or a named one).
#   npm run rollback                 → previous release
#   npm run rollback -- <release-id> → that release
set -euo pipefail
cd "$(dirname "$0")/.."
[[ -f deploy/deploy.env ]] && set -a && source deploy/deploy.env && set +a
DEPLOY_PORT="${DEPLOY_PORT:-21098}"; APP_ROOT="${APP_ROOT:-ceii-app}"
KEY_OPT=(); [[ -n "${DEPLOY_SSH_KEY:-}" ]] && KEY_OPT=(-i "$DEPLOY_SSH_KEY")
SSH=(ssh -p "$DEPLOY_PORT" "${KEY_OPT[@]}" -o BatchMode=yes "$DEPLOY_USER@$DEPLOY_HOST")

current="$("${SSH[@]}" "basename \"\$(readlink ~/$APP_ROOT/current)\"")"
target="${1:-$("${SSH[@]}" "cd ~/$APP_ROOT/releases && ls -1t | grep -vx '$current' | head -n 1")}"
[[ -n "$target" ]] || { echo "No other release on the server to roll back to."; exit 1; }

echo "Current: $current"
echo "Target:  $target"
# Static files first (served by the web server from ~/$APP_ROOT/public), then the app.
"${SSH[@]}" "cd ~/$APP_ROOT && test -d releases/$target && rsync -a --delete --exclude '_astro/' --exclude '.htaccess' releases/$target/dist/client/ public/ && rsync -a releases/$target/dist/client/_astro/ public/_astro/"
"${SSH[@]}" "cd ~/$APP_ROOT && test -d releases/$target && ln -sfn releases/$target current.next && mv -Tf current.next current && touch tmp/restart.txt"
sleep 3
curl -fsS --max-time 10 "$SITE_URL/api/health" && echo && echo "Rolled back to $target."
