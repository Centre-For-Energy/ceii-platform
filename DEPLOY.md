# Deploying to Namecheap shared hosting

The platform runs as a single Node.js application under cPanel's **Setup Node.js App** (Phusion Passenger). Content, messages, media, the CEII Desk and the newsletter list live in `var/data/` (a SQLite file made by Node's built-in `node:sqlite`, plus JSON and upload files) outside the release folders, so they survive every deploy. There is no Docker and no build step on the server. Every release is a self-contained folder with all dependencies bundled, so the host never runs `npm install`.

```
~/ceii-app/                 ← cPanel "Application root"
├── app.cjs                 ← Passenger startup file (never changes)
├── .env                    ← secrets and settings (created once, by you)
├── current → releases/20261013-a1b2c3d
├── releases/               ← last 5 releases, for instant rollback
├── var/cache/              ← live data snapshots (survive deploys)
├── var/data/               ← CMS database, subscribers, uploads (back this up)
└── tmp/restart.txt         ← touched to restart Passenger
```

## Before you start

- A Namecheap shared hosting plan whose cPanel includes **Setup Node.js App**. If it is missing, ask Namecheap support whether your plan supports Node.js or needs an upgrade.
- **SSH access** enabled in cPanel. Namecheap's shared servers accept SSH on **port 21098**.
- The domain `centreforenergy.org` pointing at the hosting account (Namecheap BasicDNS or the hosting nameservers).
- Node.js 20 or newer on your own computer for building.

## One-time setup (about 10 minutes)

### Fast path: automated over SSH

1. **Authorise the deploy key.** In cPanel, open **SSH Access** → **Manage SSH Keys** → **Import Key**. Paste the contents of `~/.ssh/ceii_deploy_ed25519.pub`, save, then click **Manage** → **Authorize**.
2. **Fill in `deploy/deploy.env`.** Run `cp deploy/deploy.env.example deploy/deploy.env`, then set `DEPLOY_HOST` (cPanel → General Information → Server Name, for example `server123.web-hosting.com`) and `DEPLOY_USER` (your cPanel username).
3. **Bootstrap the server:**

   ```bash
   npm run bootstrap
   ```

   This creates the cPanel Node.js application through CloudLinux's `cloudlinux-selector`: Node 20 or newer, root `ceii-app`, startup file `app.cjs`, bound to `centreforenergy.org`. It also creates the folders, writes `~/ceii-app/.env` with a generated `REFRESH_TOKEN`, and adds the 15-minute data-refresh cron job. It prints the token; paste it into `deploy/deploy.env`.
4. **Deploy:** `npm run deploy`.

Then add your optional keys (EIA, RapidAPI, SMTP) to `~/ceii-app/.env` and restart the app from cPanel, or run `touch ~/ceii-app/tmp/restart.txt`.

### Manual path (if `cloudlinux-selector` is unavailable)

#### 1. Create the Node.js application

In cPanel, open **Setup Node.js App**, choose **Create Application**, and set:

| Field | Value |
|---|---|
| Node.js version | 20.x or the newest offered |
| Application mode | Production |
| Application root | `ceii-app` |
| Application URL | `centreforenergy.org` |
| Application startup file | `app.cjs` |

Do not click **Run NPM Install**; it is not needed.

#### 2. Add your SSH key

Use the same key steps as in the fast path. To test it:

```bash
ssh -p 21098 -i ~/.ssh/ceii_deploy_ed25519 CPANELUSER@SERVER.web-hosting.com 'echo ok'
```

#### 3. Create the server settings file `~/ceii-app/.env`

```ini
PUBLIC_SITE_URL=https://centreforenergy.org
REFRESH_TOKEN=paste-a-long-random-string   # openssl rand -hex 32
EIA_API_KEY=
RAPIDAPI_KEY=
RAPIDAPI_NEWS_HOST=real-time-news-data.p.rapidapi.com
SMTP_HOST=mail.centreforenergy.org
SMTP_PORT=465
SMTP_USER=website@centreforenergy.org
SMTP_PASS=the-mailbox-password
CONTACT_TO=info@centreforenergy.org
```

- **Contact form:** create a mailbox such as `website@centreforenergy.org` in cPanel **Email Accounts** and use its credentials.
- **Crude oil prices:** get a free EIA key at <https://www.eia.gov/opendata/register.php>.
- **RapidAPI news:** subscribe to *Real-Time News Data* on RapidAPI and paste your key into `RAPIDAPI_KEY`. Its stories join the Newsroom automatically, credited to their publishers.

#### 4. Configure your deploy settings locally

```bash
cp deploy/deploy.env.example deploy/deploy.env   # gitignored
```

#### 5. Keep the data warm (cron)

