# Real Estate Portal — Combined Build Document

**Owner:** NexusPoint — Baghdad, Iraq
**Version:** 0.2 (combined)
**Date:** July 2026
**Purpose:** Single source of truth. Written to be handed to an AI coding agent or a developer with no prior context.

---

# PART I — Build brief

Read this part fully before acting on anything else in this document.

## I.1 What is being built

A two-sided real estate marketplace for the Iraqi market, Baghdad first.

- **Property seekers** search and contact agents. Free. Mobile app + web.
- **Real estate agencies** publish listings and manage leads. Paid, eventually. Web dashboard.
- The platform takes **no commission** and is **not a brokerage**. No buyer/seller money moves through the system.
- Arabic-first, full RTL. English secondary.

The reference model is Property Finder (Dubai), but the actual competitor is Facebook groups, Telegram channels, and the informal broker's phone. See Part IV.

**Product thesis, which every decision should be tested against:**
> The place where Baghdad property listings are structured, current, and findable.

## I.2 Tech stack

| Layer | Choice |
|---|---|
| Frontend (dashboard + web) | Vue 3 (Composition API) + PrimeVue |
| Backend | Node.js |
| Database | PostgreSQL |
| ORM | Prisma |
| Search | Meilisearch or Elasticsearch — see Part III §11.5 |
| Consumer mobile | UNDECIDED — see open question U1 |

## I.3 Document structure

| Part | Contents |
|---|---|
| **I** | This brief — read first |
| **II** | Master platform specification: domain model, features, subsystems, API, phasing |
| **III** | UI/UX specification: design tokens, RTL rules, screens, components |
| **IV** | Market strategy and differentiation |
| **V** | Naming — unresolved |

Parts II and III keep their own internal section numbering. A reference to "§8.3" inside Part II means Part II §8.3. Cross-part references are written explicitly, e.g. "Part III §4.1".

## I.4 Notation — this matters

Every substantive line is tagged:

| Tag | Meaning | What an AI agent should do |
|---|---|---|
| `[REF]` | Observed behaviour from Property Finder | **Do not implement.** Reference only. Must be converted to a `[DECISION]` by a human first |
| `[DECISION]` | A confirmed choice for this product | Implement as written |
| `[ASSUMPTION]` | Provisional, not yet confirmed | Implement, but flag it in your output and list it for review |
| `[OPEN]` | Unresolved | **Stop. Ask the human.** Do not pick an answer and proceed silently |

**If you are an AI agent working from this document: never resolve an `[OPEN]` item on your own initiative.** Several of them are commercial or legal decisions with consequences that are not visible from the code. Surface them and wait.

## I.5 Hard rules — non-negotiable

These are the constraints most likely to be violated by a well-meaning implementation. Violating any of them forces a rewrite later.

1. **Logical CSS properties only.** `margin-inline-start`, never `margin-left`. Applies to all three surfaces. A codebase written with physical properties cannot be mirrored for RTL without a full rewrite.
2. **All numbers, prices, phone numbers, and reference codes wrapped in `<bdi>`.** Prices rendering backwards inside Arabic text is the fastest way to destroy user trust.
3. **`Listing.owner_phone` and `Listing.owner_name` are never returned by any public endpoint.** Enforce at the serializer layer, not the query layer.
4. **The credit wallet is an append-only ledger.** Balance is derived, never a mutable column.
5. **`Lead.response_time_seconds` is computed and immutable.** It feeds the reputation system and must not be editable by agencies.
6. **Agent phone numbers are never printed on listings.** All contact routes through tracked channels. See Part II §6.3 — this is what makes the reputation system possible.
7. **Brass (`#B98A2E`) is used for verification only.** Never for CTAs, promos, or headers.
8. **Never ship an original uploaded image.** Resize, convert, serve via CDN.
9. **Arabic body text minimum 15px.**
10. **No bulk delete, no bulk export** in the agency dashboard.

## I.6 Build order

Do not reorder. Each step depends on the one before it.

```
1.  Prisma schema + migrations              (Part II §5)
2.  Auth + roles + multi-tenancy            (Part II §3)
3.  Location gazetteer + seed data          (Part II §4.4)  ← BLOCKED, see I.7
4.  Listing CRUD + media pipeline           (Part II §7.1.1)
5.  Design tokens + PrimeVue preset         (Part III §3)
6.  Agency dashboard: listings module       (Part III §8)
7.  Search index + public search API        (Part III §11.5)
8.  Seeker web: results + listing detail    (Part III §7)
9.  Lead capture + three channels           (Part II §6.3)  ← BLOCKED, see I.7
10. Lead inbox in dashboard
11. Listing quality score                   (Part II §8.4)
12. Back office: moderation + verification  (Part II §2)
13. Credit ledger + manual admin top-up     (Part II §9)
14. Seeker mobile app                       ← BLOCKED on U1
```

**Phase 1 explicitly excludes:** agent badge program, off-plan projects, partner API, valuations, price index, community guides, credit optimizer, drive-time search.

**But capture the data they need from day one** — response timestamps, quality scores, ratings. Phase 2 cannot backfill history that was never recorded.

## I.7 Blocking decisions

Work cannot proceed past the indicated step until these are answered by a human.

| # | Question | Blocks |
|---|---|---|
| **D3** | Tracked phone number provider in Iraq. If unavailable, Part II §8 must be redesigned around WhatsApp and in-app messaging only | Build step 9 |
| **D5** | Baghdad gazetteer data source — governorate → city → district → mahalla | Build step 3 |
| **D2** | Are independent brokers (دلال) allowed as a user type? | Role model, step 2 |
| **U1** | Consumer mobile: native / Flutter / Capacitor? | Build step 14 |
| **D1/V** | Product name | Branding only, not code |

D3 is the most consequential. It determines whether the reputation system described in Part II §8 is buildable at all.

## I.8 Working conventions for an AI agent

- Ask before introducing a dependency not listed in I.2.
- Write migrations, never edit the database directly.
- Every model gets `created_at`, `updated_at`, and soft-delete where destructive.
- Seed data must be real Baghdad district names, not lorem ipsum — Part III §4.1 explains why.
- Test RTL and LTR on every screen before considering it done.
- When a spec line and an existing implementation disagree, the spec wins — report the discrepancy rather than silently conforming to the code.

---

# PART II — Master platform specification

---

## 0. How to use this document

This is the single source of truth for the product. It is written so that it can be handed to a developer, a designer, or an AI assistant with no prior context and be fully understood on its own.

**Notation used throughout:**

| Tag | Meaning |
|---|---|
| `[REF]` | Observed behaviour from Property Finder (Dubai). Reference material, not a commitment. |
| `[DECISION]` | A choice we have made for our product. |
| `[ASSUMPTION]` | A choice made provisionally in the absence of confirmation. Must be reviewed. |
| `[OPEN]` | Unresolved. Needs a decision before the relevant module is built. |

**Rule:** nothing gets coded from a `[REF]` line alone. A `[REF]` must be converted to a `[DECISION]` first.

---

## 1. Product overview

### 1.1 One-line definition

A two-sided real estate marketplace: property seekers search and contact agents for free; real estate agencies pay to publish listings and buy visibility.

### 1.2 What it is not

- Not a brokerage. The platform does not represent buyers or sellers.
- Not a transaction platform. No commission is taken on any deal.
- Not a CRM sold as a standalone product (though the agency dashboard contains CRM functions).

