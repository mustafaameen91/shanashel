import "server-only";
// New-agency onboarding: defaults every agency needs, plus optional sample data for a first look
// (ported from Lintel server/src/lib/companySetup.ts + demoData.ts, adapted to this schema).
import type { Role, SplitRole } from "@prisma/client";
import { prisma } from "./db";
import { ensureDefaultStages } from "./pipeline";
import { computeTotals } from "./commission";
import { z } from "zod";
import { normalizePhone } from "./format";

export const TRIAL_DAYS = 14;

const CASH_OUT = ["إيجار المكتب", "رواتب", "تسويق وإعلان", "مواصلات", "ضيافة", "قرطاسية", "صيانة", "اتصالات وإنترنت", "رسوم حكومية", "سحب من المالك", "أخرى"];
const CASH_IN = ["رصيد افتتاحي", "إيداع من المالك", "إيراد خدمات", "عمولة إيجار", "استرجاع مصروف", "أخرى"];
const WHATSAPP_TEMPLATES = [
  { name: "ترحيب", body: "مرحباً {name}، شكراً لتواصلك معنا. كيف نقدر نساعدك؟" },
  { name: "موعد معاينة", body: "أهلاً {name}، نود تأكيد موعد المعاينة. هل الوقت مناسب لك؟" },
  { name: "متابعة", body: "مرحباً {name}، هل ما زلت مهتماً بالعقار؟ يسعدنا مساعدتك." },
];

/** Slug from a company name; Arabic names fall back to a short random id. Unique by construction. */
export async function uniqueSlug(name: string) {
  const base = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "agency";
  for (;;) {
    const slug = `${base}-${Math.random().toString(36).slice(2, 7)}`;
    if (!(await prisma.agency.findUnique({ where: { slug }, select: { id: true } }))) return slug;
  }
}

/** Idempotent: stages for both tracks, cash categories, WhatsApp templates, today's FX rate. */
export async function setupAgencyDefaults(agencyId: string) {
  await ensureDefaultStages(agencyId);
  if (!(await prisma.cashCategory.count({ where: { agencyId } }))) {
    await prisma.cashCategory.createMany({
      data: [...CASH_OUT.map((name) => ({ agencyId, direction: "OUT" as const, name })), ...CASH_IN.map((name) => ({ agencyId, direction: "IN" as const, name }))],
      skipDuplicates: true,
    });
  }
  if (!(await prisma.whatsappTemplate.count({ where: { agencyId } }))) {
    await prisma.whatsappTemplate.createMany({ data: WHATSAPP_TEMPLATES.map((t, sort) => ({ agencyId, sort, ...t })) });
  }
  const today = new Date();
  const rateDate = new Date(Date.UTC(today.getFullYear(), today.getMonth(), today.getDate()));
  await prisma.fxRate.upsert({ where: { agencyId_rateDate: { agencyId, rateDate } }, create: { agencyId, rateDate, iqdPerUsd: 1310 }, update: {} });
}

const DAY = 86_400_000;
const daysAgo = (n: number) => new Date(Date.now() - n * DAY);
const dateOnly = (n: number) => {
  const d = daysAgo(n);
  return new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
};

