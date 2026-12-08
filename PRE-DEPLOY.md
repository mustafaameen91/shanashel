# ⚠️ VERY IMPORTANT — READ BEFORE DEPLOYING

> Shnasheel (شناشيل). The product build is **feature-complete through Phase 4**
> (Tasks 1–18). This file lists everything that still stands between the current
> code and a **safe production deployment**. Work the 🚦 BLOCKERS first — a few of
> them will break auth or expose the platform if skipped.
>
> Audience: whoever runs the deploy. Last updated 2026-10-02.

---

## 🚦 DEPLOY BLOCKERS (do these or production breaks / is unsafe)

- [ ] **Real SMS OTP gateway (Task 21).** Login today returns the OTP as `devCode`
      and sends **no SMS** (`backend/src/auth/service.ts` → `requestOtp`, gated by
      `env.isProd`). In production `devCode` is withheld, so **nobody can log in**
      until an Iraq SMS provider is wired into the `TODO(sms)` hook. *This is the
      single hardest auth blocker.* Pick a provider, implement send, test on real
      numbers.
- [ ] **Set `JWT_SECRET`.** It defaults to `'dev-only-change-me'`
      (`backend/src/env.ts`). A known secret = forgeable tokens. Set a long random
      secret in the prod environment. Rotating it later logs everyone out.
- [ ] **Do NOT run the dev seed in production.** `backend/prisma/seed.ts` begins
      with `deleteMany()` on listings/projects/brokers/developers/agencies and then
      inserts **demo data** (fake agencies, the `+9647700000009` admin, demo leads).
      Running it against prod wipes real data. Write a **prod-safe seed** that only
      creates: the taxonomy (property types / districts / features), the 3 legal
      docs, and **one real admin account** — nothing else.
- [ ] **Point every client at the production API.**
      - Backend `PUBLIC_BASE_URL` defaults to `http://Tofys-MacBook-Pro.local:4100`
        (builds media URLs) — set to the real `https://…` API host.
      - Web admin & company: set `VITE_API_BASE` at **build time** (currently falls
        back to `http://localhost:4100`).
      - Flutter apps: pass `--dart-define=API_BASE_URL=https://api.…` (default is
        `http://Tofys-MacBook-Pro.local:4100`). HTTPS required for iOS/Android ATS.
- [ ] **Run migrations, not `db push`.** On the prod DB:
      `npx prisma migrate deploy` (all migrations are committed under
      `backend/prisma/migrations/`). Then `prisma generate` in the build.

---

## 🔒 SECURITY & CONFIG HARDENING (before public traffic)

- [ ] **Lock CORS.** `backend/src/app.ts` uses `app.use(cors())` (fully open).
      Restrict to the admin + company + app origins.
- [ ] **Rate-limit auth/OTP.** There is **no rate limiting** today. Add it to
      `/api/v1/auth/otp/request` + `/otp/verify` and the `/me/phone/*` change-number
      endpoints (brute-force + SMS-cost abuse). OTP already locks after 5 attempts
      per challenge, but nothing caps request volume.
- [ ] **TLS / HTTPS** termination in front of the API (helmet is already on).
- [ ] **Strong DB credentials.** Dev uses MAMP `root/root` on `127.0.0.1:8889`.
      Use a managed MySQL with a real user/password and least privilege.
- [ ] **Remove/replace all demo accounts** before go-live (the seeded admin
      `+9647700000009`, agency owners `+96477000000x`). Create the real admin,
      then it can onboard real agencies through the existing approval flow.
- [ ] **Confirm Hard Rule #3 end-to-end on prod data:** `owner_name` / `owner_phone`
      never appear in any public response (enforced by `listingSelect`; re-verify
      after any serializer change).

---

## 📦 INFRASTRUCTURE & DATA

- [ ] **Media storage / CDN (Task 20 dependency).** Listing/agency images are
      served from the backend's local `/uploads` dir (`backend/src/app.ts`), which
      does **not** survive redeploys/scale-out. Move to S3-compatible storage + CDN.
      (Also unblocks video / 360° tours.)
- [ ] **Enable the auto-expiry cron.** Set `ENABLE_LISTING_EXPIRY_JOB=1` (self-
      schedules daily) **or** run `npm run job:expire-listings` via system cron —
      see `backend/ops/crontab.example`. Tune `LISTING_EXPIRE_DAYS` (default 30).
- [ ] **Deploy topology.** Admin and company are **two separate deployable apps**
      (`web/admin`, `web/company`) by design — host them on their own
      domains/servers, both pointing at the same API. Seeker + agent are the two
      Flutter apps (store builds).
- [ ] **Error monitoring & structured logging** (Sentry/equivalent) on the API.
- [ ] **Backups** on the production database.

---

## 🧪 QA BEFORE DEPLOY (device testing gap)

Several Phase 4 features were verified by `flutter analyze` + widget tests + API
curl, but **not yet run on a real device/simulator**. Smoke-test these on device:

- [ ] Compare tray + compare screen (Task 14)
- [ ] Home banners carousel + consent prompt (Task 13)
- [ ] "Similar" + "Picked for you" rails + price-drop badge (Task 15)
- [ ] Project inventory screen — buildings/units/payment plans (Task 17)
- [ ] Change-number flow + delete-account flow (Task 16)
- [ ] Full end-to-end smoke on a staging environment (seeker → lead → agency → viewing → admin moderation).

---

## ⛔ VENDOR-GATED — Phase 5 (procure first, then build)

Each needs a vendor/procurement decision. Code is already structured to accept them.

| Task | Needs | Unblocks |
|------|-------|----------|
| 19 — Map search + clustering | Maps API + **Baghdad gazetteer dataset** (D5) | Map browse; also fills out the district taxonomy |
| 20 — Video + 360° tours | Media storage / CDN | Rich media (shares the storage item above) |
| 21 — Real OTP by SMS | Iraq SMS gateway | **Production login** (see BLOCKERS) |
| 22 — Push notifications | FCM | Price-drop / availability-change / lead alerts |
| 23 — Monetization | Payment rail (D10) | Subscriptions, featured ads, invoices |
| 24 — Tracked contact numbers | Call-tracking provider (D3) | Reputation / no raw agent phone |

---

## 📝 KNOWN DEFERRED PRODUCT GAPS (not blockers — decide later)

- **Developer/Project record creation.** Admin can fully edit a project's
  **inventory** (buildings/units/payment plans), but creating new developer/project
  **records** is still seed-only — belongs to a future "developer portal".
- **Analytics are point-in-time** aggregates; no time-series charts or date-range
  filters yet.
- **Availability-change notifications** depend on push (Task 22).
- **Amenity-as-filter** needs a `Listing.features` column (not modeled yet); the
  `Feature` taxonomy exists and is admin-managed.

---

### Quick reference
- API: Express + Prisma + MySQL, port **4100** in dev (`backend/`).
- Migrations: committed; apply with `prisma migrate deploy`.
- Apps: `web/admin`, `web/company` (Vue/PrimeVue); `mobile/seeker_app`,
  `mobile/agent_app` (Flutter).
- Design tokens SSOT: `design-tokens/tokens.json` → `tokens.g.dart` / `tokens.css`.
- See `ROADMAP.md` for the full task-by-task build log.