This matters architecturally: **there is no money flowing between buyer and seller through our system.** The only money flowing is agency → platform, as subscription and credits. This removes an enormous amount of regulatory and escrow complexity.

### 1.3 Revenue model `[DECISION]`

| Stream | Description |
|---|---|
| Subscription | Agency pays a recurring fee for a seat/plan tier. Grants a base quota of listing credits. |
| Credits | Consumed to publish a listing and to upgrade its visibility. Purchasable in packs. |
| Visibility upgrades | Featured / Premium placement, consuming credits. |
| Developer accounts | Separate plan for property developers publishing off-plan projects. Phase 2. |

**No consumer-side revenue in v1.** No paid seeker features, no ads.

---

## 2. Surfaces

The system is **three distinct front-end surfaces on one backend**. This must be clear from day one because they have different users, different auth, and different release cycles.

| # | Surface | Users | Platform | Priority |
|---|---|---|---|---|
| **S1** | Seeker app | Property seekers | iOS + Android (mobile) | P0 |
| **S2** | Seeker web | Property seekers | Responsive web, SEO-critical | P0 |
| **S3** | Agency dashboard | Agents, agency admins | Web (desktop-first) + companion mobile app | P0 web / P2 mobile |
| **S4** | Platform back office | Our internal staff | Web, internal only | P0 |

`[DECISION]` S1 and S2 share the same public API and the same content. S2 is not a stripped-down version of S1 — it is the primary SEO surface and must render listing pages server-side.

`[DECISION]` S4 is not optional and is not "phase 2". Moderation, verification review, and credit adjustment cannot be done through the agency dashboard. Building the marketplace without the back office means the platform cannot be operated.

`[REF]` Property Finder's agency dashboard is called **PF Expert**, available as web plus a companion mobile app for agents on the move. The mobile app carries the same lead, listing, and performance features as desktop, not a reduced set.

---

## 3. Actors and roles

### 3.1 Role hierarchy

```
Platform
├── Platform Admin        — full access, all tenants
├── Platform Moderator    — listing/verification review only
└── Support Agent         — read-only + ticket actions

Agency (tenant)
├── Agency Owner          — billing, plans, credits, all users
├── Agency Admin          — users, listings, leads, all branches
├── Branch Manager        — one branch: its users, listings, leads
└── Agent                 — own listings, own leads, own performance

Public
├── Registered Seeker     — saved searches, favourites, alerts
└── Anonymous Seeker      — browse and contact, no account
```

`[DECISION]` Anonymous seekers can contact agents. Forcing registration before contact kills lead volume, and lead volume is the product we sell.

`[DECISION]` Multi-tenancy is at the **Agency** level. An agent belongs to exactly one agency. If an agent moves agency, that is a new agent record association — listings do not follow them.

`[OPEN]` Do we support independent agents with no agency? In Iraq the informal broker (دلال) is a large share of the market. Excluding them may kill supply; including them weakens the trust model. See §12.

---

## 4. Market assumptions — Iraq `[ASSUMPTION]`

This section isolates everything that is Iraq-specific. If the target market changes, this is the only section that must be rewritten.

### 4.1 Language and localisation

- **Primary language:** Arabic, full RTL.
- **Secondary:** English. Kurdish `[OPEN]` — required for Erbil/Sulaymaniyah expansion.
- All listing content is bilingual-capable: title and description stored per-locale.
- Numerals: Arabic-Indic vs Western digits — `[OPEN]`, decide per-locale display.
- Currency: **IQD primary, USD secondary.** Real estate in Iraq is frequently priced in USD. Both must be first-class, with a stored exchange rate at time of listing, not a live conversion.

### 4.2 The verification problem — the single biggest design constraint

`[REF]` Property Finder's trust model rests on integration with the **Dubai Land Department**. Every Dubai listing carries a DLD/RERA permit number. Verification is ultimately backed by a government registry.

**Iraq has no equivalent public registry API.** The property registration system (دائرة التسجيل العقاري) is not digitally accessible. Therefore we cannot verify ownership programmatically.

Substitute mechanism `[DECISION]` — a layered approach:

| Layer | What is verified | How |
|---|---|---|
| L1 — Agency verification | The agency legally exists | Commercial registration certificate uploaded, reviewed manually by platform moderator |
| L2 — Agent verification | The person works for that agency | National ID + agency letter, reviewed manually |
| L3 — Listing authenticity | The property exists and the agent has visited it | Geo-tagged, timestamped photos captured in-app at the property location. Cannot be uploaded from gallery. |
| L4 — Availability | The property is still on the market | Periodic re-confirmation prompt + seeker reporting. See §8.3 |

L3 is modelled on Bayut's TruCheck approach rather than Property Finder's registry approach, because it does not depend on any external authority.

`[DECISION]` The verified badge is earned per-listing, not per-agency, and it expires.

### 4.3 Payments

`[OPEN]` Agency payment rails. Candidates: Qi Card, ZainCash, FastPay, direct bank transfer, cash collection. Given B2B invoicing with a small number of agency customers, **manual invoice + bank transfer + admin credit top-up is acceptable for v1** and removes payment gateway integration from the critical path.

### 4.4 Address and geography

- No reliable street addressing in most of Iraq. Location must be **map-pin-first**, not address-first.
- Hierarchy: Governorate → City → District (منطقة) → Locality/Mahalla (محلة) → Street/Zuqaq `[DECISION]`
- We must seed and own our own gazetteer of Baghdad districts. This is a data acquisition task, not a coding task, and it is on the critical path.

### 4.5 Property types local to the market

Beyond apartment/villa, the taxonomy must include: دار (house on plot), شقة, قطعة أرض (land), عمارة (whole building), محل تجاري (shop), مكتب, مخزن, مزرعة, بيت شعبي. Land is a major category in Iraq and needs its own field set (area in donum/meter, frontage, zoning).

---

## 5. Domain model

Core entities. Field lists are indicative, not exhaustive — enough to reason about relationships.

### 5.1 Entity list

```
Agency
Branch
User            (polymorphic: platform staff | agency user | seeker)
Agent           (profile extension of User)
Listing
ListingMedia
ListingVerification
Location        (gazetteer node)
Project         (off-plan development)
Developer
Lead
LeadActivity
Conversation
Subscription
Plan
CreditWallet
CreditTransaction
VisibilityUpgrade
QualityScore    (computed, per listing)
AgentScore      (computed, per agent)
Rating          (seeker → agent)
Report          (seeker/agent → listing)
SavedSearch
Favourite
Notification
AuditLog
```

### 5.2 Key entities in detail

**Agency**
```
id, name_ar, name_en, slug, logo, cover
commercial_reg_number, verification_status, verified_at
governorate, address, map_point
phone, whatsapp, email, website
plan_id, subscription_status, subscription_expires_at
credit_wallet_id
created_at, status (active|suspended|pending)
```

**Listing** — the central entity
```
id, reference_code (human-readable, agency-scoped)
agency_id, branch_id, agent_id
purpose            (sale | rent)
completion_status  (ready | off_plan)
market             (primary | secondary)
property_type      (see §4.5)
title_ar, title_en, description_ar, description_en
price_amount, price_currency, price_period (for rent: monthly|yearly)
price_is_negotiable
area_size, area_unit (m2 | donum)
bedrooms, bathrooms, floor_number, total_floors, furnishing
amenities[]        (many-to-many)
location_id, map_point (lat/lng), location_precision
owner_name, owner_phone   -- INTERNAL, never public. See §11.2
status             (draft | pending_review | live | paused | expired | rejected | removed)
verification_status, verified_at, verification_expires_at
quality_score      (computed)
published_at, expires_at
credits_consumed
created_at, updated_at
```