/** Sample team, catalogue, clients, leads, listings, a confirmed sale and cash entries. Runs once per agency. */
export async function loadSampleData(agencyId: string, ownerId: string) {
  if (await prisma.client.count({ where: { agencyId } })) return; // never on top of real data
  await setupAgencyDefaults(agencyId);
  const c = { agencyId };

  // People: no phone, so they cannot sign in; partners/referrers are no-login by role.
  const person = (name: string, role: Role, employmentType: "EMPLOYEE" | "FREELANCER" = "EMPLOYEE") =>
    prisma.user.create({ data: { ...c, name, role, employmentType, canLogin: !["PARTNER", "REFERRAL", "EXTERNAL"].includes(role) } });
  const manager = await person("سارة الكاظمي (تجريبي)", "MANAGER");
  await person("علي حسن (تجريبي)", "ACCOUNTANT");
  const agent1 = await person("مصطفى جاسم (تجريبي)", "AGENT");
  const agent2 = await person("زينب علي (تجريبي)", "AGENT", "FREELANCER");
  const renter = await person("نور محمد (تجريبي)", "RENTAL_AGENT");
  await person("شركة الأفق للتسويق (تجريبي)", "PARTNER");

  // Catalogue
  const dev = await prisma.developer.create({ data: { ...c, name: "مجموعة بروج العقارية", phone: "+9647801110000" } });
  const p1 = await prisma.project.create({ data: { ...c, developerId: dev.id, nameAr: "بروج 5", districtAr: "المنصور", defaultCommissionPct: 3 } });
  const p2 = await prisma.project.create({ data: { ...c, developerId: dev.id, nameAr: "بروج 6", districtAr: "الجادرية", defaultCommissionPct: 2.5, status: "OFF_PLAN" } });
  const unit = (projectId: string, code: string, floor: number, areaSize: number, perM: number) =>
    prisma.unit.create({ data: { projectId, code, floor, areaSize, propertyTypeAr: "شقة", bedrooms: 3, bathrooms: 2, priceIqd: BigInt(areaSize * perM) } });
  const u1 = await unit(p1.id, "A-1410", 14, 145, 1_650_000);
  await unit(p1.id, "B-906", 9, 180, 1_700_000);
  await unit(p2.id, "C-1708", 17, 210, 1_800_000);

  // Clients
  const vip = await prisma.tag.create({ data: { ...c, name: "VIP", color: "petrol" } });
  const investor = await prisma.tag.create({ data: { ...c, name: "مستثمر", color: "gain" } });
  const rows: [string, string, string[]][] = [
    ["محمد عبد الله", "+9647711000001", [vip.id, investor.id]],
    ["فاطمة الزهراء", "+9647711000002", []],
    ["كرار حسين", "+9647711000003", [investor.id]],
    ["مريم سعد", "+9647711000004", []],
    ["عمر فاروق", "+9647711000005", [vip.id]],
    ["هدى جمال", "+9647711000006", []],
  ];
  const clients: { id: string }[] = [];
  for (const [name, phone, tagIds] of rows) {
    clients.push(await prisma.client.create({ data: { ...c, name, phone, createdById: ownerId, tags: { connect: tagIds.map((id) => ({ id })) } } }));
  }

  // Listings (stay hidden from the marketplace until the agency is accepted and each one is reviewed)
  const ref = async () => {
    const rows = await prisma.listing.findMany({ select: { referenceCode: true } });
    return `SHN-${rows.reduce((m, r) => Math.max(m, Number(r.referenceCode.replace(/\D/g, "")) || 0), 2399) + 1}`;
  };
  const listing = async (d: { titleAr: string; propertyTypeAr: string; purpose: "SALE" | "RENT"; price: number; area: number; district: string; beds: number; imgs: number[] }) =>
    prisma.listing.create({
      data: {
        ...c, referenceCode: await ref(), titleAr: d.titleAr, propertyTypeAr: d.propertyTypeAr, purpose: d.purpose, priceAmount: BigInt(d.price),
        areaSize: d.area, districtAr: d.district, bedrooms: d.beds, bathrooms: Math.max(1, d.beds - 1), status: "AVAILABLE", reviewState: "PENDING",
        descriptionAr: "إعلان تجريبي لعرض طريقة عمل شناشيل. عدّله أو احذفه متى شئت.", availabilityConfirmedAt: new Date(),
        imageUrl: `/listings/p${d.imgs[0]}.webp`, photoCount: d.imgs.length,
        images: { create: d.imgs.map((n, sort) => ({ url: `/listings/p${n}.webp`, sort })) },
      },
    });
  const l1 = await listing({ titleAr: "شقة 3 غرف في المنصور (تجريبي)", propertyTypeAr: "شقة", purpose: "SALE", price: 285_000_000, area: 165, district: "المنصور", beds: 3, imgs: [1, 2, 3] });
  const l2 = await listing({ titleAr: "دار 200 م² للإيجار في الكرادة (تجريبي)", propertyTypeAr: "بيت", purpose: "RENT", price: 1_750_000, area: 200, district: "الكرادة", beds: 4, imgs: [4, 5] });

  // Leads across both tracks
  const stages = await prisma.leadStage.findMany({ where: { agencyId }, orderBy: { sort: "asc" } });
  const sale = stages.filter((s) => s.track === "SALE");
  const rent = stages.filter((s) => s.track === "RENT");
  const lead = (clientIdx: number, track: "SALE" | "RENT", stageId: string, agentId: string, extra: object = {}) =>
    prisma.lead.create({
      data: {
        ...c, clientId: clients[clientIdx].id, track, purpose: track, stageId, agentId, assignedAt: daysAgo(2), createdById: ownerId,
        source: "WALK_IN", stageEnteredAt: daysAgo(2), respondedAt: daysAgo(2), responseTimeSeconds: 420, ...extra,
      },
    });
  const lead1 = await lead(0, "SALE", sale[3].id, agent1.id, { projectId: p2.id, valueIqd: BigInt(378_000_000), stars: 3, interest: "شقة في بروج 6 بطابق مرتفع" });
  await lead(2, "SALE", sale[1].id, agent2.id, { listingId: l1.id, valueIqd: BigInt(285_000_000), stars: 1, source: "LISTING", channel: "WHATSAPP" });
  await lead(4, "SALE", sale[0].id, agent1.id, { projectId: p1.id, respondedAt: null, responseTimeSeconds: null, assignedAt: new Date(), stageEnteredAt: new Date(), slaDueAt: new Date(Date.now() + 15 * 60_000), source: "META_ADS" });
  await lead(5, "RENT", rent[2].id, renter.id, { listingId: l2.id, valueIqd: BigInt(1_750_000), source: "LISTING", channel: "CALL" });
  const wonLead = await lead(1, "SALE", sale.find((s) => s.isWon)!.id, agent1.id, { projectId: p1.id, valueIqd: BigInt(239_250_000), closedAt: daysAgo(20) });

  // Activities and follow-ups
  await prisma.activity.createMany({
    data: [
      { ...c, leadId: lead1.id, clientId: clients[0].id, authorId: agent1.id, type: "CALL", body: "اتصال أول: مهتم بالطابق 17", createdAt: daysAgo(3) },
      { ...c, leadId: lead1.id, clientId: clients[0].id, authorId: agent1.id, type: "MEETING", body: "اجتماع للتفاوض على طريقة الدفع", dueAt: new Date(Date.now() + DAY) },
      { ...c, clientId: clients[2].id, authorId: agent2.id, type: "CALL", body: "متابعة بخصوص العربون", dueAt: new Date(Date.now() - 3 * 3_600_000) },
    ],
  });
  await prisma.viewing.create({ data: { ...c, listingId: l1.id, clientId: clients[2].id, agentId: agent2.id, scheduledAt: new Date(Date.now() + DAY), status: "CONFIRMED" } });
  await prisma.viewing.create({ data: { ...c, listingId: l2.id, clientId: clients[5].id, agentId: renter.id, scheduledAt: new Date(Date.now() + 2 * DAY), status: "REQUESTED", note: "طلب من منصة شناشيل" } });

  // One confirmed sale through the commission engine
  const splits: { userId: string; role: SplitRole; percentage: number; baseMode: "TOTAL" | "REMAINDER" }[] = [
    { userId: agent1.id, role: "AGENT", percentage: 30, baseMode: "TOTAL" },
    { userId: manager.id, role: "MANAGER", percentage: 10, baseMode: "REMAINDER" },
  ];
  const t = computeTotals({ totalPriceIqd: 239_250_000, commissionPct: 3, adminFeePct: 5, kickbackPct: 0, splits });
  await prisma.$transaction(async (tx) => {
    const a = await tx.agency.update({ where: { id: agencyId }, data: { saleSeq: { increment: 1 } }, select: { saleSeq: true, saleRefPrefix: true } });
    await tx.sale.create({
      data: {
        ...c, refNo: `${a.saleRefPrefix}-${a.saleSeq}`, status: "CONFIRMED", leadId: wonLead.id, customerId: clients[1].id, projectId: p1.id, unitId: u1.id,
        saleDate: dateOnly(20), contractDate: dateOnly(18), bookingPaymentDate: dateOnly(20), createdById: ownerId,
        totalPriceIqd: 239_250_000, commissionPct: t.commissionPct, commissionIqd: t.commissionIqd, adminFeePct: t.adminFeePct, adminFeeIqd: t.adminFeeIqd,
        netCommissionIqd: t.netCommissionIqd, companyShareIqd: t.companyShareIqd,
        splits: { create: t.splits.map((s) => ({ agencyId, userId: s.userId, role: s.role, baseMode: s.baseMode, position: s.position, percentage: s.percentage, baseIqd: s.baseIqd, amountIqd: s.amountIqd })) },
      },
    });
    await tx.unit.update({ where: { id: u1.id }, data: { status: "SOLD" } });
  });

  // Cash box
  const cats = await prisma.cashCategory.findMany({ where: { agencyId } });
  const cat = (dir: "IN" | "OUT", name: string) => cats.find((x) => x.direction === dir && x.name === name)!.id;
  const entry = (direction: "IN" | "OUT", name: string, amount: number, days: number, description: string) =>
    prisma.cashEntry.create({ data: { ...c, direction, categoryId: cat(direction, name), entryDate: dateOnly(days), amountIqd: amount, amountUsd: Math.round((amount / 1310) * 100) / 100, description, createdById: ownerId } });
  await entry("IN", "رصيد افتتاحي", 25_000_000, 30, "رصيد بداية التشغيل");
  await entry("OUT", "إيجار المكتب", 3_500_000, 25, "إيجار مقر الشركة");
  await entry("OUT", "تسويق وإعلان", 1_800_000, 10, "حملة إعلانية لبروج 6");

  await prisma.monthlyTarget.createMany({
    data: [agent1, agent2].map((u) => ({ ...c, userId: u.id, period: new Date().toISOString().slice(0, 7), targetCount: 2 })),
  });
}

