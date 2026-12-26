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
```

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
2. In Cloudflare, review the DNS records it copied (the main `A` record must be `66.29.141.225`, the hosting account's address). Keep them **Proxied** (orange cloud).
3. At Namecheap → Domain List → Manage → Nameservers → Custom DNS, replace the two `dns1/2.namecheaphosting.com` entries with the two nameservers Cloudflare shows.
4. When Cloudflare shows the zone as **Active**, open SSL/TLS and choose **Full (strict)** so the hop to the host stays encrypted.
5. Under **Security → Bots**, turn on **Bot Fight Mode**.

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

Application logs are in cPanel **Setup Node.js App** → your app → the log file path shown there (usually `~/ceii-app/stderr.log`).

## Backups and recovery

Everything except `.env` and `var/data/` can be rebuilt from Git.

- **Back up `~/ceii-app/.env`** somewhere safe, such as a password manager.
- **Back up `var/data/`**: the SQLite database (`ceii.db`), `subscribers.json` and uploaded media. `npm run backup` runs `VACUUM INTO` over SSH to make a consistent copy; check the script header for the backup folder on the server.
- `var/cache/` rebuilds itself. If it is deleted, the site serves the seed snapshot shipped with the release until the next refresh.
- cPanel's own daily backups (on plans that include them) cover the whole home directory.

To rebuild from nothing on a new account, repeat the one-time setup, restore `.env`, then run `npm run deploy`.

## Troubleshooting

| Symptom | Check |
|---|---|
| "We're sorry, but something went wrong" | The app failed to start. Read the log in Setup Node.js App, and confirm `~/ceii-app/current` exists (it is created by the first deploy). |
| Deploy says SSH failed | Key imported **and authorised** in cPanel? Using port 21098? |
| Health check never shows the new release | Was Passenger restarted? Run `touch ~/ceii-app/tmp/restart.txt` or click **Restart** in Setup Node.js App. |
| A data panel says "Unavailable" | That provider is down or blocked from the server. The panel recovers by itself; `/api/status` shows the error. |
| Contact form missing | `SMTP_HOST`, `SMTP_USER` and `SMTP_PASS` must all be set in `.env`. |

## Moving to a VPS later

The same release runs anywhere Node 20+ runs: `PORT=3000 node dist/server/entry.mjs` behind Nginx or Caddy, managed by systemd. Nothing in the application assumes cPanel.