`[DECISION]` Owner contact details live **on the listing record**, private, never exposed through any public API. `[REF]` Property Finder moved owner details into the listing itself rather than a separate section, for exactly this reason.

**Lead** — the product we sell
```
id, listing_id, agency_id, agent_id
channel            (call | whatsapp | email | in_app_message | form)
seeker_id (nullable — anonymous allowed)
seeker_name, seeker_phone, seeker_email
message
status             (new | contacted | qualified | viewing_scheduled | negotiating | won | lost | unattended)
first_response_at, response_time_seconds
assigned_at, assigned_to
call_recording_url, call_duration
created_at
```

`[DECISION]` `response_time_seconds` is computed and immutable. It is the input to the agent reputation system and must not be editable by the agency.

**CreditTransaction**
```
id, wallet_id, agency_id
type       (purchase | listing_publish | listing_update | upgrade | refund | admin_adjustment | expiry)
amount     (signed integer)
balance_after
reference_type, reference_id   (e.g. listing_id)
performed_by_user_id
note
created_at
```

`[DECISION]` The credit wallet is an **append-only ledger**. Balance is derived, never stored as a mutable field. Every debit must trace to an artefact.

---

## 6. Surface S1/S2 — Seeker app and web

### 6.1 Screen inventory

| Screen | Notes |
|---|---|
| Home / discovery | Search entry, saved searches, featured communities, recent listings |
| Search results | List view + map view toggle, sticky filter bar |
| Map search | Cluster pins, draw-area search |
| Listing detail | Gallery, specs, map, agent card, CTAs |
| Agent profile | Badge, listings, rating, response stats |
| Agency profile | Branches, agent roster, listings |
| Project detail (off-plan) | Phase 2. Unit types, payment plan, developer |
| Saved searches | With alert toggle per search |
| Favourites | |
| My enquiries | Only for registered seekers |
| Community guide | Phase 2. Price trends, amenities, schools |
| Auth | Phone OTP primary |
| Settings | Language, currency, notifications |

### 6.2 Search filters `[DECISION]`

Core set: purpose (sale/rent), property type, price range (with currency), bedrooms, bathrooms, area size, location (multi-select from gazetteer), completion status, furnishing, amenities, keyword.

Sort: relevance (default), newest, price asc/desc, area.

`[REF]` Property Finder offers **drive-time search** — find properties within N minutes of one or two chosen points, such as workplace or a school. `[OPEN]` Attractive, but requires a routing engine and reliable traffic data. Iraq traffic data quality is questionable. Defer to Phase 3, evaluate OSRM self-hosted.

`[DECISION]` Default sort is **relevance**, and relevance is where the reputation system pays out — see §8.

### 6.3 Contact CTAs — three distinct channels

`[REF]` Property Finder tracks Call, WhatsApp, and Email as separate lead types with separate reporting.

`[DECISION]` We implement three, all instrumented:

1. **Call** — routed through a tracked/masked number, never the agent's raw number.
2. **WhatsApp** — via WhatsApp Business API, so the conversation is observable for response-time scoring.
3. **In-app message / form** — email fallback.

**This is non-negotiable and it is the reason the reputation system can exist.** If the agent's raw phone number is printed on the listing, we cannot measure response time, we cannot measure response rate, and the entire trust layer collapses. See §8.1.

`[OPEN]` Tracked-number provisioning in Iraq. Which carrier or VoIP provider can supply a pool of DIDs with call-detail records? This is a procurement question and it is on the critical path for the reputation system.

### 6.4 Alerts

Saved search → push/WhatsApp notification on new matching listing. Frequency capped, digest option.

---

## 7. Surface S3 — Agency dashboard

Every agency gets an isolated tenant workspace.

### 7.1 Modules

**7.1.1 Listings management**

`[REF]` Property Finder's grid view surfaces: leads count, quality score, location, publish date, action-needed flag, and Featured/Premium status. The list view adds impressions, clicks, CTR, and a breakdown of the quality score.

`[DECISION]` We mirror this. Listing table columns: reference, thumbnail, title, purpose, price, location, status, quality score, leads, views, action needed, published date.

- Create / edit listing wizard with live preview
- Draft state, toggle between drafts and live
- Bulk actions: pause, resume, extend `[DECISION]` — **no bulk delete, no bulk export.** `[REF]` Property Finder deliberately removed both to prevent catastrophic accidental loss. We adopt the same restriction.
- Media manager: images, floor plans, video tour URL, 3D tour URL
- Automatic watermarking with agency logo, configurable
- Assignment of listings between agents
- Activity log embedded per listing, not in a separate global screen
- `[REF]` Property Finder propagates listing changes live within ~30 minutes. `[DECISION]` We target under 5 minutes; there is no reason to be slower.

**7.1.2 Lead management**

- Unified inbox across all three channels
- Filter by: status, channel, agent, listing, date, unattended
- Assignment and reassignment, with round-robin option
- SLA timer visible per lead, escalation when breached
- Call recordings attached to call leads
- Lead status pipeline (see Lead.status in §5.2), Kanban view
- Notes and follow-up reminders per lead

**7.1.3 Credits and billing**

- Wallet balance, ledger view
- Purchase credit packs
- Per-listing consumption breakdown
- `[REF]` Property Finder charges a credit per listing update under a scheme called "PF Flex", and offers refund requests through the platform. `[OPEN]` Do we charge for updates? It suppresses listing quality maintenance, which conflicts with our trust goals. Recommend **no charge for updates in v1.**
- Credit allocation from agency pool down to individual agents, with per-agent caps
- Invoice history

**7.1.4 Performance analytics**

`[REF]` Property Finder's headline metric is **LPL — Leads Per Listing**, benchmarked against the top 5 competing agencies in the same community, presented as above-average / average / below-average, updated daily with up to 12 months of history.

`[DECISION]` We adopt LPL as the north-star agency metric and the competitive benchmark presentation. It is the mechanism that drives credit spend: an agency that sees itself below benchmark buys visibility.

Metrics to expose: impressions, clicks, CTR, leads, LPL, response rate, average response time, quality score average, credits consumed, conversion to viewing.

**7.1.5 Agent performance**

Per-agent scorecard, see §8.2.

**7.1.6 Administration**

- Users and roles, invite flow
- Branches
- Company public profile
- Watermark settings
- Multi-factor authentication `[REF]` — offered on PF Expert
- Audit log

### 7.2 Companion mobile app for agents `[REF]`

Property Finder ships a full agent mobile app with lead reporting, listing management, and score visibility — same power as desktop.

`[DECISION]` Phase 2, but **the L3 verification photo capture (§4.2) must be mobile**, since it requires on-site geo-tagged capture. So a minimal agent mobile app is required earlier than a full one: capture + leads notification only.

---

## 8. Core subsystem — Trust and reputation

This is the most important part of the document. It is what makes a portal defensible, and it is the part that is usually skipped and then bolted on badly.

### 8.1 Why it exists

