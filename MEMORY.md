# Project Memory — Real Estate Portal (Iraq / Baghdad)

> Living working document. Source of truth for **decisions we make together** while going
> through `real-estate-portal-BUILD-DOC-v0.2.md` line by line.
> The build doc is the *spec*; this file is *what we actually decided to build and how*.
> When the build doc and this file disagree, **this file wins** (it is newer and confirmed).

**Owner:** NexusPoint — Baghdad, Iraq
**Started:** 2026-07-24
**Working style:** Go through the build doc **line by line, one at a time**. For each line,
Claude acts as a **professional expert engineer** — recommends the best, most performant,
most beautiful approach, flags trade-offs, and never silently resolves an `[OPEN]` item.

---

## 1. Confirmed tech stack

| Layer | Choice | Status | Notes |
|---|---|---|---|
| Consumer mobile app | **Flutter** | ✅ Decided by user | Resolves build-doc open question **U1** |
| Flutter state mgmt / architecture | **Riverpod** | ✅ Decided by user | The Notifier = each screen's controller |
| Frontend (dashboard + web) | **Vue 3 (Composition API) + PrimeVue** | ✅ Decided (matches doc) | |
| Backend | **Node.js + Express + TypeScript** | ✅ Decided + built | Express confirmed; TypeScript adopted (see §3.1) |
| Database | **MySQL** | ✅ Decided by user | ⚠️ Overrides doc's PostgreSQL — see §3. Local dev = **MAMP** MySQL, port **8889**, root/root |
| ORM | **Prisma** | ✅ Decided + built | Schema live, migrated against MAMP, client generated |
| Search | Meilisearch *(recommended)* | 🟡 To decide | Better Arabic tokenisation + simpler ops than Elasticsearch |
| Design tokens (theme SSOT) | **`design-tokens/tokens.json` + generator** | ✅ Decided | One JSON → generates `tokens.css` (web) + `tokens.g.dart` (Flutter) |

### 1.1 Mobile apps — there are TWO
1. **Seeker app** (`mobile/seeker_app`) — clients. P0. **Building first.**
2. **Agent app** (`mobile/agent_app`) — agency agents' companion. Needed earlier than "full"
   because on-site **verification capture (geo-tagged photo/video) must be mobile**. v1 = capture
   + lead notifications only; full agent tooling later. Back office is web-only; no 3rd app.

### 1.2 Architecture rules (user requirements — always honour)
- **Per-screen isolation (feature-first):** every screen is its own folder with its own
  `presentation/` (UI), `controller/` (Riverpod logic), `data/` (repository). Deleting the
  folder removes the screen cleanly; nothing else breaks. Applies to **both** Flutter and Vue.
- **Single source of truth for theme:** colours, spacing, radius, typography live once in
  `design-tokens/tokens.json`; a generator emits platform files. Never hardcode a colour/size
  in a screen — always reference the generated token.

### 1.3 The "taste" skill — `design-taste-frontend` (`~/.agents/skills/`)
Web-oriented (React/Tailwind); its own §13 says it is **out of scope for native mobile**.
We do **not** use its code, but we **carry its design taste** into Flutter + Vue:
zero em-dashes in UI copy; one accent + one radius + one theme, locked & audited; motion must
be motivated (matches doc §11 restraint); always build empty/loading/error states; real
Baghdad names/districts not "Jane Doe"; WCAG AA contrast; reduced-motion; pre-flight check per
screen. Our petrol+brass palette PASSES its "premium-consumer palette ban" (brass rationed to
verification only).

---

## 2. Divergences from the build doc (intentional)

| Build doc said | We decided | Reason |
|---|---|---|
| PostgreSQL | **MySQL** | User choice — see expert note §3 |
| Consumer mobile UNDECIDED (U1) | **Flutter** | User choice |
| Node.js (unspecified framework) | **Express** | User choice |

---

## 3. Expert recommendations (pending user confirmation)