In cPanel **Cron Jobs**, add:

```
*/15 * * * * curl -fsS -X POST -H "Authorization: Bearer YOUR_REFRESH_TOKEN" https://centreforenergy.org/api/refresh >/dev/null 2>&1
15 7 * * * curl -fsS -X POST -H "Authorization: Bearer YOUR_REFRESH_TOKEN" https://centreforenergy.org/api/watchlist/send >/dev/null 2>&1
```

The second line sends the daily watchlist alerts (new stories for watched countries, and price moves of 2% or more). It sends nothing when there is no change, and at most one email per address in 20 hours.

### Force HTTPS

In cPanel **SSL/TLS Status**, make sure AutoSSL has issued a certificate for `centreforenergy.org` and `www`. Then add these lines to the **top** of `public_html/.htaccess`, above the Passenger block:

```apache
RewriteEngine On
RewriteCond %{HTTPS} off
RewriteRule ^ https://%{HTTP_HOST}%{REQUEST_URI} [L,R=301]
RewriteCond %{HTTP_HOST} ^www\.(.+)$ [NC]
RewriteRule ^ https://%1%{REQUEST_URI} [L,R=301]
```

## Cloudflare (proxy and human check)

Cloudflare sits in front of the host, filters junk traffic before it reaches the server, and gives the public forms a free "I am human" check (Turnstile). The app already trusts Cloudflare's visitor headers only from Cloudflare's own address ranges (`src/lib/geoip.ts`).

### 1. Put the domain behind Cloudflare

1. Create an account at <https://dash.cloudflare.com> and add `centreforenergy.org`.
2. In Cloudflare DNS, check that every record exists. The `A` records for `@`, `fund`, `finance`, `terminal`, `data`, `news`, `mail`, `cpanel`, `whm`, `ftp`, `webdisk`, `webmail`, `autoconfig` and `autodiscover` point to the host address `66.29.141.225`; `www` is a CNAME to the root. MX (three hosts), SPF, `default._domainkey` (DKIM), `_dmarc` and the Google verification TXT must also be present. Cloudflare's scan often misses `fund`, `finance`, `terminal` and DKIM: add them by hand before switching.
3. Set the proxy (cloud icon) per record:
   - **Proxied (orange):** `@`, `www`, `fund`, `finance`, `terminal`, `data`, `news`.
   - **DNS only (grey):** `mail`, `webmail`, `cpanel`, `whm`, `webdisk`, `ftp`, `cpcalendars`, `cpcontacts`, `autoconfig`, `autodiscover`. Cloudflare carries web ports only, so mail apps, cPanel and FTP break if these are orange. The "origin IP exposed" warning is expected while mail runs on the same server.
4. Make sure DNSSEC is off at the registrar (it can be enabled at Cloudflare later).
5. Change the nameservers at the **registrar**, Whogohost/GO54 (not the hosting provider): replace `dns1.web-hosting.com` and `dns2.web-hosting.com` with the two nameservers Cloudflare shows (`lewis.ns.cloudflare.com`, `norah.ns.cloudflare.com`). Keep the old ones out.
6. Wait until Cloudflare shows **Active**. The .org registry must publish the change first; this takes minutes to a few hours. The site stays on the old DNS until then.
7. When Active, open SSL/TLS and choose **Full (strict)** so the hop to the host stays encrypted. Under **Rules → Settings**, turn on **Always Use HTTPS**. Under **Security → Bots**, turn on **Bot Fight Mode**.
8. Test the home page, `terminal.`, `fund.`, `finance.`, the contact form, one test email from admin, and a mail app.

### Lock the origin to Cloudflare (after the zone is Active)

With the site live through Cloudflare, block direct access to the host so nobody can bypass the proxy. The tested snippet is in [`deploy/cloudflare-origin.htaccess`](deploy/cloudflare-origin.htaccess): it allows only Cloudflare's published address ranges. Copy it to the top of `public_html/.htaccess` and to the `.htaccess` of any separate docroot for `fund.`, `finance.` or `terminal.`. Do this **only after** Active: while DNS still points direct, it returns 403 to every visitor. Mail and cPanel stay reachable because they use DNS-only records on other ports.

### 2. Turn on the human check (Turnstile)

1. In Cloudflare → **Turnstile → Add widget**. Name it `centreforenergy.org`, add the hostnames `centreforenergy.org`, `www.centreforenergy.org`, `fund.centreforenergy.org`, `finance.centreforenergy.org`, `terminal.centreforenergy.org`, and keep the mode **Managed**.
2. Add both keys to the server's `.env` (here: `~/Production/.env`):

   ```ini
   PUBLIC_TURNSTILE_SITE_KEY=0x4AAAAAA...
   TURNSTILE_SECRET_KEY=0x4AAAAAA...
   ```