The failure mode of every regional property portal is fake and stale listings: attractive prices that do not exist, used as bait. Seekers lose trust, traffic dies, agencies stop paying. The reputation system is the immune response.

### 8.2 Agent scoring

`[REF]` Property Finder computes **Agent Performance** from four inputs: responsiveness, listing quality, transaction history, and customer feedback. It is expressed as a 0–100% bar; roughly 65%+ earns the SuperAgent badge, and the top 10% receive a distinct golden-star marker. The whole system is automated, refreshed on a monthly cycle (earlier weekly, every Wednesday), and powered by an internal data platform they call ADA.

Their published qualification criteria: verified profile, minimum 5 active listings, average listing quality score above 85%, fast response times, an approved transaction within the last 90 days, and a customer rating of 4.0 or higher.

`[DECISION]` We implement an equivalent, named `[OPEN]` (Arabic-friendly name needed — "وكيل موثّق" / "الوكيل المميّز").

Our composite, with proposed weights `[ASSUMPTION]`:

| Input | Weight | Source |
|---|---|---|
| Response rate (% leads answered) | 30% | Lead records |
| Response time (median, first response) | 25% | Lead records |
| Listing quality score (average) | 25% | Computed, §8.4 |
| Seeker rating | 15% | Rating entity |
| Transaction/deal confirmation | 5% | Self-declared, verified sample |

Transaction weight is low because we have no registry to verify against — the opposite of Dubai.

**Reward:** ranking boost in default relevance sort, badge on listing card and agent profile, position in agent directory.

`[DECISION]` The score must be **visible to the agent with a breakdown**, showing exactly which input is dragging them down. A score that cannot be diagnosed cannot be improved, and an unimprovable score generates support tickets instead of behaviour change.

### 8.3 Listing enforcement — the action tracker

`[REF]` Property Finder auto-flags listings on three grounds: unrealistic price ("price realism"), reported-as-unavailable by a seeker or a competing agent and verified, and duplicate listings across the same or different agents. The agent must act within a deadline or the listing is auto-removed, which then damages their badge eligibility. A verified unavailability report can strip the badge within 24 hours.

`[DECISION]` We implement all three flags:

| Flag | Detection |
|---|---|
| Price realism | Statistical outlier vs district + type + area median. Threshold configurable. |
| Reported unavailable | Seeker report, or competitor report, then platform verification |
| Duplicate | Fuzzy match on map point + area + type + price across all agencies |

Flow: flag raised → agent notified with a deadline (48h `[ASSUMPTION]`) → agent confirms, corrects, or disputes → no action = auto-removal + reputation penalty.

`[DECISION]` Competitor reporting is allowed. Agencies police each other far more effectively than we can, and their incentive is aligned. It requires an abuse-of-reporting counter-measure: false reports damage the reporter.

### 8.4 Listing quality score

Computed per listing, 0–100. Inputs `[DECISION]`:

- Photo count and resolution (weighted heavily)
- Floor plan present
- Description length and completeness, no ALL-CAPS, no phone numbers embedded
- All structured fields populated (bedrooms, bathrooms, area, amenities)
- Location precision (exact pin vs district-level)
- Verification status
- Freshness (days since last confirmation)

Shown to the agent during listing creation as a live meter with specific improvement suggestions. This turns quality enforcement into a game rather than a rule.

### 8.5 Rating integrity

`[REF]` Property Finder only prompts a seeker for feedback if they created a lead **and** contacted three different agents.

`[DECISION]` Adopt this. It is an elegant solution to two problems at once: it filters out seekers with no basis for comparison, and it makes rating manipulation expensive, because a fake rating requires fabricating contact with three agencies.

Additional: ratings only from leads with a verified phone number; one rating per seeker per agent per 90 days.

---

## 9. Core subsystem — Credit economy

### 9.1 Model

```
Plan (tier) → monthly credit allocation → Agency CreditWallet
                                              ↓
                        publish listing  → debit N credits
                        upgrade listing  → debit M credits
                        expiry           → debit on rollover rules
```

`[DECISION]` Credits are consumed on **publish**, not on create. Drafts are free.

`[DECISION]` Credit cost varies by listing tier:

| Tier | Effect | Relative cost |
|---|---|---|
| Standard | Normal ranking | 1× |
| Featured | Boosted in results, badge | 3× `[ASSUMPTION]` |
| Premium | Top-of-results slot, larger card | 8× `[ASSUMPTION]` |

`[OPEN]` Credit expiry and rollover policy. Rollover is friendlier; expiry drives urgency and revenue. Decide with commercial input.

### 9.2 Credit Optimizer `[REF]`

Property Finder offers an AI recommendation engine that reads listing performance and market activity to suggest which listings deserve additional visibility spend, removing guesswork from promotional decisions.

`[DECISION]` Phase 3. But note the design intent: **it is a revenue tool disguised as an advisory tool.** A simple rules-based version (high impressions, low leads, competitive district → recommend upgrade) captures most of the value without any ML.

---

## 10. API surface

`[DECISION]` Three API groups, separately versioned and separately authenticated:

| Group | Consumer | Auth |
|---|---|---|
| `/api/public/v1` | Seeker app + web | Anonymous, optional seeker token |
| `/api/agency/v1` | Agency dashboard | Agency user JWT, tenant-scoped |
| `/api/admin/v1` | Back office | Staff JWT, role-gated |
| `/api/partner/v1` | Agency system integration | API key per agency |

### 10.1 Partner API `[REF]`

Property Finder exposes an Enterprise API covering listings, leads, users, and agent badge status, and is actively deprecating its legacy XML feed. Listing verification is not yet available through the API.

`[DECISION]` Large agencies already run their own CRM and will not double-enter listings. A partner API for **listing push + lead pull** is required to win any agency above ~20 agents. Phase 2, but the data model must not make it impossible — meaning: stable external IDs on Listing and Lead from day one.

`[DECISION]` Provide a sandbox tenant with pre-loaded credits for integration testing. `[REF]` Property Finder does exactly this.

---

## 11. Non-functional requirements

### 11.1 Localisation

- Full RTL layout across all three surfaces, including the dashboard. **The agency dashboard in Arabic RTL is not an afterthought** — agency staff are Arabic-first.
- Locale-aware number, date, and currency formatting
- Font stack: Tajawal / Cairo for UI, with English fallback
- All user-generated content stored per-locale where bilingual

### 11.2 Privacy and data protection

- Owner contact data (`Listing.owner_phone`) is never returned by any public endpoint. Enforce at the serializer level, not the query level.
- Seeker phone numbers are visible only to the agent who received the lead, and to agency admins.
- Call recordings require disclosed consent at call start.
- `[OPEN]` Iraqi data residency requirements — needs legal review.

### 11.3 Performance

- Listing search P95 under 300ms
- Listing detail page (web) server-rendered, LCP under 2.5s on 3G
- Image delivery via CDN with responsive variants; original never served

### 11.4 SEO (S2 only)

Server-side rendering, structured data (schema.org RealEstateListing), per-district and per-type landing pages, canonical URL strategy, Arabic and English URL slugs. **This is a primary acquisition channel and cannot be retrofitted.**

### 11.5 Search infrastructure

`[DECISION]` Dedicated search index (Meilisearch or Elasticsearch) — not raw SQL. Requirements: geo queries, faceted filters, Arabic text analysis with normalisation of alef/hamza/taa marbuta variants, typo tolerance. Arabic tokenisation quality should drive the engine choice.