// ── Company profile (shared by /apply and Settings → company) ─────────────


const opt = (max: number) => z.string().trim().max(max, "النص أطول من المسموح").optional();
const profileSchema = z.object({
  nameAr: z.string().trim().min(2, "اكتب اسم الشركة").max(120, "اسم الشركة طويل جداً"),
  descriptionAr: opt(2000),
  phone: opt(30),
  licenseNumber: opt(60),
  addressAr: opt(300),
  hoursAr: opt(120),
  serviceAreasAr: opt(500),
  websiteUrl: opt(200),
});

/** Validated agency profile fields ready for prisma.agency.update, or an Arabic error. */
export function parseCompanyProfile(form: FormData) {
  const r = profileSchema.safeParse(Object.fromEntries(form));
  if (!r.success) return { error: r.error.issues[0]?.message ?? "تحقق من الحقول" } as const;
  const d = r.data;
  let phone: string | null = null;
  if (d.phone) {
    phone = normalizePhone(d.phone);
    if (!phone) return { error: "رقم هاتف الشركة غير صحيح (مثال: 0770 123 4567)" } as const;
  }
  let websiteUrl: string | null = null;
  if (d.websiteUrl) {
    websiteUrl = /^https?:\/\//i.test(d.websiteUrl) ? d.websiteUrl : `https://${d.websiteUrl}`;
    if (!z.url().safeParse(websiteUrl).success) return { error: "رابط الموقع غير صحيح" } as const;
  }
  return {
    data: {
      nameAr: d.nameAr, phone, websiteUrl,
      descriptionAr: d.descriptionAr || null, licenseNumber: d.licenseNumber || null, addressAr: d.addressAr || null,
      hoursAr: d.hoursAr || null, serviceAreasAr: d.serviceAreasAr || null,
    },
  } as const;
}

export const DOC_TYPES = { license: "إجازة / سجل تجاري", id: "هوية المخوّل", authorization: "كتاب تفويض", other: "أخرى" } as const;
export type DocType = keyof typeof DOC_TYPES;
export const planLabel: Record<string, string> = { trial: "تجريبية", standard: "أساسية", pro: "احترافية", enterprise: "مؤسسات" };
