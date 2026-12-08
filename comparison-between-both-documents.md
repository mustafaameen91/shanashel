# Comparison Between Both Documents

**What this compares**
- **The scope document** — *نطاق المنصة العقارية (Real Estate Application)*, the client's official requirements (the PDF).
- **Our build** — what we have actually decided and shipped, per the project `MEMORY.md` + decision log (Shnasheel / شناشيل).

**Date:** 2026-08-02 · **Status of build:** seeker app feature-rich; backend live; agent app + agency dashboard functional; admin = verification review only.

**Legend:** ✅ built · 🟡 partial · ❌ not built · ➕ we added beyond the doc

> Bottom line up front: we built the **trust + discovery core** unusually well (verification loop, discovery, leads, contact), and the **agent companion app** is a genuine plus over the doc. The large untouched areas are **partner onboarding, the admin control tower, viewing (معاينة) booking, maps, and the entire monetization layer.** Two items are *product-direction decisions*, not just missing code: the **publish model** (instant vs. review-before-publish) and **C2C user-posted listings**.

---

## CHUNK 1 — Consumer / seeker side

### A. Products & roles (doc §1.2 / §1.4)

| Doc asks for | We have | Verdict |
|---|---|---|
| Android app (seekers) | Flutter seeker app | ✅ one codebase = both OS |
| iOS app (seekers) | same Flutter app | ✅ |
| Partner portal (web, responsive) | Vue dashboard — agency listings only | 🟡 partial |
| Admin portal | Vue dashboard — verification review only | 🟡 thin |
| — (doc says no 3rd app) | **Agent companion app** (native camera + GPS) | ➕ our addition |

**Roles.** Doc: Seeker · Partner (office **/ developer / mall** in one portal) · Admin (**Super / review / sales / support** sub-roles). We have `SEEKER / AGENCY_OWNER / AGENCY_AGENT / ADMIN`.
- Gap: developer & mall are only *data*, not partner *accounts*.
- Gap: admin has **no sub-roles** (single god-admin).

### B. Revenue (doc §2) — untouched layer

| Stream | Status |
|---|---|
| Paid ads / featured / bump-to-top | ❌ |
| Agency subscriptions / packages / quotas | ❌ |
| Deal commission & referral fees | ❌ |
| Extra services (pro photo, 360°, ad setup) | ❌ |

Deliberately deferred, but it is the biggest **business** gap.

### C. Mobile app functional spec (doc §3)

| # | Requirement | Status | Note |
|---|---|---|---|
| MOB‑01 | Phone‑OTP register + profile | 🟡 | Login ✅. Profile depth (city/prefs, **consent mgmt, change number, delete account**) missing |
| MOB‑02 | Home / explore, verified cards | ✅ | Sections hardcoded (no CMS); area landing pages ❌ |
| MOB‑03 | Search / filter / sort | 🟡 | Purpose/type/district/price/beds/baths/verified/sort ✅ · **project filters, distance sort ❌** |
| MOB‑04 | **Map search + clustering** | ❌ | No map at all — blocked on maps provider + gazetteer (D5) |
| MOB‑05 | Listing & project detail | 🟡 | Detail ✅ · **video/360 ❌** · project→building→unit inventory & payment plans ❌ |
| MOB‑06 | Compare & save | 🟡 | Favourites + saved search ✅ · **compare up to 4 ❌**, view history ❌ |
| MOB‑07 | Alerts & suggestions | 🟡 | Saved‑search alerts + inbox ✅ · **personalized recommendations ❌** |
| MOB‑08 | Contact / lead / **viewing** | 🟡 | Direct call+WhatsApp+lead ✅ · **viewing booking (معاينة) ❌** |
| MOB‑09 | **User adds own property** (C2C) | ❌ | Listings are agency-only today |
| MOB‑10 | Support / report / settings | 🟡 | Help+about+language ✅ · **report listing, support tickets ❌** |

---

## CHUNK 2 — Business side (partner portal, admin, workflows, integrations)

### D. Partner portal (doc §4) PAR‑01…10

