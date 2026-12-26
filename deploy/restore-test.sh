#!/usr/bin/env bash
# Restore drill for the off-site backup made by deploy/backup.sh.
#
#   npm run restore-test                 # newest backup in ~/CEII-Backups
#   npm run restore-test -- <backup-dir> # a specific backup
#
# It checks that the backup holds everything needed to rebuild the site, opens
# a copy of the database and runs SQLite's integrity check, and counts the
# live tables. It never touches the live site or the backup itself.
set -euo pipefail

ROOT="${BACKUP_DIR:-$HOME/CEII-Backups}"
SRC="${1:-$(ls -1d "$ROOT"/2* 2>/dev/null | sort | tail -1 || true)}"
[[ -n "$SRC" && -d "$SRC" ]] || { echo "RESTORE TEST FAILED: no backup folder under $ROOT. Run: npm run backup"; exit 1; }

TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT
pass=0
fail=0
ok() { printf '  PASS  %s\n' "$*"; pass=$((pass + 1)); }
no() { printf '  FAIL  %s\n' "$*"; fail=$((fail + 1)); }

echo "Restore test from: $SRC"

[[ -f "$SRC/RESTORE.md" ]] && ok "RESTORE.md is present" || no "RESTORE.md is missing"
if [[ -f "$SRC/code/ceii.bundle" || -f "$SRC/code/working-tree.tgz" ]]; then
  ok "source code archive is present"
else
  no "no source code archive (code/ceii.bundle or code/working-tree.tgz)"
fi
[[ -f "$SRC/server/config/.env" ]] && ok "server settings (.env) are present" || no "server settings (.env) are missing"
if [[ -f "$SRC/server/release/dist/server/entry.mjs" ]]; then
  ok "built release entry is present"
else
  no "built release entry (server/release/dist/server/entry.mjs) is missing"
fi

DB="$SRC/server/data/ceii.db"
if [[ -f "$DB" ]]; then
  cp "$DB" "$TMP/ceii.db"
  if out=$(node - "$TMP/ceii.db" <<'NODE'
const { DatabaseSync } = require('node:sqlite')
const db = new DatabaseSync(process.argv[2], { readOnly: true })
const integrity = Object.values(db.prepare('PRAGMA integrity_check').get())[0]
const count = (t) => { try { return db.prepare(`SELECT COUNT(*) AS n FROM ${t}`).get().n } catch { return 'n/a' } }
const info = { integrity, content: count('content'), users: count('users'), messages: count('messages'), subscribers: count('subscribers') }
console.log(JSON.stringify(info))
if (integrity !== 'ok') process.exit(1)
NODE
  ); then
    ok "database opens and passes integrity_check: $out"
  else
    no "database integrity check failed"
  fi
  [[ -f "$SRC/server/data/files/ceii.db" ]] && no "raw database file also copied into files/ (expected the consistent snapshot only)" || true
else
  no "database snapshot (server/data/ceii.db) is missing"
fi

if [[ -d "$SRC/server/release/dist/client" ]]; then
  ok "built client assets are present"
else
  no "built client assets (server/release/dist/client) are missing"
fi

echo
if [[ "$fail" -gt 0 ]]; then
  echo "RESTORE TEST FAILED: $fail failed, $pass passed. Fix the backup before you need it."
  exit 1
fi
echo "RESTORE TEST PASSED: $pass checks. The backup can rebuild the site."