3. Restart the app. Each public form (contact, privacy request, newsletter, event registration) now shows the check, and the server rejects a send without a valid answer. The Content-Security-Policy opens for `https://challenges.cloudflare.com` only while both keys are set.

## Deploying

```bash
npm run deploy
```

That single command:

1. runs the tests, the type-check and the production build;
2. uploads the release to `~/ceii-app/releases/<id>/`;
3. switches `current` to it atomically and restarts Passenger;
4. polls `https://centreforenergy.org/api/health` until it reports the new release id;
5. **rolls back automatically** if the new release is not healthy within 90 seconds;
6. warms the data cache and keeps the five most recent releases.

### From GitHub instead of your computer

In the repository settings, add:

- **Secrets:** `DEPLOY_SSH_KEY` (the private key), `REFRESH_TOKEN`.
- **Variables:** `DEPLOY_HOST`, `DEPLOY_USER`, and optionally `DEPLOY_PORT` (default 21098), `APP_ROOT` and `SITE_URL`.

Then use **Actions** → **Deploy** → **Run workflow**, or push a tag such as `v1.0.0`.

## Rolling back

```bash
npm run rollback               # previous release
npm run rollback -- <id>       # a specific release (ls ~/ceii-app/releases)
```

## Health and monitoring

| URL | Purpose |
|---|---|
| `/api/health` | Liveness and the running release id. Point an uptime monitor here; UptimeRobot's free plan works. |
| `/api/status` | Freshness of every data source (JSON) |
| `/sources#status` | The same, for people |

A built-in monitor runs in GitHub Actions: `.github/workflows/uptime.yml` probes the home page, `/api/health`, `/corrections`, `terminal.`, `fund.` and `finance.` every 15 minutes. On failure it opens an issue labelled `uptime` (and adds a comment to it while the problem lasts), which also emails repository watchers. Run it by hand from **Actions → Uptime → Run workflow**.

Application logs are in cPanel **Setup Node.js App** → your app → the log file path shown there (usually `~/ceii-app/stderr.log`).

## Backups and recovery

Everything except `.env` and `var/data/` can be rebuilt from Git.

- **Back up `~/ceii-app/.env`** somewhere safe, such as a password manager.
- **Back up `var/data/` and more, off-site:** `npm run backup` copies the git bundle, a consistent `VACUUM INTO` database snapshot, uploads, `.env`, crontab, the live release and a restore guide into `~/CEII-Backups/<timestamp>/` on your computer (newest 10 kept, readable only by you). `npm run backup:full` also makes a static HTML mirror of the public site. Run it on a schedule (for example a weekly launchd job or cron entry calling `bash deploy/backup.sh`) and keep the folder on an encrypted disk: it holds `.env`.
- **If the scheduled job runs while the project folder (on the Desktop) is not readable,** `backup.sh` takes the source code from the public GitHub repository instead, so the code bundle is still in the backup.
- **Prove the backup restores:** `npm run restore-test` opens the newest backup in a temporary folder, checks the code bundle, release, `.env` and database snapshot, runs SQLite `integrity_check` and prints PASS or FAIL. Run it after each backup (or weekly) so a broken backup is found before it is needed.
- `var/cache/` rebuilds itself. If it is deleted, the site serves the seed snapshot shipped with the release until the next refresh.
- cPanel's own daily backups (on plans that include them) cover the whole home directory.

To rebuild from nothing on a new account, repeat the one-time setup, restore `.env`, then run `npm run deploy`.

## Troubleshooting

| Symptom | Check |
|---|---|
| "We're sorry, but something went wrong" | The app failed to start. Read the log in Setup Node.js App, and confirm `~/ceii-app/current` exists (it is created by the first deploy). |
| Deploy says SSH failed | Key imported **and authorised** in cPanel? Using port 21098? |
| Health check never shows the new release | Was Passenger restarted? Run `touch ~/ceii-app/tmp/restart.txt` or click **Restart** in Setup Node.js App. |
| 403 from your own connection after origin lockdown | You are hitting the host address directly. Go through `https://centreforenergy.org`, or remove the block from `public_html/.htaccess`. |
| A data panel says "Unavailable" | That provider is down or blocked from the server. The panel recovers by itself; `/api/status` shows the error. |
| Contact form missing | `SMTP_HOST`, `SMTP_USER` and `SMTP_PASS` must all be set in `.env`. |

## Moving to a VPS later

The same release runs anywhere Node 20+ runs: `PORT=3000 node dist/server/entry.mjs` behind Nginx or Caddy, managed by systemd. Nothing in the application assumes cPanel.