These are Claude's professional recommendations to maximise **performance + beauty**.
None are locked in — flagged here so we decide them deliberately as we walk the doc.

1. **Use TypeScript everywhere** (backend + Vue). ✅ **ADOPTED for the backend** (2026-07-27).
   Catches whole classes of bugs, especially around the strict rules (owner phone never
   leaked, immutable ledger, etc.). Apply the same when the Vue web is built.
2. **Seeker web (S2) needs SSR** — the doc makes it SEO-critical and requires server-side
   rendering. Plain Vue SPA cannot do this well. Recommend **Nuxt 3** for S2, and a normal
   Vue 3 + PrimeVue **SPA** for the agency dashboard (S3, no SEO need). Same components,
   two build targets.
3. **Search: Meilisearch** over Elasticsearch — lighter, faster to run, strong typo
   tolerance, and good Arabic normalisation (alef/hamza/taa marbuta). Elasticsearch only
   if we later need very advanced geo/aggregation.
4. **MySQL note:** MySQL is fine here because the doc already puts geo + Arabic full-text
   search in a *dedicated search index*, not the primary DB. The one thing to watch: native
   geospatial is weaker than PostGIS, so **geo queries live in Meilisearch/the search index,
   not in MySQL**. Use MySQL 8.x (window functions, CTEs, JSON, `utf8mb4`).
5. **Real-time (sockets):** the dashboard needs live lead notifications + SLA timers +
   "action needed" flags. Recommend **Socket.IO** (rooms per tenant/agent) when we reach
   the lead inbox (build step 10).