---

## 12. Open decisions register

Consolidated list of everything unresolved. Nothing here blocks writing the spec; several block writing code.

| # | Question | Blocks | Priority |
|---|---|---|---|
| D1 | Product name and branding | Everything cosmetic | High |
| D2 | Independent agents (دلال) — allowed or not? | Role model, trust model | **Critical** |
| D3 | Tracked phone number provider in Iraq | Entire reputation system | **Critical** |
| D4 | WhatsApp Business API access and cost | Lead channel #2 | High |
| D5 | Baghdad gazetteer data source | Search, listings | **Critical** |
| D6 | Credit pricing and plan tiers | Billing module | High |
| D7 | Charge for listing updates? (recommend no) | Credit rules | Medium |
| D8 | Credit rollover vs expiry | Credit rules | Medium |
| D9 | Kurdish language support | i18n scope | Medium |
| D10 | Payment rail for agencies | Billing | Medium |
| D11 | Drive-time search feasibility | Search features | Low |
| D12 | Data residency legal position | Hosting | Medium |

**D2 and D3 deserve special attention.** D3 in particular: if tracked numbers cannot be procured in Iraq, §8 must be redesigned around WhatsApp and in-app messaging only, and call leads become unmeasurable. That is a significant architectural fork and it should be resolved before the lead module is designed in detail.

---

## 13. Phasing

### Phase 1 — MVP (marketplace works)
Seeker web + seeker mobile, agency dashboard (listings, leads, users), back office (moderation, verification review, credit adjustment), manual billing, search, three lead channels, listing quality score.

**Explicitly excluded from MVP:** agent badge program, off-plan projects, partner API, valuations, price index, community guides, credit optimizer.

### Phase 2 — Trust and scale
Agent scoring and badge, listing action tracker, seeker ratings, agent mobile app, partner API, self-serve credit purchase.

### Phase 3 — Data products
Off-plan projects and developer accounts, price index, valuation tool, community guides, credit optimizer, drive-time search.

`[DECISION]` The badge program is Phase 2, not Phase 1 — it requires a population of agents and leads before it produces meaningful scores. Launching it with 10 agents is meaningless. But **the data it depends on (response timestamps, quality scores, ratings) must be captured from day one of Phase 1**, or Phase 2 starts with no history.

---

## 14. Reference notes — Property Finder observed behaviour

Retained for comparison. All `[REF]`.

- Founded 2005 Dubai as a print classified, moved online 2006. Operates UAE, Saudi Arabia, Egypt, Qatar, Bahrain. Introduced Verified Listings 2015 and the official Dubai sale price index "Mo'asher" in 2019.
- Consumer app: 350,000+ listings, filters spanning location/budget/lifestyle, community and school comparison, historical transaction data, automated valuation with forward-looking estimates and rent-vs-sell comparison, and a rent-now-pay-monthly product with in-app income verification and tenancy management.
- Agent platform "PF Expert": listing management with live preview and AI-assisted titles/descriptions, unified lead view, performance analytics, credit management, MFA, role-based access, and portal cross-linking.
- Note: **TruCheck is Bayut's verification badge, not Property Finder's.** Bayut requires agents to visit the property and upload timestamped geo-tagged photos. Property Finder's own trust layer is Verified Listings plus the quality score plus the agent badge.

---

## Appendix A — Terminology

| English | Arabic | Note |
|---|---|---|
| Listing | إعلان / عقار معروض | |
| Agency | مكتب عقاري | |
| Agent | وكيل عقاري | |
| Lead | استفسار / عميل محتمل | |
| Credit | رصيد | |
| Verified | موثّق | |
| Off-plan | على الخارطة | |
| District | منطقة | |
| Locality | محلة | |

---

*End of part*

---

# PART III — UI/UX specification


---

## 1. Order of work — how to actually do this

Design in this order. Skipping a step forces rework of every step below it.

| # | Step | Output | Why it comes here |
|---|---|---|---|
| 1 | Information architecture | Sitemap + screen inventory | You cannot design a screen before you know what screens exist |
| 2 | User flows | 6 critical flows, as flowcharts | Reveals missing screens |
| 3 | Low-fidelity wireframes | Grey boxes, real content, no colour | Forces layout decisions without aesthetic distraction |
| 4 | Design tokens | Colour, type, spacing, radius, elevation | The vocabulary everything else is built from |
| 5 | Component library | Figma components → PrimeVue theme | Build once, use everywhere |
| 6 | High-fidelity key screens | 8–10 screens, Arabic + English | Enough to prove the system, not every screen |
| 7 | Prototype | Clickable, 2 flows | For testing with real agents before code |
| 8 | Handoff | Tokens as CSS variables + Figma | Feed straight into PrimeVue |

`[DECISION]` **Wireframe in Arabic, not English.** If you wireframe in English and translate later, every layout breaks — Arabic runs ~25% shorter than English in character count but taller in line height, and mirroring reveals alignment problems that do not exist in LTR. Designing Arabic-first and adapting to English is far cheaper than the reverse.

`[DECISION]` **Test the dashboard with real agents before writing dashboard code.** Consumer UI failures cost you traffic; dashboard UI failures cost you the customer who pays. Sit with three Baghdad agents and watch them publish a listing on a clickable prototype.

---

## 2. This is two products, not one

The most common mistake here is applying one design language to both surfaces. They have opposite jobs.

| | Seeker app / web | Agency dashboard |
|---|---|---|
| Emotional register | Aspirational, calm, image-led | Utilitarian, dense, fast |
| Session length | 3–8 min, browsing | 2–6 hours, working |
| Information density | Low. One thing at a time | High. Maximum data per screen |
| Hero element | Photography | Numbers and status |
| Whitespace | Generous | Tight |
| Device | Mobile, one hand, outdoors | Desktop, mouse, office |
| Failure mode if wrong | Feels cheap → no trust | Feels slow → agent stops publishing |

`[DECISION]` **Shared tokens, different densities.** Same colour palette, same typefaces, same radius scale — but two spacing scales. The dashboard uses roughly 60% of the consumer spacing values. This keeps the brand coherent without making the dashboard feel like a marketing site.

---

## 3. Design direction

### 3.1 The thesis

The product's core promise is **"this listing is real."** Everything visual should serve that promise. That means the design language should feel *documented and verified*, not *glossy and promotional* — because glossy is exactly what fake listings look like.

Practical consequence: restrained colour, generous photography, and a single strong visual device reserved for verification. No gradients, no glass effects, no decorative illustration.

### 3.2 Palette `[DECISION]`

Grounded in Baghdad's own building materials rather than generic real-estate blue: the yellow-cream Baghdadi brick, the deep teal-green traditionally painted on shanasheel woodwork and door frames, and brass hardware.

| Token | Hex | Role |
|---|---|---|
| `--ink` | `#11201E` | Primary text, headers. Near-black with a green undertone, not pure grey |
| `--petrol` | `#0E6A63` | Primary brand. Buttons, links, active states |
| `--petrol-deep` | `#084A45` | Pressed states, dark surfaces |
| `--brass` | `#B98A2E` | **Verification only.** Nothing else uses this colour |
| `--paper` | `#F4F6F5` | App background. Cool off-white, faint green tint |
| `--surface` | `#FFFFFF` | Cards |
| `--line` | `#DFE5E3` | Borders, dividers |
| `--slate` | `#5D6E6B` | Secondary text |
| `--flag` | `#B3372C` | Errors, listing flags, price-realism warnings |
| `--gain` | `#2E7D53` | Positive deltas in dashboard metrics only |

