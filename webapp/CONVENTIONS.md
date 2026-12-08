# Shnasheel webapp — conventions (read before writing a screen)

Next.js 16 App Router (Cache Components OFF) · React 19 · Tailwind v4 · Prisma 5 + MySQL · lucide-react · recharts · @dnd-kit.
Arabic-first, `dir="rtl"`. This is a live presentation build: every screen must look finished.

## Data & security
- Pages are **server components** that query Prisma directly (`import { prisma } from "@/lib/db"`).
- Mutations are **server actions** in an `actions.ts` next to the page (`"use server"` at top).
- **Every** page and **every** action starts with a guard: `const user = await requireAgency(roles?)` (agency) or `await requireAdmin()` (admin) from `@/lib/session`. Role lists: `MANAGERS`, `FINANCE`, `CRM`, helpers `isManager/isFinance/isCrm`.
- Tenancy: **every** agency query filters `agencyId: user.agencyId`. When updating by id use `updateMany({ where: { id, agencyId } })` or first `findFirst({ where: { id, agencyId } })` — never trust an id from the form alone.
- Agents (`role === "AGENT"`) see only their own leads/viewings (`agentId: user.id`). Agents never see finance.
- Validate form input with `zod`. Actions used with `<ActionForm>` return `ActionResult` (`{ ok: true, message? } | { error: "رسالة عربية" }`) and call `revalidatePath(...)`.
- Money: DB `Decimal`/`BigInt` → use `num()` from `@/lib/money` to get a number. Never pass Decimal/BigInt to a client component (convert to number/string first).
- Commission math only via `computeTotals` in `@/lib/commission` (tested; `pnpm test`). Cash balance only via `cashBalance()` in `@/lib/finance`.

## UI
- Build from `@/components/ui` (server-safe: `PageHeader, Card, Stat, Badge, VerifiedSeal, LinkButton, btn(), Avatar, Num, Table/Th/Td, EmptyState, Field, Input, Textarea, Select, Tabs, cx`) and `@/components/client` (`ActionForm, SubmitButton, Dialog, ConfirmButton, ActionResult`). Read those two files first.
- Colours only from token utilities: `petrol, petrolDeep, ink, slate, paper, surface, line, flag, gain`, with opacity (`bg-petrol/10`). **No raw hex, no other palette colours** (no `blue-500`, `gray-*`).
- **Brass (`text-brass`) = verification only** (use `<VerifiedSeal/>`). Never for buttons, headers, highlights.
- Type sizes: `text-displayL, text-displayS, text-title, text-bodyL, text-body, text-caption, text-micro`. Arabic text never below `text-caption` except tiny meta (`text-micro`). Fonts: `font-display` (headings, figures), default body.
- Radii: `rounded-s` (inputs, buttons, chips), `rounded-m` (cards), `rounded-l` (dialogs). Elevation: `border border-line` on cards; `shadow-float` only for floating layers.
- RTL: logical utilities only (`ms-/me-/ps-/pe-/start-/end-/border-s`), never `ml-/mr-/left-/right-`.
- Every number, price, phone, ref, date inside Arabic: wrap in `<Num>` (or `className="num"`). Format with `fmtIqd/fmtCompact/fmtNum` (`@/lib/money`) and `fmtDate/fmtDateTime/ago/fmtPhone` (`@/lib/format`). Enum labels from `@/lib/labels`.
- Every list: real empty state (`<EmptyState>` with an action). Every destructive action: `<ConfirmButton>`.
- No em dashes in UI copy. No emoji. Icons: lucide only. No eyebrow/kicker labels above headings. No gradient text. No identical icon-card grids as page structure. Tables and lists over decorative cards.
- Copy: natural Modern Standard Arabic for an Iraqi office. Buttons name the action ("حفظ البيع", not "إرسال").

## Running
- Dev server already running at http://localhost:3100 — **do not start another, do not reseed the DB, do not run prisma db push**.
- Log in for testing: `http://localhost:3100/dev-login?phone=07700000001&to=/app/leads` (owner). Others: `07700000005` manager, `07700000004` accountant, `07700000002` agent, `07700000009` platform admin.
- Screenshot: `~/.claude/skills/impeccable/scripts/impeccable shot "http://localhost:3100/dev-login?phone=07700000001&to=/app/XXX" --viewport 1440x900 --full --out <your scratch dir>` then Read the PNG.
- Typecheck: `npx tsc --noEmit` — fix errors in **your** files only (others are working in parallel).
- Do **not** edit shared files: `prisma/schema.prisma`, `src/lib/*` (except files you are told you own), `src/components/ui.tsx`, `src/components/client.tsx`, `src/components/shell/*`, `src/app/*/layout.tsx`. If you truly need a change there, put it in your final report instead.

## Parity phase (read docs/PARITY.md)
- Your work package, owned files and the user's binding decisions are in `docs/PARITY.md`. Edit ONLY files you own (plus new files inside your folders). Shared files are owned by the lead.
- `prisma/schema.prisma` is frozen (already extended for all packages). `prisma/seed.ts` is the lead's: list needed demo data in your report.
- Do not restyle. A visual redesign comes later; use the kit components so it applies automatically.
- `role === "AGENT"` own-only checks → use `isAgent(role)` (AGENT and RENTAL_AGENT). Track access via `allowedTracks(role)`.
- Uploads: `saveImage` / `saveDocument` / `removeFile` from `@/lib/files` (never write to /public). Notifications: `notify` / `notifyRoles` / `clearEntityNotifications` from `@/lib/notify`. PDFs: `@/lib/pdf`. Excel: `@/lib/xlsx`.
- Route handlers (PDF/xlsx downloads, webhooks, JSON endpoints) must check auth themselves (`currentUser()` + agency/role check), except public webhooks.
- `User.phone` is now optional (no-login people). Use `fmtPhone(phone)` which accepts null.
- Other agents are editing other folders at the same time. If tsc shows errors in files you don't own, ignore them.
- Dev server: http://localhost:3100. If it serves stale Prisma types, tell the lead in your report rather than restarting it.
