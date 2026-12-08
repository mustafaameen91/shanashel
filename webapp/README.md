# Shnasheel web app (شناشيل)

One Next.js app for the whole web side of Shnasheel:

- **/app**: the real-estate company dashboard. CRM (leads with response timer, pipeline board, clients, viewings), marketplace listings, and finance (sales, commission engine, cash box, projects, targets, analytics).
- **/admin**: the platform back office (agency approval, listing review, field verification, users, tickets, taxonomy, audit log).

It merges the old `web/company` + `web/admin` + `backend` features with Lintel's CRM and finance. The old backend and the mobile apps are untouched and keep working.

## Stack

Next.js 16 (App Router, server components + server actions), React 19, Tailwind v4 with the
Shnasheel tokens, Prisma 5, MySQL 8 (MAMP), lucide icons, recharts, dnd-kit.

Design tokens come from `../design-tokens/tokens.json` → `src/app/tokens.g.css` (run `node build.mjs` in `design-tokens/`). Never edit the generated file.

## Run locally

```bash
# MAMP MySQL on 127.0.0.1:8889 (root/root)
/Applications/MAMP/Library/bin/mysql -uroot -proot -h127.0.0.1 -P8889 \
  -e "CREATE DATABASE IF NOT EXISTS shnasheel_app CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;"
cp .env.example .env          # set SESSION_SECRET to a long random string
pnpm install
pnpm db:push                  # create tables
pnpm db:seed                  # demo data (wipes the shnasheel_app database)
pnpm dev                      # http://localhost:3000
pnpm test                     # commission engine self-check
```

## Demo sign-in (phone + one-time code)

In development the code is shown on screen (no SMS provider yet). The login page has quick-fill buttons.

| Account | Phone |
|---|---|
| Platform admin | 0770 000 0009 |
| Company owner (النخبة العقارية) | 0770 000 0001 |
| Manager | 0770 000 0005 |
| Accountant | 0770 000 0004 |
| Sales agent | 0770 000 0002 |

## Production (Hostinger VPS)

- URL: https://shanashel.codility.tech (nginx site `/etc/nginx/sites-available/shanashel.codility.tech` → 127.0.0.1:3220)
- App: `/var/www/shnasheel/webapp`, pm2 process `shnasheel`, MySQL database `shnasheel_app` (user `shnasheel`, password only in the server's `.env`)
- Update: `ssh root@<vps> 'bash /var/www/shnasheel/webapp/scripts/deploy.sh'` (add `--reseed` to reset the demo data)
- `.env` on the server sets `DEMO_MODE=1` so login codes show on screen: anyone who knows a demo number can sign in. Turn it off once SMS is wired.

## Optional configuration (`.env`)

| Variable | What it turns on |
|---|---|
| `VAPID_PUBLIC`, `VAPID_PRIVATE`, `VAPID_SUBJECT` | Web push notifications (`npx web-push generate-vapid-keys`) |
| `META_APP_SECRET`, `META_PAGE_ACCESS_TOKEN`, `META_VERIFY_TOKEN`, `META_COMPANY_SLUG` (+ optional `META_PAGE_ID`, `META_LEAD_TRACK`) | Facebook/Instagram lead ads → webhook `https://<domain>/api/meta/webhook` |
| `PUPPETEER_EXECUTABLE_PATH` | Use the server's own Chrome for PDFs (otherwise the bundled one) |
| `DEMO_MODE=1` | Show the login code on screen in production (presentations only) |
| `DISABLE_JOBS=1` | Turn off background jobs (SLA auto-reassign, reminders, stale deals, listing expiry) |

Uploads are stored under `./storage` (keep it on a persistent disk and back it up).
Design tokens: `cd ../design-tokens && SKIP_MOBILE=1 node build.mjs` (the redesign palette is web-only for now).

## Not done yet (say this before selling)

- **SMS**: login codes are shown on screen in dev; an Iraqi SMS provider is still undecided.
- **Mobile apps** still talk to the old `backend/`. Moving them to this app needs a REST layer.
- **Billing** is manual: admins change plan / extend trial; nothing locks a company when the trial ends.
- **Tests**: automated checks cover the commission engine and the CSV importer only.
- `/dev-login` is a development-only shortcut for screenshots; it returns 404 in production builds.