| # | Requirement | Status | Note |
|---|---|---|---|
| PAR‑01 | Registration & accreditation (apply, upload license/ID/authorization, states, private doc vault) | ❌ | We seed agencies directly; no onboarding, no document vault |
| PAR‑02 | Org profile & team (branches, hours, service areas; invite team, roles, last login; accreditation badge + expiry) | 🟡 | Agency exists as data; **no self-service profile editing, no team management** |
| PAR‑03 | Properties / projects / inventory + **CSV import** + periodic availability confirmation | 🟡 | Listings CRUD ✅ · **unit-inventory hierarchy, CSV import, availability re-confirm, copy/archive ❌** |
| PAR‑04 | Review & publish (draft→submit→decision; duplicate check; sensitive-edit re-review) | 🟡 | We have verification; **no publish-approval pipeline** — our listings go live instantly |
| PAR‑05 | Lead tracking (full pipeline states, assign owner, notes, next action + reminders) | 🟡 | Leads + response timer ✅ · **pipeline states, assignment, follow-up reminders ❌** |
| PAR‑06 | Viewings management (calendar, accept/reschedule, assign staff, conversion) | ❌ | Not built |
| PAR‑07 | Analytics & reports (per property/source/period, top performers, export; tenant isolation) | 🟡 | Basic stats scorecard ✅ · **rich analytics + export ❌** |
| PAR‑08 | Subscriptions & paid ads (packages, renew/upgrade, featured, usage/invoices) | ❌ | Not built |
| PAR‑09 | Commissions & extra services (log deal close → review → commission; service requests) | ❌ | Not built |
| PAR‑10 | Support & settings (tickets, import templates, sessions/security) | ❌ | Only login exists |

### E. Admin / central control portal (doc §5) ADM‑01…11

| # | Requirement | Status | Note |
|---|---|---|---|
| ADM‑01 | Dashboard KPIs (users/partners/listings/leads/viewings/revenue; time+geo filters; overdue alerts) | ❌ | |
| ADM‑02 | User & partner management (activate/suspend, deletion requests; approve/reject/suspend partners, doc validity) | ❌ | We only seed |
| ADM‑03 | Listing review & verification (unified checklist; accept/reject/edit/suspend/archive + reason + audit; badge & expiry rules) | 🟡 | **Verification approve/reject ✅** (the one admin thing built); no content review/edit/suspend/archive/duplicate/expiry |
| ADM‑04 | Taxonomies & geography (governorates→districts, types/purposes/features/currencies/units, map bounds — no code) | ❌ | All hardcoded/seeded |
| ADM‑05 | Content / CMS (home sections/banners/featured; manage on behalf of partners; legal texts & consent versions) | ❌ | |
| ADM‑06 | Leads / sales / viewings oversight (distribute, stages, funnel, dedupe, protect outcome) | ❌ | |
| ADM‑07 | Revenue & packages (create packages/prices/discounts; payments/refunds/reports; ad placements/commissions/settlements) | ❌ | |
| ADM‑08 | Notifications & campaigns (templates, multi-channel, bilingual, segment, schedule, metrics) | ❌ | |
| ADM‑09 | Support & complaints (tickets w/ SLA/owner/attachments; temp block, escalate, resolve, log) | ❌ | |
| ADM‑10 | Analytics (supply/demand, partner performance, data quality, revenue; CSV export w/ field permissions) | ❌ | |
| ADM‑11 | Roles / audit / settings (screen+action+data RBAC, stronger admin auth; immutable audit log; system limits) | ❌ | Single admin guard only; no RBAC, no audit log |

### F. Data & operational states (doc §6)

| Area | Status | Note |
|---|---|---|
| 6.1 Property data (identity/pricing/specs/location/media) | ✅ | Most fields present |
| 6.1 Property **state machine** (draft/review/needs-edit/published/rejected/suspended/reserved/sold/rented/expired/archived) | 🟡 | Our enum is only AVAILABLE/SOLD/RENTED — **no draft/review/reserved/expired/archived** |
| 6.2 Project & inventory (project→building/tower→unit type→unit, per-unit price/plan/stock) | 🟡/❌ | Project + listings exist; **unit inventory hierarchy missing** |
| 6.3 Lead | ✅ | Basic (channel, phone, status, response time) |
| 6.3 Viewing | ❌ | |
| 6.3 Commercial transaction (package/promo/commission/service) | ❌ | |
| 6.3 Complaint | ❌ | |

### G. Core workflows (doc §7) WF‑01…10