**The brass rule is the discipline that makes the system work.** If brass appears on a promotion badge, a CTA, or a section header, the verified badge stops meaning anything. One colour, one meaning.

`[DECISION]` Deliberately avoided: the cream-plus-terracotta palette that every property app in the region uses, and the navy-plus-gold "luxury real estate" cliché. Both read as generic.

### 3.3 Typography `[DECISION]`

| Role | Family | Notes |
|---|---|---|
| Display | **Readex Pro** | Arabic + Latin in one variable family. Used at 600–700 weight, sparingly: page titles, prices |
| UI / body | **IBM Plex Sans Arabic** | Excellent Arabic letterforms, wide weight range, pairs with Plex Sans for Latin |
| Data / tabular | **IBM Plex Mono** | Dashboard tables and numeric columns only. Tabular figures |

Both families are open-licensed and available on Google Fonts — no licensing cost, and self-hostable, which matters for load performance in Iraq.

`[DECISION]` Not Tajawal or Cairo. Both are competent and both are what every Arabic interface in the region already uses. The brief is a product that must look more credible than its competitors; using their exact type stack works against that.

**Type scale** (consumer, mobile base):

```
display-l   32 / 40   700
display-s   24 / 32   700
title       20 / 28   600
body-l      17 / 26   400
body        15 / 24   400
caption     13 / 20   400
micro       11 / 16   500   uppercase Latin only, never Arabic
```

Dashboard scale is the same values minus 2px at each step, with line-heights tightened by 2px.

`[DECISION]` Arabic minimum body size is **15px, not 14px.** Arabic diacritics and letterforms need more vertical room; 14px Arabic on a mid-range Android screen is genuinely hard to read.

### 3.4 Signature element — the verification seal

The one memorable device. Rather than a generic blue checkmark, verification is marked with a **stamp**: a circular seal with a subtle rotation offset, brass on paper, referencing the physical stamps on Iraqi property documents (الطابو).

It appears in three sizes: on listing cards (small, corner), on listing detail (large, near the price), and on the agent profile.

Why it earns its place: it is the product's entire value proposition rendered as one recognisable mark, and it is culturally specific in a way a checkmark is not. `[OPEN]` Needs a real designer to execute — a badly drawn seal looks worse than a checkmark.

### 3.5 Geometry

```
radius-s    6px    inputs, chips
radius-m    12px   cards
radius-l    20px   sheets, modals
radius-full        avatars, the seal
```

Elevation: two levels only. `shadow-card` (0 1px 3px rgba(17,32,30,0.08)) and `shadow-float` (0 8px 24px rgba(17,32,30,0.12)). Anything more reads as decoration.

---

## 4. RTL — the section that gets skipped and then costs three weeks

This is the highest-risk area of the whole UI. Treat it as engineering, not styling.

### 4.1 Rules `[DECISION]`

1. **Use logical CSS properties everywhere.** `margin-inline-start`, not `margin-left`. `padding-inline-end`, `inset-inline-start`, `border-inline-start`. A codebase written with physical properties cannot be mirrored without a full rewrite.
2. **`dir="rtl"` on `<html>`, one source of truth.** Never mix directions per-component.
3. **Icons that indicate direction must mirror**: back arrow, next/previous, chevrons in breadcrumbs, progress arrows, send. Icons that must **not** mirror: clock, checkmark, play, magnifier, logos, phone, WhatsApp, camera, map pin.
4. **Numbers and prices stay LTR** inside RTL text. Wrap them: `<bdi>`. This includes phone numbers, reference codes, areas, and dates. Getting this wrong produces prices that read backwards, which destroys credibility instantly.
5. **Mixed Arabic/Latin strings need `<bdi>` or `unicode-bidi: isolate`.** Listing titles will contain both ("شقة في Beverly Hills بغداد"). Without isolation the rendering scrambles.
6. **Charts do not automatically mirror.** Decide per chart: time-series axes should still run left-to-right `[DECISION]`, because the convention is stronger than the language direction and mirroring them confuses users. Bar charts and funnels should mirror.
7. **Swipe gestures reverse.** Swipe-to-delete, carousel direction, and back-swipe all flip in RTL.
8. **Test with the longest realistic Arabic string, not lorem ipsum.** Use real Baghdad district names — "الكرادة الشرقية", "حي الجامعة" — they are longer than test data.

### 4.2 English mode

`[DECISION]` English is a full LTR mirror, not an RTL layout with English text. Language switch triggers a direction change, not just a string swap.

---

## 5. PrimeVue implementation `[DECISION]`

Given the Vue 3 + PrimeVue stack:

- Build a **custom PrimeVue preset** rather than restyling components ad hoc. PrimeVue's design-token architecture maps cleanly onto §3 — define the palette and type scale once as primitive tokens, then semantic tokens, then component tokens.
- PrimeVue supports RTL, but **verify each component individually**. DataTable, Calendar/DatePicker, and Paginator are the usual offenders. Budget time for patching two or three.
- Components that will do the heavy lifting on the dashboard: `DataTable` (server-side pagination, virtual scroll for large listing sets), `Chart`, `Toast`, `ConfirmDialog`, `FileUpload`, `Stepper` (listing wizard), `Menu`.
- `[DECISION]` Do **not** use PrimeVue on the consumer mobile app if it ships as native or as a separate mobile-optimised build. PrimeVue is a dashboard toolkit; consumer surfaces need bespoke components tuned for touch and photography.
- `[OPEN]` Consumer mobile: native (Swift/Kotlin), Flutter, or Capacitor-wrapped Vue? This is an architecture decision with major UI consequences. Camera-based geo-tagged verification capture (§4.2 of master spec) argues for native or Flutter.

---

## 6. Information architecture — seeker app

```
Home
├── Search
│   ├── Results (list ⇄ map)
│   │   └── Listing detail
│   │       ├── Gallery (fullscreen)
│   │       ├── Map / location
│   │       ├── Agent card → Agent profile
│   │       └── Contact sheet (call / WhatsApp / message)
│   └── Filters (full-screen sheet on mobile)
├── Saved
│   ├── Favourites
│   └── Saved searches → alert settings
├── Enquiries          (registered only)
└── Account
    ├── Language / currency
    ├── Notifications
    └── Help
```

`[DECISION]` Four tabs maximum in the bottom bar: **Search, Saved, Enquiries, Account.** No "Home" tab — search *is* home. A separate home tab on a property app is a marketing surface pretending to be navigation.

---

## 7. Key screen specifications

### 7.1 Listing card — the most important component in the product

It appears in results, favourites, map sheets, and agent profiles. It carries the trust signal. Get this right first; much of the rest follows from it.

```
┌──────────────────────────────────────────┐
│  ┌────────────────────────────────┐ ⊙    │  ⊙ = verification seal
│  │                                │  ♡   │  ♡ = favourite
│  │         PHOTO 4:3              │      │
│  │                                │      │
│  │  [مميّز]                  1/24 │      │  promo chip + photo count
│  └────────────────────────────────┘      │
│                                          │
│  ٧٥٠,٠٠٠,٠٠٠ د.ع            ← display-s │  price is the largest element
│  شقة · ٣ غرف · ١٤٠ م²         ← body    │  specs on one line
│  الكرادة الشرقية، بغداد        ← caption │
│  ────────────────────────────────────    │
│  ⬤ مكتب النخبة العقاري      منذ ٣ أيام  │  agency + freshness
└──────────────────────────────────────────┘
```