6. **Media pipeline:** `sharp` for resize → WebP/AVIF, object storage (S3-compatible) +
   CDN. Never serve the original upload (hard rule #8).

---

## 4. Non-negotiable hard rules (from build doc I.5) — always honour

1. Logical CSS properties only (`margin-inline-start`, never `margin-left`).
2. All numbers/prices/phones/refs wrapped in `<bdi>`.
3. `Listing.owner_phone` / `owner_name` never returned by any public endpoint (enforce at serializer).
4. Credit wallet is an **append-only ledger**; balance is derived.
5. `Lead.response_time_seconds` computed and immutable.
6. Agent phone numbers never printed on listings — all contact via tracked channels.
7. Brass (`#B98A2E`) = verification only. Never CTAs/promos/headers.
8. Never ship an original uploaded image.
9. Arabic body text minimum 15px.
10. No bulk delete, no bulk export in the agency dashboard.

---

## 5. Open questions carried from the build doc (need human decisions)

Critical / blocking first. Do **not** resolve these silently.

| # | Question | Status |
|---|---|---|
| D3 | Tracked phone number provider in Iraq (blocks reputation system) | ⛔ Open |
| D5 | Baghdad gazetteer data source | ⛔ Open |
| D2 | Independent brokers (دلال) allowed as a user type? | ⛔ Open |
| D6 | Credit pricing & plan tiers | Open |
| D10 | Payment rail for agencies (Bayt Al-Iraq uses Qi Card + AsiaHawla) | Open |
| U3 | Arabic-Indic (٣) vs Western (3) numerals default | Open |
| D1/V | Product name — shipping as **شناشيل / Shnasheel** | 🟡 Provisional (confirm before launch) |
| U1 | Consumer mobile framework | ✅ Resolved → Flutter |

---

## 6. Progress tracker — walking the build doc

- **Repo scaffolded:** `design-tokens/` (SSOT + generator) and `mobile/seeker_app/`
  (Flutter) exist and build. `flutter analyze` = 0 issues; smoke test passes.
- **Seeker app foundation DONE:** theme wired from tokens, Arabic-first RTL, go_router
  StatefulShell with 4 tabs (Search/Saved/Enquiries/Account), Riverpod, feature-first
  folders. First screen (Search/Home) built with ListingCard, VerificationSeal, PriceText,
  skeleton loading, empty + error states, mock Baghdad data. Other 3 tabs = empty-state stubs.
- **Home page redesigned** to match a user-supplied mockup (2026-07-24): greeting bar
  (anonymous, no fake name), search + petrol filter button, horizontal category chips
  (property types), "أهم العقارات" section, redesigned ListingCard (4:3 photo, للبيع/للإيجار
  chip, heart, overlapping white info card, title, location+freshness, petrol price, spec
  pills, verification seal), and a **floating dark pill bottom nav** (4 tabs). Adapted from
  the mockup: full RTL, real Baghdad content, verification seal added, freshness kept, 4 tabs
  (not the mockup's 5 — dropped the standalone explore icon; map lives inside search).
- **Home refined (2026-07-24, round 2)** per user feedback vs the mockup: bottom nav is now
  **glassmorphism** (BackdropFilter blur + translucent surface + hairline border, transparent
  surround via `extendBody`); category chips height reduced/refined; ListingCard reworked so the
  **photo sits on top and the info card recedes behind it** (image overlaps card, not the reverse)
  via LayoutBuilder + Stack (Container forbids negative margins); added petrol "open" arrow button;
  swapped mock images to real Unsplash property photos.
- **Glass nav tuning (2026-07-24):** nav is BackdropFilter blur 28 + surface @ alpha 0.30 +
  white hairline. It reads as frosted glass ONLY when content scrolls behind it (verified: a
  villa photo blurs through the pill). At the very top of the feed the tall 4:3 first card
  leaves only pale sky behind the nav, so the frosting looks near-solid there — expected for a
  translucent bar over a light background, same as iOS translucent tab bars. If an
  always-glassy resting look is wanted, cards must be shorter so a 2nd card's image sits behind
  the nav — trades against the 4:3 hard rule / current card design. Open for user's call.
- **Simulator run note:** `flutter run` hangs after "Xcode build done" in this environment. To
  build+screenshot reliably: `flutter build ios --debug --simulator`, then
  `xcrun simctl terminate|install|launch booted com.nexuspoint.seekerApp`, then
  `xcrun simctl io booted screenshot`. Booted sim: iPhone 16 Pro.
- **Seeker app — feature-complete (2026-07-27).** Built on top of the foundation:
  listing detail (scroll-spy tabs, gallery), favourites/wishlist, enquiries, account,
  full **i18n ar↔en** with persistence, **Find a broker** + broker detail, **Find a
  developer** + developer detail (cover header, projects rail then properties),
  **measurement-unit switch** (m²↔ft², converts everywhere), **Saved alerts** (choose
  broker/developer/project + frequency, persisted), **Notifications inbox** (bell badge +
  read state, reached from home bell and Account), **Filters** (purpose/price/beds/baths/
  location/verified/sort, active-count badge), **Login/Registration** UI (phone-first, mock
  submit), **About** page (drawn shanashil `BrandMark` + version), **Need help** sheet
  (WhatsApp + Call via url_launcher), property **Call/WhatsApp launch directly**
  (url_launcher, tracked-number placeholder — D3), page transition = **side slide with fixed
  blurred bg** (no seam), black-flash-on-reload fixed. Removed Country / Rent-vs-buy /
  Blogs. Company naming = **شركة** not مكتب (Iraq market).
- **Backend — live (2026-07-27), `backend/`.** Node + Express + TypeScript + Prisma +
  **MySQL (MAMP:8889)**. Domain schema (Agency, Broker, Developer, Project, Listing,
  ListingImage + enums) migrated; seeded with the Baghdad data (6 of each). **Public read
  API** `/api/public/v1`: `listings` (q, purpose, type, districts, minBeds/Baths, price
  range, verified, sort), `listings/:id`, `brokers`(+`/:id`), `developers`(+`/:id`).
  **Hard rule #3 enforced structurally** — owner fields excluded via a select whitelist,
  never leave the DB layer (verified). No Docker — uses the user's MAMP MySQL.
- **Flutter wired to the API.** `core/network/api_client.dart` (base URL via
  `--dart-define=API_BASE_URL`, default `http://localhost:4000/api/public/v1`); search feed,
  filters, brokers (+detail), developers (+detail) all fetch live data; models gained
  `fromJson`; controllers for brokers/developers are now `AsyncNotifier` + `FutureProvider`
  detail. iOS `NSAllowsLocalNetworking` + Android `usesCleartextTraffic` added for dev.
- **Auth — built (2026-07-27, build step 2).** Backend `/api/v1/auth`: `POST /otp/request`
  (hashed 6-digit OTP, 5-min TTL; **dev returns the code — no SMS gateway yet**),
  `POST /otp/verify` (max 5 attempts → creates SEEKER user on first login, returns **JWT**),
  `GET /me` (Bearer). New `User`/`Role`/`OtpChallenge` tables; `requireAuth` middleware;
  bcrypt + jsonwebtoken; zod validation. Flutter: phone-first `AuthScreen` → `OtpScreen`
  (6-digit, shows dev code, resend); JWT persisted in shared_preferences, restored via
  `/me` on launch (`authControllerProvider` = AsyncNotifier<AppUser?>); Account shows
  signed-in card + Sign out. Roles: SEEKER / AGENCY_OWNER / AGENCY_AGENT / ADMIN (دلال
  omitted pending **D2**).
- **Still on mock:** alert target pickers (new-alert screen); listing-detail cold deep-link
  by id (card taps pass the API object, so detail shows real data).
- **Next up:** account-linked favourites/enquiries/alerts (server sync), then agency
  dashboard (Vue) + listing write API, then leads/three-channels (step 9, blocked on D3),
  agent app (verification capture). Pre-launch: self-host fonts, real SMS gateway for OTP.

### 6.1 How to run
```
# Backend (needs MAMP MySQL running on :8889, root/root)
cd backend && npm install && npm run migrate && npm run seed   # first time
cd backend && npm run dev                                       # http://localhost:4000

# Seeker app (iOS sim: localhost works; Android emu: --dart-define=API_BASE_URL=http://10.0.2.2:4000/api/public/v1)
cd mobile/seeker_app && flutter run
```
Regenerate theme after editing tokens: `cd design-tokens && npm run build`.
Re-seed the DB anytime: `cd backend && npm run seed`.

### 6.2 Seeker app folder architecture (per-screen isolation)
```
lib/
  main.dart, app.dart
  theme/     tokens.g.dart (generated), app_theme, app_text, app_shadows, app_icons
  core/      format/fmt.dart (bidi + numbers), router/app_router.dart
  shared/    models/, widgets/ (listing_card, verification_seal, price_text, empty_state, skeleton)
  features/<name>/ presentation/ + controller/ + data/   ← one folder per screen
```

### 6.3 Backend architecture (`backend/`)
```
prisma/  schema.prisma (domain model), seed.ts (Baghdad data), migrations/
src/
  index.ts   server bootstrap
  app.ts     express app (helmet, cors, json, morgan) + route mounting + error/404
  env.ts     env config (.env: DATABASE_URL, PORT)
  prisma.ts  PrismaClient singleton
  serializers.ts  DTO mappers + SELECT whitelists (owner fields excluded here)
  routes/public.ts  /api/public/v1 read endpoints
```
Rule: public listing DTOs are built only from `listingSelect` (a Prisma select that omits
`ownerName`/`ownerPhone`) — the private columns cannot reach a client. API returns a
`{ data: ... }` envelope; the Flutter `ApiClient.getData` unwraps `data`.

---

## 7. Decision log (append-only)

| Date | Ref | Decision |
|---|---|---|
| 2026-07-24 | Stack | Backend = Node.js + Express; DB = MySQL; Web/Dashboard = Vue 3 + PrimeVue; Mobile = Flutter |
| 2026-07-24 | U1 | Consumer mobile = Flutter (resolves build-doc U1) |
| 2026-07-24 | Mobile apps | Two apps: seeker (clients) + agent (companion). Build **seeker first**. |
| 2026-07-24 | Flutter arch | State mgmt = **Riverpod**; feature-first per-screen isolation |
| 2026-07-24 | Theme SSOT | `design-tokens/tokens.json` → generator emits `tokens.css` + `tokens.g.dart` |
| 2026-07-24 | Repo layout | Separated folders: `design-tokens/`, `backend/`, `web/{seeker,dashboard}/`, `mobile/{seeker_app,agent_app}/` |
| 2026-07-24 | Icons | `material_symbols_icons` (Rounded, variable-font fill axis) behind a single `AppIcons` abstraction. phosphor_flutter dropped — it subclasses IconData, which Flutter 3.44 sealed. |
| 2026-07-24 | Fonts | `google_fonts` at runtime for now. **TODO before launch:** self-host + subset Readex Pro / IBM Plex Sans Arabic / IBM Plex Mono (BUILD-DOC 9, performance on Iraqi networks). |
| 2026-07-24 | U3 (interim) | Numerals default = Western, isolated to one constant `Fmt._numLocale`. U3 remains OPEN — not resolved in code, just a switchable default. |
| 2026-07-25 | i18n | Localization via **gen-l10n** (`lib/l10n/app_{ar,en}.arb`, `generate: true`, config in `l10n.yaml`). Strings via `context.l10n.*` (extension in `core/l10n/l10n.dart`, which also has `freshnessLabel`/`areaLabel` helpers). Locale is a persisted Riverpod provider (`core/locale/locale_controller.dart`), default **ar**; app.dart uses `AppLocalizations.localizationsDelegates` + `supportedLocales` and `locale`. Switching ar↔en flips RTL↔LTR automatically + persists. Language picker lives in the Account page. Listing DATA (titles, districts, agent names) stays Arabic; only UI chrome is translated. To add a string: edit both ARB, run `flutter gen-l10n`, use `context.l10n.key`. |
| 2026-07-27 | Naming | Real-estate businesses are **شركة** (company), not مكتب (office) — matches Iraq market. Applied to all agency names + search/enquiry copy; adjectives feminised (العقارية). |
| 2026-07-27 | Units | Measurement-unit switch (m²↔ft²) is a persisted Riverpod provider (`core/units/`); conversion + suffix centralised in `areaLabel`/`perArea*` helpers. Input data always m²; only display converts. |
| 2026-07-27 | Transitions | Pushed routes use a **side slide** with a fixed blurred background painted in the transition (`_slidePage`); pushed screens are transparent (no per-route AppBackground) so the bg never seams. Black-flash-on-reload fixed with a `Tokens.paper` base + `gaplessPlayback` in AppBackground. |
| 2026-07-27 | Contact | Call/WhatsApp launch directly via **url_launcher** (`core/contact.dart` for listings, Account help sheet for support). One placeholder tracked number until **D3** resolved. iOS `LSApplicationQueriesSchemes` (tel, whatsapp) + `NSAllowsLocalNetworking`; Android `<queries>` + `usesCleartextTraffic` (dev). |
| 2026-07-27 | Product name | Shipping as **شناشيل / Shnasheel** (drawn mashrabiya `BrandMark`). Provisionally resolves **D1/V** — confirm before launch. |
| 2026-07-27 | Backend | Node + Express + **TypeScript** + Prisma + **MySQL via MAMP (:8889, root/root)**, `backend/`. **No Docker** (user runs MAMP). Public read API `/api/public/v1`. Hard rule #3 enforced via SELECT whitelist in `serializers.ts`. Build order inverted vs doc (mobile-first): schema→seed→read-API→wire app done before auth/dashboard. |
| 2026-07-27 | App↔API | Flutter fetches live data via `core/network/api_client.dart`; base URL overridable with `--dart-define=API_BASE_URL`. Repositories return domain models via `fromJson`; brokers/developers controllers are `AsyncNotifier` + `FutureProvider.family` for detail. Mock `*_data.dart` kept only for alert target pickers + district facet list. |
| 2026-07-27 | Device networking | Default `kApiBaseUrl` uses the dev machine's **LAN IP** (`http://192.168.68.106:4000/...`) so a real iPhone works (`localhost` = the phone). Simulator works with it too. iOS ATS: `NSAllowsLocalNetworking` + `NSAllowsArbitraryLoads` (dev). API URL is a compile-time const → **changing it needs a full rebuild**, not hot reload. |
| 2026-07-27 | API envelope gotcha | Detail endpoints must not reuse a scalar field name for an array: broker `listings` (int count) vs the property array → returned as `properties`; developer `projects` (int) vs arrays → `projectList` + `properties`. `test/parse_test.dart` guards this. |
| 2026-07-27 | Auth | Build step 2 done. Phone-OTP, JWT (30d), bcrypt-hashed codes. **OTP delivery blocked on an Iraq SMS provider** (dev returns the code) — same procurement class as D3. Roles enum excludes دلال pending **D2**. `/api/public/v1` = anonymous reads; `/api/v1/*` = authenticated. |
| 2026-07-27 | Account sync | Favourites/enquiries/alerts are user-owned server models with authed CRUD under `/api/v1/me/*`. Flutter controllers stay their sync `Notifier<...>` shape but are auth-aware: anonymous → local shared_preferences; on sign-in the local data is merged to the server and the device copy cleared; writes go to the server while signed in. `core/network/authed_api.dart` attaches the Bearer token (`authControllerProvider.currentToken`). |
| 2026-07-27 | Agency write API | Build step 4 done. `/api/v1/agency/listings` (GET/POST/PATCH/DELETE), guarded by `requireAgency` (role AGENCY_OWNER/AGENCY_AGENT + agencyId, loaded from DB). Agency-scoped (can only touch own listings); created listings appear in public search; owner fields never leak. Media = image URLs for now (no upload pipeline yet). Dev agency-owner seeded: phone **+9647700000001**, agency شركة النخبة العقارية. |
| 2026-07-27 | Media pipeline | `POST /api/v1/agency/media` (agency staff): multer memory upload → **sharp → WebP** (resize ≤1600, strip metadata), stored on **local disk** `backend/uploads/`, served at `/uploads` (helmet CORP set to cross-origin). Hard rule #8 honoured — original never persisted/served. URLs built from `PUBLIC_BASE_URL` (LAN IP). S3/CDN deferred (user: all local for now). |
| 2026-07-27 | Verification | Trust core (§4.2). `Verification` + `VerificationPhoto` models (listingId, agentId, lat/lng, capturedAt, status PENDING/APPROVED/REJECTED). `POST /api/v1/agency/listings/:id/verify` (agency-scoped). `GET /api/v1/agency/listings?needsVerification=1` = not verified + no PENDING capture. Approve→`isVerified` is Phase 3 (back office). |
| 2026-07-27 | Media | `POST /api/v1/agency/media` (multer + sharp → WebP on local disk `backend/uploads`, served at `/uploads`, helmet CORP cross-origin, URLs from `PUBLIC_BASE_URL`). Original never kept (rule #8). |
| 2026-07-27 | Verification loop | `Verification`(+`VerificationPhoto`) captured by agent (`POST /api/v1/agency/listings/:id/verify`, geo+photos). Admin back office (`requireAdmin`, role ADMIN, seeded **+9647700000009**) reviews via `GET/POST /api/v1/admin/verifications[/:id/approve|reject]`; approve flips `listing.isVerified=true` → seal shows in seeker app. Dashboard: admins log in (broadened `canUseDashboard`) → **Verifications** review page (photos + geo + approve/reject). Verified end-to-end. |
| 2026-07-27 | Listing status | `ListingStatus` (AVAILABLE/SOLD/RENTED) on Listing; public search shows AVAILABLE only; agency PATCH accepts status. Agent app **عقاراتي** tab: list + status quick-buttons + create/edit form with **camera/gallery upload** (image_picker → /media). |
| 2026-07-27 | Agent home + notifications | `GET /api/v1/agency/stats` (leadsToday, newLeads, avgResponse, active/verified/needsVerification) → agent **الرئيسية** scorecard. `GET /api/v1/agency/notifications` (derived: leads + verification results) → in-app inbox (bell on home). Agent app is now a 4-tab hub: الرئيسية / العملاء / عقاراتي / التوثيق. |
| 2026-10-01 | Lead CRM (dynamic pipeline, SaaS) | Roadmap Task 1. Pipeline is **per-agency, not a fixed enum**: `LeadStage` table (name/color/sort/isDefault/isWon/isLost) owned by each agency; `Lead.stageId` FK (replaced `Lead.status`). New agencies auto-seed a default pipeline (`src/defaultPipeline.ts`). Endpoints: `GET/POST/PATCH/DELETE /agency/pipeline` + `/pipeline/reorder`; leads `GET/:id`/`PATCH`(stage/assign/followup)/`POST /notes`/`respond`(first-response time immutable, auto-advances off entry stage); `GET /agency/agents` for assignment. Seeded 2 agents under النخبة. **Agent app** `features/leads/`: paged kanban board (swipe stage columns, sticky pills), lead detail (stage/assign/follow-up/notes), pipeline settings (add/rename/recolor/reorder/delete). **Dashboard** `LeadsView` (board + detail drawer) + `PipelineSettingsView`. Designed via `ui-ux-pro-max`. Migration `dynamic_lead_pipeline`. See `ROADMAP.md`. |
| 2026-07-27 | Leads | The agent-app hook (§8 reputation). `Lead` model (listing, agency, channel, seekerPhone, status NEW/RESPONDED, respondedAt, `responseTimeSeconds` — set once, immutable = hard rule #5). Seeker contact → public `POST /api/public/v1/listings/:id/contact` creates a lead (fired from `EnquiriesController.add`, includes buyer phone if signed in). Agent: `GET /api/v1/agency/leads`, `POST /api/v1/agency/leads/:id/respond`. Agent app restructured to a **bottom-nav home** (Leads + Verify); Leads screen = one-tap call/WhatsApp the buyer (marks responded), response timer, NEW badge. Push notifications deferred (needs FCM). Verified via curl incl. immutable response time. |
| 2026-07-27 | Agent app | `mobile/agent_app/` (Flutter, Riverpod, go_router, http, image_picker, geolocator). Reuses seeker theme files (copied tokens.g.dart/app_text/app_icons/app_shadows/app_theme). Arabic strings inline (no gen-l10n), forced RTL. Screens: phone-OTP login (staff-only, rejects seekers), jobs list (needs-verification), capture (camera photos + GPS + upload each to /media + submit verify). Native perms added (iOS NSCamera/NSLocationWhenInUse + ATS; Android CAMERA/LOCATION + cleartext). API base = LAN IP via `--dart-define=API_BASE_URL`. analyze clean, test passes. Verified backend flow via curl; camera/GPS need a real device to click-test. |
| 2026-07-27 | Dashboard | Agency dashboard built — `web/dashboard/` (Vite + Vue 3 + PrimeVue 4, TS). Arabic **RTL** (`<html dir=rtl>`), petrol PrimeVue preset (definePreset over Aura). **Phone-OTP login** (reuses `/api/v1/auth`; dev code shown in a toast), vue-router auth guard, listings **DataTable** + create/edit **form** (POST/PATCH/DELETE `/api/v1/agency/listings`), delete confirm. Images = URL list (one per line) until an upload pipeline exists. Login as the seeded owner **+9647700000001**. Run: `cd web/dashboard && npm run dev` → http://localhost:5173 (API base via `VITE_API_BASE`, default localhost:4000; CORS open). `npm run build` passes. |