| # | Workflow | Status |
|---|---|---|
| WF‑01 | User registration | ✅ |
| WF‑02 | Partner accreditation | ❌ |
| WF‑03 | Create → review → publish listing | 🟡 (verification yes; publish-review no — ours publishes instantly) |
| WF‑04 | Search → compare → alert | 🟡 (no compare, no map) |
| WF‑05 | Interest → Lead | ✅ basic (no assignment rules) |
| WF‑06 | Viewing booking | ❌ |
| WF‑07 | Subscription / promotion | ❌ |
| WF‑08 | Complaint / report | ❌ |
| WF‑09 | Deal close → commission | ❌ |
| WF‑10 | Extra-service request | ❌ |

### H. Integrations (doc §8 — no stack imposed)

| Integration | Status | Note |
|---|---|---|
| SMS / OTP (Iraq numbers, rate limit, delivery reports) | ❌ | Dev returns the code — blocked on a provider |
| Maps & geo (map, coords, geo search, geocoding, area bounds) | ❌ | Nothing yet |
| Push (FCM) | ❌ | Deferred |
| In-app notifications | ✅ | Derived inbox (seeker + agent) |
| Email (operational) | ❌ | |
| WhatsApp deep link (prefilled message) | ✅ | |
| Payment gateway | ❌ | D10 open (Qi Card / AsiaHawla / ZainCash class) |
| Secure media storage (thumbnails, compression, access control) | 🟡 | Local disk + sharp→WebP ✅; **S3/CDN + doc access-control ❌** |
| Analytics / monitoring / error reporting | ❌ | |

---

## What we added beyond the doc (➕)

- **Agent companion app** with native camera + GPS **verification capture** and a **leads inbox with an immutable response timer** (reputation signal). The doc keeps the partner side web-only; our native capture makes the verification trust story real.
- **End-to-end verification loop** (capture → admin approve → seal on the buyer app), fully wired.
- **Design-token SSOT**, full **RTL**, **ar↔en i18n**, and a live **m²↔ft² unit switch** (doc only asks for unit *management* in admin).

## Key differences that are decisions, not gaps

1. **Publish model.** Doc = *review-before-publish* (admin gatekeeps every listing and every sensitive edit). Ours = agencies **publish instantly**, with verification as a separate badge. Doc's model = higher trust, more admin workload; ours = faster supply, less friction. **Pick one deliberately.**
2. **C2C listings (MOB‑09).** Doc lets a registered user post one property/month. Ours is an agency-only marketplace. This changes supply growth *and* moderation load.
3. **Developer / mall as partner accounts.** Doc treats them as first-class portal partners with project inventory; we treat them as data. Matters a lot for off-plan / payment-plan selling.

## Blockers carried from our decision log

- **D3** — tracked phone-number provider (reputation / no raw agent phone).
- **D5** — Baghdad gazetteer (needed for map + geo filters).
- **D10** — payment rail (needed for all monetization).
- **SMS/OTP provider** — needed before OTP can go to real users.

---

## Recommended build order (my expert recommendation)

**Phase A — make it usable by real agencies + buyers (trust marketplace MVP)**
1. Partner onboarding & accreditation + document vault (PAR‑01/02, WF‑02, ADM‑02).
2. Listing review-before-publish + duplicate check + sensitive-edit re-review (PAR‑04, ADM‑03, WF‑03) — *after* we decide the publish model.
3. Lead pipeline states + assignment + **viewing (معاينة) booking** (PAR‑05/06, MOB‑08, WF‑05/06).

**Phase B — the control tower**
4. Admin dashboard/KPIs + taxonomy & geography management (ADM‑01/04).
5. Support & complaints (ADM‑09, MOB‑10, WF‑08).
6. RBAC + immutable audit log + admin sub-roles (ADM‑11).
7. CMS for home sections / legal texts (ADM‑05).

**Phase C — discovery & growth**
8. Map search + gazetteer (MOB‑04, D5).
9. Recommendations (MOB‑07), compare (MOB‑06).
10. C2C user-posted listings (MOB‑09) *if* we go that route.
11. Analytics + export (PAR‑07, ADM‑10).

**Phase D — monetization**
12. Packages / subscriptions / quotas, paid ads, commissions, extra services (§2, PAR‑08/09, ADM‑07, WF‑07/09/10) + payment rail (D10).

**Cross-cutting (pre-launch integrations):** SMS/OTP provider, push (FCM), S3/CDN media, email, monitoring.