Rules:
- **Price is the largest type on the card.** It is what people scan for.
- Photo aspect ratio fixed at 4:3, never variable — variable ratios destroy grid rhythm.
- Freshness shown on every card. It is a trust signal and it pressures agents to keep listings current.
- Verification seal top-corner, never inline with text.
- The whole card is one tap target. No competing tap zones except the favourite heart.

### 7.2 Listing detail

Order top to bottom, and this order is deliberate:

1. Gallery (swipeable, tap to fullscreen, photo count visible)
2. Price + verification seal + favourite/share
3. Title, then specs row (type, beds, baths, area)
4. Location: district name, then map preview
5. Description (collapsed after 4 lines, "read more")
6. Amenities grid
7. **Agent card** — photo, name, badge, response indicator, agency
8. Similar listings
9. Report listing (small, bottom — but present)

**Sticky contact bar** at the bottom, always visible: `اتصال` | `واتساب` | `رسالة`. Three buttons, equal weight. `[DECISION]` The contact bar never scrolls away. Lead generation is the business model; the CTA is not something the user should have to find.

### 7.3 Search filters

Full-screen sheet on mobile, sidebar on desktop. Applied-filter count badge on the trigger. Results count updates live as filters change ("١٢٤ نتيجة") — this is the single highest-value micro-interaction in the whole app, because it stops users filtering themselves into zero results.

### 7.4 Empty and error states

`[DECISION]` Every empty state offers an action, never just an illustration.

- No results → "لا توجد نتائج" + the two filters most likely causing it, with one-tap removal
- No favourites → prompt to search
- Failed load → what failed, and a retry button, in the interface's voice

---

## 8. Agency dashboard layout

```
┌────────────────────────────────────────────────────────────┐
│ [logo]    بحث...              رصيد: ١٢٤٠ ⚡   🔔   [user] │  top bar
├──────────┬─────────────────────────────────────────────────┤
│ لوحة     │                                                 │
│ الإعلانات │        content area                             │
│ الاستفسارات│                                                │
│ الأداء    │                                                 │
│ الرصيد    │                                                 │
│ الفريق    │                                                 │
│ الإعدادات │                                                 │
└──────────┴─────────────────────────────────────────────────┘
   sidebar on the RIGHT in RTL
```

`[DECISION]` **Credit balance permanently visible in the top bar.** It is the scarcity signal that drives purchase. It should also change colour below a threshold.

**Listings table columns** (from master spec §7.1.1): thumbnail, reference, title, purpose, price, district, status, quality score, leads, views, action needed, published.

`[DECISION]` The **quality score renders as a bar with a number, not a number alone**, and is clickable to a breakdown of what is missing. A score with no diagnosis generates support tickets instead of behaviour change.

`[DECISION]` "Action needed" is the **first sortable column agents will use**, and rows with flags get a left border in `--flag`. The listing action tracker (master spec §8.3) only works if the agent cannot miss the flag.

**Lead inbox**: three-pane on desktop (list → detail → composer), single-pane stack on mobile. SLA timer per lead, turning to `--flag` on breach.

---

## 9. Device and network constraints — Iraq `[DECISION]`

Design targets, not aspirations:

- **Baseline device:** mid-range Android, 720×1600, 4GB RAM. Not an iPhone Pro.
- **Baseline network:** 3G / congested LTE. Assume 400ms latency.
- Images: WebP/AVIF, responsive srcset, blurhash or dominant-colour placeholder, lazy-load below fold. **Never ship the original upload.**
- Listing card image budget: under 40KB at card size.
- Skeleton screens, not spinners, on all list views.
- **Offline-tolerant favourites and saved searches** — write locally, sync when connected.
- Self-host fonts, subset Arabic. A full Arabic font file is large; subsetting to the required glyph range cuts it substantially.
- Test on a real mid-range device on a real Baghdad network before launch. Chrome DevTools throttling is not the same thing.

---

## 10. Accessibility floor

Not aspirational, required:

- Contrast: 4.5:1 body text, 3:1 large text and UI borders. Check `--brass` on `--paper` specifically; it is the most likely failure.
- Tap targets minimum 44×44px.
- Visible keyboard focus on all interactive elements in the dashboard — agents are keyboard-heavy users.
- `prefers-reduced-motion` respected.
- Form fields with real labels, not placeholder-as-label.
- Semantic headings for SEO on the web surface — accessibility and SEO are the same work here.

---

## 11. Motion `[DECISION]`

Restrained. Three uses only:

1. **Sheet and modal transitions** — 200ms, ease-out. Direction-aware in RTL.
2. **Skeleton → content fade** — 150ms. Prevents layout jolt.
3. **The verification seal, on listing detail only** — a single settle-in animation on first view, ~400ms, once per session.

Everything else is instant. On a mid-range Android, animation is latency.

---

## 12. What to produce, in order

Concrete deliverables checklist:

- [ ] Sitemap + screen inventory (both surfaces)
- [ ] 6 user flows: search→contact, publish listing, respond to lead, buy credits, verify listing, report listing
- [ ] Lo-fi wireframes, Arabic, mobile-first, ~20 screens
- [ ] Token file: `tokens.css` custom properties + PrimeVue preset object
- [ ] Component library: listing card, agent card, filter chip, price display, verification seal, status pill, quality bar, empty state, contact bar
- [ ] Hi-fi: 8 consumer screens, 6 dashboard screens
- [ ] Clickable prototype: search→contact, and publish-listing
- [ ] Agent usability session — 3 agents, publish-listing flow
- [ ] RTL/LTR parity review before handoff

---

## 13. Failure modes to avoid

Observed repeatedly in regional property apps:

1. **Designing in English, translating to Arabic.** Guarantees rework.
2. **Treating the dashboard as an afterthought.** The agency is the paying customer. A slow, ugly dashboard means they publish less, which starves the consumer side.
3. **Decorating the trust badge.** If verification looks like a promo sticker, it reads as advertising.
4. **Hiding the contact CTA below the fold.** Every scroll before contact costs leads, and leads are the revenue.
5. **Variable photo aspect ratios.** Cheapest way to make a marketplace look amateurish.
6. **Uploading raw photos at full resolution.** Kills the app on Iraqi networks.
7. **No empty-state design.** A new agency's first login shows an empty dashboard; that first impression is the onboarding.

---

## 14. Open questions

| # | Question | Blocks |
|---|---|---|
| U1 | Consumer mobile: native / Flutter / Capacitor? | All mobile UI work |
| U2 | Who executes the verification seal artwork? | Signature element |
| U3 | Arabic-Indic (٣) vs Western (3) numerals as default? | Every screen with a number |
| U4 | Brand name and logo | Top bar, splash, seal lockup |
| U5 | Does the design direction in §3 get approved as-is? | Everything downstream |

`[OPEN]` **U3 is not a small question.** Iraqi users read both, but price comprehension speed differs, and mixing them looks careless. Recommend Western numerals throughout with Arabic UI text — it is what most Iraqi commercial interfaces do — but this should be tested, not assumed.

---

*End of part*

---

# PART IV — Market strategy and differentiation

## IV.1 The competitor is not Property Finder

Property Finder does not operate in Iraq. The incumbent behaviour being displaced is Facebook groups, Instagram, Telegram channels, and the broker's phone.

Facebook's weaknesses, in order of severity:

1. No structured search — cannot filter by price, area, or district
2. No freshness signal — a four-month-old post looks identical to yesterday's
3. No accountability — fake listings carry zero consequence
4. No map — location is a district name and a phone number

Facebook's strength is **supply**, and supply is the only thing that matters at launch.

## IV.2 Monetization must be inverted for launch `[DECISION]`

Property Finder's model — agencies pay credits from day one — **cannot be the launch model.** An empty marketplace has nothing to sell.

- **Months 0–12:** free publishing. Objective is supply, not revenue.
- **After liquidity:** introduce credits and visibility tiers as specified in Part II §9.

This overrides Part II §9's implied launch behaviour. The credit ledger should still be **built** in Phase 1 — it just runs at zero cost per listing until switched on.

## IV.3 Iraq-specific differentiators

None of these exist in any international portal, because they only make sense in this market. All are `[ASSUMPTION]` pending local validation.

**1. Title status as a first-class filter (نوع الملكية)**
Values: طابو صرف · سند عقاري · ملك صرف · زراعي · تمليك دولة · مقاطعة
In Iraq the legal status of title is often a larger determinant of price and risk than bedroom count. No competitor models it. Likely the single highest-value field in the schema.

**2. Instalment terms as structured data (بيع بالأقساط)**
A large share of Iraqi sales are down payment plus monthly instalments arranged directly. Model: `down_payment`, `monthly_amount`, `duration_months`, `total`. Then allow **search by affordable monthly payment**, not total price. This changes who can use the product.

**3. Video walkthrough as the verification mechanism**
Supersedes the geo-tagged photo proposal in Part II §4.2. A 30–60 second continuous in-app walkthrough is far harder to fake than photos, which are trivially stolen. Also directly valuable: Baghdad traffic makes a wasted viewing expensive.

**4. Landmark-based location**
Structured fields for "near X mosque / X school / X main street" alongside the map pin. There is no reliable street addressing; this is how people actually give and receive directions.

**5. Freshness ping — "still available?"**
Automated prompt to the agent every 7 days: available / price changed / sold. No response within 48 hours and the listing greys out and drops in ranking. Unglamorous, and probably the strongest differentiator available — staleness is the top complaint against every portal in the region, including Property Finder.

## IV.4 Distribution

**6. WhatsApp as a primary interface, not a contact button.** Push saved-search matches into WhatsApp. Higher engagement than an app opened once a month.

**7. Syndicate to Facebook rather than fight it.** Agent publishes once, auto-posts to their Facebook page, watermarked, linking back. The platform becomes the agent's publishing tool; Facebook becomes the acquisition channel. This is the answer to cold-start supply.

**8. Formalize the دلال.** Include independent brokers on a separate verified-individual track. They hold a large share of inventory, and a portable, provable track record is something they cannot get anywhere else. See open question D2.

## IV.5 Long game — own the price data

Iraq has no Land Department index, no MLS, no equivalent of Mo'asher. Nobody can answer "what is a square metre in الجادرية worth this month." Publishing that figure — built from own asking-price data, honestly labelled as asking prices — makes the platform the reference that media and banks cite. Phase 3, but design the capture for it in Phase 1.

## IV.6 Do not build early

Valuations, AI recommendations, mortgage calculators, 3D tours, community guides. All are features for a portal that already has liquidity. Building them early spends the runway needed for supply acquisition.

## IV.7 Competitive landscape — Iraq, as of July 2026

| Product | Position |
|---|---|
| PAYA | Apparent incumbent. Claims 10,000+ properties across Baghdad, Erbil, Basra, Sulaymaniyah, Mosul. Reviews complain of fake prices, poor interface, and slow photo uploads |
| Shanashel | Full-feature portal, Baghdad/Basra/Erbil/Mosul |
| Dar Iraq | Free listings, Arabic/Kurdish/English |
| Bayt Al-Iraq | Verified listings; already integrates Qi Card and AsiaHawla payments |
| Homele | Iraq + Kurdistan |
| DreamHome24 | Iraq-wide |
| المطور العقاري | All governorates |

**Reading:** the market is contested but the incumbent's own users complain about exactly the three axes this product targets — listing authenticity, interface quality, and agent tooling speed. That is the opening.

Bayt Al-Iraq's use of Qi Card and AsiaHawla partially answers open question D10 on payment rails.

---

# PART V — Naming `[OPEN]`

Unresolved. Blocks branding, not code.

## V.1 Names already taken

Shanashel (شناشيل) · Dar Iraq (دار العراق) · Bayt Al-Iraq (بيت العراق) · PAYA · Homele · DreamHome24 · المطور العقاري

This burns the دار family, the بيت family, English "Home*" constructions, and شناشيل.

## V.2 Strategy

Every existing competitor chose a **shelter word** — house, home, dwelling, balcony. That territory is saturated and says nothing about trust.

The **document family** — the vocabulary of ownership and legitimacy — is entirely unoccupied and matches the product thesis.

## V.3 Shortlist

| Name | Meaning | For | Against |
|---|---|---|---|
| **طابو** / Tabu | Land registry, registered title | Universally understood in Iraq. Means "legitimately owned, on the record." Two syllables. Perfect thesis fit | Latin reads as "taboo". May imply a government service; using the registry's name may draw legal objection |
| **عنوان** / Unwan | Address | Iraq has no addressing system — the app becomes the address. Modern, clean in both scripts | Doesn't signal property alone; needs a descriptor |
| **قوشان** / Kushan | Iraqi term for title deed | Deeply local, unoccupied, unmistakably about ownership | Skews older; may read dated |
| **سند** / Sanad | Title deed; also "backing, support" | Strong dual meaning. Clean in both scripts | Crowded in Arab fintech — search visibility and trademark risk |
| **دونم** / Donum | Iraqi land unit | Local, concrete, instantly real estate | Reads agricultural; weak for apartments |
| **محلة** / Mahalla | Neighbourhood unit | How Baghdadis locate anything. Warm, communal | Egyptian city association; doesn't say property |

## V.4 Recommendation

**طابو (Tabu)** if Arabic-first branding is acceptable, with a separate Latin wordmark. It performs the entire positioning job in two syllables and needs no explanation to any Iraqi. **Verify legal exposure first** — if using the registry's name is contested, this is dead.

**عنوان (Unwan)** as the safer alternative: modern, clean in both scripts, minimal legal risk, weaker on trust.

Avoid **Sanad** — fintech crowding.

**Caveat:** connotation and register in Iraqi Arabic must be validated with actual users. Whether طابو reads as authoritative or bureaucratic to a 28-year-old in Baghdad is not something that can be reasoned out from outside the language community.

## V.5 Pre-commitment checklist

- [ ] Trademark search — وزارة الصناعة والمعادن
- [ ] Domain: `.iq`, `.com`, Arabic-script variant
- [ ] App Store and Play Store search in both scripts
- [ ] Say it aloud on a phone call: "من تطبيق ..." — if it needs spelling out, it fails
- [ ] Check it reads acceptably in Kurdish if Erbil is on the roadmap

---

*End of combined document v0.2*
