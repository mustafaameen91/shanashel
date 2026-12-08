// Demo data for the presentation. Wipes and refills the shnasheel_app database.
// Run: pnpm db:seed
import { PrismaClient, type LeadSource, type ViewingStatus, type PayMethod } from "@prisma/client";
import { computeTotals } from "../src/lib/commission";
import { mkdir } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

const prisma = new PrismaClient();

// Deterministic RNG so every reseed looks the same in the demo.
let s = 42;
const rnd = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
const pick = <T,>(a: T[]) => a[Math.floor(rnd() * a.length)];
const int = (min: number, max: number) => Math.floor(min + rnd() * (max - min + 1));
const DAY = 86_400_000;
const now = new Date();
const daysAgo = (d: number, h = 10) => new Date(new Date(now.getTime() - d * DAY).setHours(h, int(0, 59), 0, 0));
const past = (d: Date) => (d > now ? new Date(now.getTime() - 3_600_000) : d); // no future-dated money
const day = (d: Date) => new Date(past(d).toISOString().slice(0, 10));

const DISTRICTS = ["المنصور", "الكرادة", "زيونة", "الجادرية", "اليرموك", "الأعظمية", "الحارثية", "حي الجامعة", "البنوك", "الغزالية"];
const TYPES = [
  ["apartment", "شقة"], ["house", "بيت"], ["villa", "فيلا"], ["land", "أرض"], ["shop", "محل تجاري"], ["office", "مكتب"],
];
const FIRST = ["محمد", "علي", "حسين", "أحمد", "مصطفى", "زينب", "فاطمة", "مريم", "حيدر", "عباس", "نور", "سارة", "ياسر", "عمر", "هدى", "رقية", "كرار", "منتظر", "دعاء", "أيمن", "طيبة", "سجاد", "آية", "يوسف"];
const LAST = ["الجبوري", "العبيدي", "الربيعي", "الساعدي", "الخزرجي", "التميمي", "الدليمي", "الموسوي", "الحسيني", "الزبيدي", "الكعبي", "البياتي", "العزاوي", "الشمري"];

async function wipe() {
  // Child tables first.
  for (const t of ["notification", "pushSubscription", "leadReassignment", "dealTransfer", "metaForm", "whatsappTemplate", "saleAttachment", "listingImage", "verificationPhoto", "agencyDocument", "homeBanner", "legalDoc"] as const) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    await (prisma[t] as any).deleteMany();
  }
  await prisma.splitPayment.deleteMany();
  await prisma.commissionReceipt.deleteMany();
  await prisma.commissionSplit.deleteMany();
  await prisma.sale.deleteMany();
  await prisma.activity.deleteMany();
  await prisma.viewing.deleteMany();
  await prisma.lead.deleteMany();
  await prisma.leadStage.deleteMany();
  await prisma.client.deleteMany();
  await prisma.verification.deleteMany();
  await prisma.listing.deleteMany();
  await prisma.cashEntry.deleteMany();
  await prisma.cashCategory.deleteMany();
  await prisma.monthlyTarget.deleteMany();
  await prisma.unit.deleteMany();
  await prisma.project.deleteMany();
  await prisma.developer.deleteMany();
  await prisma.otpChallenge.deleteMany();
  await prisma.user.deleteMany();
  await prisma.agency.deleteMany();
  await prisma.auditLog.deleteMany();
  await prisma.supportTicket.deleteMany();
  await prisma.propertyType.deleteMany();
  await prisma.feature.deleteMany();
  await prisma.tag.deleteMany();
  await prisma.building.deleteMany();
  await prisma.paymentPlan.deleteMany();
  await prisma.district.deleteMany();
  await prisma.fxRate.deleteMany();
}

const STAGES = [
  { name: "جديد", color: "slate", isDefault: true },
  { name: "تم التواصل", color: "petrol" },
  { name: "معاينة", color: "deep" },
  { name: "تفاوض", color: "ink" },
  { name: "تم البيع", color: "gain", isWon: true },
  { name: "خسارة", color: "flag", isLost: true },
];

async function main() {
  await wipe();

  await prisma.propertyType.createMany({ data: TYPES.map(([slug, labelAr], i) => ({ slug, labelAr, sortOrder: i })) });
  await prisma.district.createMany({ data: DISTRICTS.map((nameAr, i) => ({ slug: `d${i + 1}`, nameAr, sortOrder: i })) });

  // ── Platform admin ──
  await prisma.user.create({ data: { phone: "+9647700000009", name: "مشرف المنصة", role: "ADMIN" } });

  // ── Agencies ──
  const nukhba = await prisma.agency.create({
    data: {
      nameAr: "النخبة العقارية", slug: "nukhba", status: "ACCEPTED", plan: "pro", phone: "+9647801112233",
      licenseNumber: "BGD-RE-2291", addressAr: "بغداد، المنصور، شارع الأميرات", descriptionAr: "مكتب عقاري متخصص بالشقق والفلل في جانب الكرخ منذ ٢٠١٢.",
      createdAt: daysAgo(170),
    },
  });
  const others = await Promise.all([
    prisma.agency.create({ data: { nameAr: "دار السلام للعقارات", slug: "dar-alsalam", status: "ACCEPTED", plan: "pro", phone: "+9647712223344", licenseNumber: "BGD-RE-1820", addressAr: "بغداد، الكرادة داخل", createdAt: daysAgo(140) } }),
    prisma.agency.create({ data: { nameAr: "بيت الرافدين", slug: "bayt-rafidain", status: "UNDER_REVIEW", phone: "+9647823334455", licenseNumber: "BGD-RE-3310", addressAr: "بغداد، زيونة", createdAt: daysAgo(2) } }),
    prisma.agency.create({ data: { nameAr: "أبراج دجلة العقارية", slug: "abraj-dijla", status: "UNDER_REVIEW", phone: "+9647734445566", addressAr: "بغداد، الجادرية", createdAt: daysAgo(1) } }),
    prisma.agency.create({ data: { nameAr: "مكتب الأعظمية الحديث", slug: "adhamiya", status: "NEEDS_COMPLETION", phone: "+9647705556677", reviewNote: "يرجى رفع إجازة ممارسة المهنة سارية المفعول.", createdAt: daysAgo(9) } }),
    prisma.agency.create({ data: { nameAr: "الواحة للاستثمار العقاري", slug: "wahat", status: "SUSPENDED", phone: "+9647816667788", reviewNote: "إعلانات بأسعار وهمية متكررة.", createdAt: daysAgo(120) } }),
  ]);

  for (let m = 0; m < 6; m++) {
    await prisma.fxRate.create({ data: { agencyId: nukhba.id, rateDate: day(daysAgo(m * 30)), iqdPerUsd: 1310 + int(-15, 25) } });
  }

  // ── Nukhba team ──
  const owner = await prisma.user.create({ data: { phone: "+9647700000001", name: "عمار الجبوري", role: "AGENCY_OWNER", agencyId: nukhba.id } });
  const saif = await prisma.user.create({ data: { phone: "+9647700000002", name: "سيف العامري", role: "AGENT", agencyId: nukhba.id } });
  const rana = await prisma.user.create({ data: { phone: "+9647700000003", name: "رنا الخفاجي", role: "AGENT", agencyId: nukhba.id } });
  const zainab = await prisma.user.create({ data: { phone: "+9647700000004", name: "زينب الربيعي", role: "ACCOUNTANT", agencyId: nukhba.id } });
  const manager = await prisma.user.create({ data: { phone: "+9647700000005", name: "علي الساعدي", role: "MANAGER", agencyId: nukhba.id } });
  const hayder = await prisma.user.create({ data: { phone: "+9647700000006", name: "حيدر الموسوي", role: "AGENT", agencyId: nukhba.id } });
  const rentalAgent = await prisma.user.create({ data: { phone: "+9647700000007", name: "نور الهدى الكعبي", role: "RENTAL_AGENT", agencyId: nukhba.id } });
  await prisma.user.update({ where: { id: hayder.id }, data: { employmentType: "FREELANCER" } });
  // Commission recipients without a login (Lintel's PARTNER / REFERRAL / EXTERNAL people).
  const referralPerson = await prisma.user.create({ data: { name: "أبو حسن الدليمي", role: "REFERRAL", canLogin: false, employmentType: "FREELANCER", agencyId: nukhba.id } });
  const partnerOffice = await prisma.user.create({ data: { name: "مكتب الكرادة للعقارات", phone: "+9647801234500", role: "PARTNER", canLogin: false, agencyId: nukhba.id } });
  await prisma.user.create({ data: { name: "شركة الضمان للتسويق", role: "EXTERNAL", canLogin: false, agencyId: nukhba.id } });
  const agents = [saif, rana, hayder];
  for (const [i, ag] of others.entries()) {
    await prisma.user.create({ data: { phone: `+96477100000${10 + i}`, name: `${pick(FIRST)} ${pick(LAST)}`, role: "AGENCY_OWNER", agencyId: ag.id } });
  }
  // Seekers (marketplace users) for the admin user list.
  for (let i = 0; i < 6; i++) {
    await prisma.user.create({ data: { phone: `+96478200000${10 + i}`, name: `${pick(FIRST)} ${pick(LAST)}`, role: "SEEKER", createdAt: daysAgo(int(1, 90)) } });
  }

  // Recent sign-ins so the team/users tables look alive.
  for (const [i, u] of [owner, saif, rana, zainab, manager, hayder, rentalAgent].entries()) {
    await prisma.user.update({ where: { id: u.id }, data: { lastLoginAt: new Date(now.getTime() - [20, 3, 45, 90, 240, 1500, 12][i] * 60_000) } });
  }

  // ── Pipeline stages ──
  const stageRows = [];
  for (const [i, st] of STAGES.entries()) {
    stageRows.push(await prisma.leadStage.create({ data: { agencyId: nukhba.id, sort: i, ...st } }));
  }
  for (const ag of others.slice(0, 1)) {
    for (const [i, st] of STAGES.entries()) await prisma.leadStage.create({ data: { agencyId: ag.id, sort: i, ...st } });
  }
  const [stNew, stContacted, stViewing, stNegotiation, stWon, stLost] = stageRows;
  const RENT_STAGES = [
    { name: "جديد", color: "slate", isDefault: true },
    { name: "تم التواصل", color: "petrol" },
    { name: "معاينة", color: "deep" },
    { name: "تفاوض", color: "ink" },
    { name: "تم التأجير", color: "gain", isWon: true },
    { name: "خسارة", color: "flag", isLost: true },
  ];
  const rentStages = [];
  for (const ag of [nukhba, others[0]]) {
    for (const [i, st] of RENT_STAGES.entries()) {
      const row = await prisma.leadStage.create({ data: { agencyId: ag.id, track: "RENT", sort: i, ...st } });
      if (ag.id === nukhba.id) rentStages.push(row);
    }
  }

  // ── Developers & projects ──
  const dev1 = await prisma.developer.create({ data: { agencyId: nukhba.id, name: "شركة دجلة للتطوير العقاري", phone: "+9647809990001" } });
  const dev2 = await prisma.developer.create({ data: { agencyId: nukhba.id, name: "الرافدين للإسكان", phone: "+9647709990002" } });
  const proj = [
    await prisma.project.create({ data: { agencyId: nukhba.id, developerId: dev1.id, nameAr: "مجمع دجلة ريزيدنس", districtAr: "الجادرية", defaultCommissionPct: 2 } }),
    await prisma.project.create({ data: { agencyId: nukhba.id, developerId: dev2.id, nameAr: "أبراج المنصور الخضراء", districtAr: "المنصور", defaultCommissionPct: 2.5 } }),
    await prisma.project.create({ data: { agencyId: nukhba.id, developerId: dev2.id, nameAr: "حي الياسمين السكني", districtAr: "اليرموك", defaultCommissionPct: 1.5 } }),
  ];
  await prisma.project.update({ where: { id: proj[2].id }, data: { status: "OFF_PLAN", imageUrl: "/listings/p13.webp" } });
  await prisma.project.update({ where: { id: proj[0].id }, data: { imageUrl: "/listings/p11.webp" } });
  await prisma.developer.create({ data: { agencyId: nukhba.id, name: "بيت الأمل للمقاولات", isActive: false } });
  for (const p of proj) {
    const bA = await prisma.building.create({ data: { projectId: p.id, nameAr: "البرج A", floors: 12, sortOrder: 0 } });
    const bB = await prisma.building.create({ data: { projectId: p.id, nameAr: "البرج B", floors: 10, sortOrder: 1 } });
    const cashPlan = await prisma.paymentPlan.create({ data: { projectId: p.id, nameAr: "دفع كامل", downPaymentPct: 100, months: 0, noteAr: "خصم 5% عند الدفع الكامل" } });
    const instPlan = await prisma.paymentPlan.create({ data: { projectId: p.id, nameAr: "أقساط 5 سنوات", downPaymentPct: 20, months: 60, noteAr: "مقدمة 20% والباقي أقساط شهرية" } });
    for (let u = 1; u <= 8; u++) {
      const beds = int(2, 4);
      await prisma.unit.create({
        data: {
          projectId: p.id, code: `${String.fromCharCode(64 + Math.ceil(u / 4))}-${100 + u}`, areaSize: 90 + beds * 35, bedrooms: beds, bathrooms: beds > 2 ? 2 : 1,
          floor: int(1, 10), propertyTypeAr: "شقة", buildingId: u <= 4 ? bA.id : bB.id, paymentPlanId: u % 2 ? instPlan.id : cashPlan.id, sortOrder: u,
          priceIqd: BigInt((150 + beds * 40 + int(0, 60)) * 1_000_000), status: u === 3 ? "RESERVED" : "AVAILABLE",
        },
      });
    }
  }
  const units = await prisma.unit.findMany();
  await prisma.project.update({ where: { id: proj[0].id }, data: { isMetaDefault: true } });
  await prisma.metaForm.createMany({
    data: [
      { id: "1100223344556601", agencyId: nukhba.id, name: "نموذج أبراج المنصور الخضراء", assignedToId: rana.id, projectId: proj[1].id },
      { id: "1100223344556602", agencyId: nukhba.id, name: "نموذج حملة رمضان العامة" },
    ],
  });

  // ── Listings (marketplace) ──
  const LISTING_TITLES = [
    ["شقة مطلة على دجلة بثلاث غرف", "شقة", "SALE", "الجادرية"],
    ["بيت طابقين قرب ساحة اللقاء", "بيت", "SALE", "المنصور"],
    ["فيلا حديثة مع حديقة ومسبح", "فيلا", "SALE", "الحارثية"],
    ["شقة مفروشة للإيجار الشهري", "شقة", "RENT", "الكرادة"],
    ["بيت تراثي مرمم بشناشيل أصلية", "بيت", "SALE", "الأعظمية"],
    ["محل تجاري على شارع رئيسي", "محل تجاري", "RENT", "زيونة"],
    ["شقة عائلية بأربع غرف", "شقة", "SALE", "اليرموك"],
    ["أرض سكنية ٣٠٠ متر طابو صرف", "أرض", "SALE", "حي الجامعة"],
    ["مكتب إداري في برج تجاري", "مكتب", "RENT", "الكرادة"],
    ["بيت ركن بواجهتين", "بيت", "SALE", "البنوك"],
    ["شقة دوبلكس بإطلالة مفتوحة", "شقة", "SALE", "المنصور"],
    ["فيلا للإيجار للشركات", "فيلا", "RENT", "الجادرية"],
    ["شقة اقتصادية بغرفتين", "شقة", "SALE", "الغزالية"],
    ["بيت حديث البناء ٢٠٠ متر", "بيت", "SALE", "زيونة"],
  ] as const;
  const listings = [];
  for (const [i, [titleAr, type, purpose, district]] of LISTING_TITLES.entries()) {
    const rent = purpose === "RENT";
    const price = rent ? int(8, 30) * 100_000 : type === "فيلا" ? int(9, 16) * 100_000_000 : type === "أرض" ? int(3, 6) * 100_000_000 : int(14, 45) * 10_000_000;
    const review = i < 10 ? "APPROVED" : i < 12 ? "PENDING" : i === 12 ? "NEEDS_EDIT" : "PENDING";
    listings.push(
      await prisma.listing.create({
        data: {
          agencyId: i % 5 === 4 ? others[0].id : nukhba.id,
          referenceCode: `SHN-${2400 + i}`,
          titleAr, propertyTypeAr: type, purpose, districtAr: district,
          descriptionAr: `${titleAr} في ${district}. تشطيب حديث، قريب من الخدمات والمدارس، سند طابو صرف، جاهز للتسليم.`,
          priceAmount: BigInt(price), bedrooms: type === "أرض" || type === "محل تجاري" ? 0 : int(2, 5), bathrooms: int(1, 3),
          areaSize: type === "أرض" ? 300 : int(110, 420), imageUrl: `/listings/p${(i % 14) + 1}.webp`,
          isVerified: i < 6, status: i === 7 ? "RESERVED" : "AVAILABLE", reviewState: review,
          reviewNote: review === "NEEDS_EDIT" ? "الصور غير واضحة، يرجى رفع صور نهارية للواجهة." : null,
          viewsCount: int(40, 1900), ownerName: `${pick(FIRST)} ${pick(LAST)}`, ownerPhone: `+96477${int(10000000, 99999999)}`,
          createdAt: daysAgo(int(1, 80)),
        },
      }),
    );
  }
  const nukhbaListings = listings.filter((l) => l.agencyId === nukhba.id);

  // Verifications (field capture from the agent app).
  for (const l of nukhbaListings.slice(5, 9)) {
    await prisma.verification.create({
      data: { listingId: l.id, agentId: pick(agents).id, lat: 33.3 + rnd() * 0.05, lng: 44.36 + rnd() * 0.05, photoCount: int(4, 9), status: "PENDING", capturedAt: daysAgo(int(0, 3), 14) },
    });
  }

  // ── Clients, leads, activities ──
  const clients = [];
  const usedPhones = new Set<string>();
  const TAGS: [string, string][] = [["مستثمر", "petrol"], ["عائلة", "gain"], ["VIP", "ink"], ["مغترب", "deep"], ["شركة", "slate"]];
  const tagRows = [];
  for (const [name, color] of TAGS) tagRows.push(await prisma.tag.create({ data: { agencyId: nukhba.id, name, color } }));
  for (let i = 0; i < 42; i++) {
    let phone = "";
    do phone = `+9647${pick(["7", "8", "5"])}${int(10000000, 99999999)}`; while (usedPhones.has(phone));
    usedPhones.add(phone);
    clients.push(
      await prisma.client.create({
        data: {
          agencyId: nukhba.id, name: `${pick(FIRST)} ${pick(LAST)}`, phone,
          tags: i % 3 === 2 ? undefined : { connect: [{ id: pick(tagRows).id }] },
          notes: i % 4 === 0 ? "يفضّل التواصل مساءً عبر واتساب." : null,
          address: i % 3 === 0 ? `بغداد، ${pick(DISTRICTS)}` : null,
          nationalIdNo: i % 4 === 1 ? `1990${int(10000000, 99999999)}` : null,
          createdAt: daysAgo(int(1, 160)),
        },
      }),
    );
  }

  const SOURCES: LeadSource[] = ["LISTING", "LISTING", "LISTING", "META_ADS", "META_ADS", "WHATSAPP", "PHONE", "WALK_IN", "REFERRAL"];
  // Weighted toward a healthy funnel shape.
  const stagePlan = [
    ...Array(9).fill(stNew), ...Array(8).fill(stContacted), ...Array(6).fill(stViewing),
    ...Array(5).fill(stNegotiation), ...Array(9).fill(stWon), ...Array(5).fill(stLost),
  ];
  const leads = [];
  let wonIdx = 0;
  for (const [i, stage] of stagePlan.entries()) {
    const client = clients[i % clients.length];
    const agent = agents[i % 3];
    const fresh = stage.id === stNew.id;
    const created = fresh ? new Date(now.getTime() - int(4, 300) * 60_000) : daysAgo(stage.isWon ? int(175, 200) : stage.isLost ? int(20, 170) : int(1, 120));
    const responded = fresh ? (i % 3 === 0 ? new Date(created.getTime() + int(3, 9) * 60_000) : null) : new Date(created.getTime() + int(2, 40) * 60_000);
    const listing = pick(nukhbaListings);
    const project = stage.isWon || i % 3 === 0 ? pick(proj) : null;
    const source = pick(SOURCES);
    const open = !stage.isWon && !stage.isLost;
    const lead = await prisma.lead.create({
      data: {
        valueIqd: BigInt(int(15, 55) * 10_000_000),
        stars: open ? int(0, 3) : 0,
        stageEnteredAt: open ? past(daysAgo(int(0, 10), int(9, 17))) : created,
        lostReason: stage.isLost ? pick(["السعر أعلى من ميزانية العميل", "اشترى من مكتب آخر", "غيّر رأيه وأجّل الشراء", "لم يرد بعد عدة محاولات"]) : null,
        assignedAt: created,
        ...(source === "LISTING" ? { channel: pick(["CALL", "WHATSAPP", "WHATSAPP", "MESSAGE"] as const) } : {}),
        ...(source === "META_ADS" ? { metaLeadId: `92000${10000 + i}`, metaFormId: i % 2 ? "1100223344556601" : "1100223344556602" } : {}),
        agencyId: nukhba.id, clientId: client.id, stageId: stage.id, agentId: agent.id,
        listingId: project ? null : listing.id, projectId: project?.id ?? null,
        source, purpose: "SALE", budgetIqd: BigInt(int(12, 60) * 10_000_000),
        createdAt: created, slaDueAt: new Date(created.getTime() + 15 * 60_000),
        respondedAt: responded, responseTimeSeconds: responded ? Math.round((responded.getTime() - created.getTime()) / 1000) : null,
        // Spread wins over the last 6 months, with the newest few inside the current month.
        closedAt: stage.isWon ? (wonIdx++ < 4 ? daysAgo(int(0, Math.max(0, now.getDate() - 1))) : daysAgo(int(35, 170))) : stage.isLost ? new Date(created.getTime() + int(5, 25) * DAY) : null,
      },
    });
    // Follow-ups are activities with a due date (overdue / today / upcoming).
    if (open && !fresh) {
      const due = new Date(new Date(now.getTime() + int(-2, 4) * DAY).setHours(int(10, 18), pick([0, 30]), 0, 0));
      const note = pick(["اتصال متابعة بعد المعاينة", "إرسال عرض السعر على واتساب", "تأكيد موعد المعاينة", "متابعة رد المالك على السعر"]);
      await prisma.activity.create({ data: { agencyId: nukhba.id, leadId: lead.id, clientId: client.id, authorId: agent.id, type: pick(["CALL", "WHATSAPP", "MEETING"] as const), body: note, dueAt: due, createdAt: daysAgo(int(1, 4)) } });
      await prisma.lead.update({ where: { id: lead.id }, data: { nextActionAt: due, nextActionNote: note, lastActionAt: daysAgo(int(0, 7)) } });
    }
    leads.push({ ...lead, client, agent, project });
    if (!fresh) {
      await prisma.activity.createMany({
        data: [
          { agencyId: nukhba.id, leadId: lead.id, clientId: client.id, authorId: agent.id, type: "CALL", body: "تم الاتصال بالعميل وتحديد احتياجه.", createdAt: responded! },
          { agencyId: nukhba.id, leadId: lead.id, clientId: client.id, authorId: agent.id, type: "STAGE_CHANGE", body: `نُقل إلى «${stage.name}»`, createdAt: new Date(responded!.getTime() + DAY) },
        ],
      });
      if (open) {
        await prisma.activity.create({ data: { agencyId: nukhba.id, leadId: lead.id, clientId: client.id, authorId: agent.id, type: pick(["CALL", "WHATSAPP", "NOTE"] as const), body: pick(["أرسلت له صور العقار والسعر النهائي.", "العميل يطلب مهلة يومين للتفكير.", "اتفقنا على معاينة ثانية مع العائلة."]), createdAt: daysAgo(pick([0, 1, 2, 4, 6, 9, 14])) } });
      }
    }
  }

  // A lead that bounced twice (SLA timeouts) and two fresh ones with a running response timer.
  const freshLeads = leads.filter((l) => l.stageId === stNew.id && !l.respondedAt);
  if (freshLeads[0]) {
    const b = freshLeads[0];
    await prisma.lead.update({ where: { id: b.id }, data: { reassignmentCount: 2 } });
    await prisma.leadReassignment.createMany({
      data: [
        { agencyId: nukhba.id, leadId: b.id, fromUserId: saif.id, toUserId: hayder.id, reason: "SLA_TIMEOUT", createdAt: new Date(b.createdAt.getTime() + 15 * 60_000) },
        { agencyId: nukhba.id, leadId: b.id, fromUserId: hayder.id, toUserId: b.agent.id, reason: "SLA_TIMEOUT", createdAt: new Date(b.createdAt.getTime() + 30 * 60_000) },
      ],
    });
  }
  for (const [k, f] of freshLeads.slice(1, 3).entries()) {
    const c = new Date(now.getTime() - (3 + k * 4) * 60_000);
    await prisma.lead.update({ where: { id: f.id }, data: { createdAt: c, assignedAt: c, slaDueAt: new Date(c.getTime() + 15 * 60_000) } });
  }

  // RENT track: the rental agent's board.
  const rentListings = nukhbaListings.filter((l) => l.purpose === "RENT");
  const rentPlan = [0, 0, 1, 1, 2, 3, 4, 5];
  for (const [i, si] of rentPlan.entries()) {
    const st = rentStages[si];
    const client = clients[(i * 5 + 3) % clients.length];
    const created = si === 0 ? new Date(now.getTime() - int(20, 600) * 60_000) : daysAgo(int(2, 40));
    const responded = si === 0 ? null : new Date(created.getTime() + int(3, 30) * 60_000);
    const rl = await prisma.lead.create({
      data: {
        agencyId: nukhba.id, clientId: client.id, stageId: st.id, agentId: rentalAgent.id, track: "RENT", purpose: "RENT",
        listingId: rentListings[i % rentListings.length]?.id ?? null, source: pick(SOURCES),
        valueIqd: BigInt(int(8, 30) * 100_000), stars: int(0, 3), stageEnteredAt: past(daysAgo(int(0, 8))), assignedAt: created,
        createdAt: created, slaDueAt: new Date(created.getTime() + 15 * 60_000), respondedAt: responded,
        responseTimeSeconds: responded ? Math.round((responded.getTime() - created.getTime()) / 1000) : null,
        closedAt: st.isWon || st.isLost ? daysAgo(int(1, 10)) : null,
        lostReason: st.isLost ? "وجد شقة أقرب لعمله" : null, interest: "شقة مفروشة قريبة من الكرادة أو الجادرية",
      },
    });
    if (responded) await prisma.activity.create({ data: { agencyId: nukhba.id, leadId: rl.id, clientId: client.id, authorId: rentalAgent.id, type: "CALL", body: "تم الاتصال وتحديد موعد المعاينة.", createdAt: responded } });
  }

  // One transfer waiting for a manager's approval.
  const transferLead = leads.find((l) => l.agent.id === saif.id && l.stageId === stContacted.id);
  if (transferLead) {
    await prisma.dealTransfer.create({
      data: { agencyId: nukhba.id, leadId: transferLead.id, fromUserId: saif.id, toUserId: rana.id, requestedById: saif.id, note: "العميل يسكن قرب منطقة رنا ويفضّل التعامل معها." },
    });
  }

  await prisma.whatsappTemplate.createMany({
    data: [
      { agencyId: nukhba.id, sort: 0, name: "ترحيب", body: "أهلاً {name}، معك فريق النخبة العقارية. شكراً لتواصلك معنا، كيف نقدر نساعدك؟" },
      { agencyId: nukhba.id, sort: 1, name: "تأكيد معاينة", body: "مرحباً {name}، نؤكد موعد معاينة العقار. سنتواصل معك على {phone} قبل الموعد بساعة." },
      { agencyId: nukhba.id, sort: 2, name: "متابعة", body: "أهلاً {name}، حبينا نطمّن: هل ما زلت مهتماً بالعقار؟ عندنا خيارات جديدة تناسب ميزانيتك." },
      { agencyId: nukhba.id, sort: 3, name: "قائمة الأسعار", body: "{name}، أرسلنا لك قائمة الأسعار وخطط التقسيط للمشاريع المتوفرة. بانتظار رأيك." },
    ],
  });

  // ── Viewings around today ──
  const VSTAT: ViewingStatus[] = ["REQUESTED", "REQUESTED", "CONFIRMED", "CONFIRMED", "CONFIRMED", "COMPLETED", "COMPLETED", "NO_SHOW", "CANCELLED"];
  for (let i = 0; i < 16; i++) {
    const offset = int(-6, 7);
    const status = offset > 0 ? pick(["REQUESTED", "CONFIRMED", "CONFIRMED"] as ViewingStatus[]) : offset === 0 ? "CONFIRMED" : pick(VSTAT.slice(5));
    await prisma.viewing.create({
      data: {
        agencyId: nukhba.id, listingId: pick(nukhbaListings).id, clientId: pick(clients).id, agentId: pick(agents).id,
        scheduledAt: new Date(new Date(now.getTime() + offset * DAY).setHours(int(10, 18), pick([0, 30]), 0, 0)),
        status, note: i % 3 === 0 ? "يرغب بالمعاينة مع العائلة." : null,
        outcome: status === "COMPLETED" ? pick(["أعجبه العقار، ينتظر رأي الأسرة.", "طلب تخفيض ١٠ ملايين.", "مهتم جداً، سيعود لتوقيع العربون."]) : null,
      },
    });
  }

  // ── Sales from won leads (finance) ──
  const won = leads.filter((l) => l.stageId === stWon.id);
  let ref = 1000;
  for (const [i, l] of won.entries()) {
    const unit = units.filter((u) => u.projectId === l.project!.id)[i % 8];
    const total = Number(unit.priceIqd);
    const commissionPct = Number(l.project!.defaultCommissionPct);
    const isDraft = i === 1 || i === 3; // two fresh wins this month wait for the accountant
    const splitsIn = [
      { userId: l.agent.id, role: "AGENT" as const, percentage: 40, baseMode: "TOTAL" as const },
      { userId: manager.id, role: "MANAGER" as const, percentage: 10, baseMode: "REMAINDER" as const },
      ...(i % 3 === 0 ? [{ userId: referralPerson.id, role: "REFERRAL" as const, percentage: 5, baseMode: "REMAINDER" as const }] : []),
      ...(i === 4 ? [{ recipientName: l.client.name, role: "OWNER_CASHBACK" as const, percentage: 3, baseMode: "TOTAL" as const }] : []),
    ];
    await prisma.unit.update({ where: { id: unit.id }, data: { status: isDraft ? "RESERVED" : "SOLD" } });
    // ~1/3 of sales carry a developer top-up that joins the pool; ~1/4 pay a kickback to an outside office.
    const hasTopup = i % 3 === 0;
    const hasKickback = i % 4 === 2;
    const t = computeTotals({
      totalPriceIqd: total, commissionPct, adminFeePct: 5,
      topupPct: hasTopup ? 0.5 : 0, topupAffectsPool: hasTopup,
      kickbackPct: hasKickback ? 10 : 0, splits: splitsIn,
    });
    const topupReceived = hasTopup && !isDraft && i % 2 === 0;
    const kickbackPaid = hasKickback && !isDraft && i < 4;
    const saleDate = l.closedAt ?? daysAgo(10);
    const sale = await prisma.sale.create({
      data: {
        agencyId: nukhba.id, refNo: isDraft ? null : `S-${ref++}`, status: isDraft ? "DRAFT" : "CONFIRMED",
        leadId: l.id, projectId: l.project!.id, unitId: unit.id, customerId: l.client.id, saleDate: day(saleDate),
        totalPriceIqd: total, fxRateIqdPerUsd: 1310, commissionPct, commissionIqd: t.commissionIqd,
        adminFeePct: 5, adminFeeIqd: t.adminFeeIqd, netCommissionIqd: t.netCommissionIqd, companyShareIqd: t.companyShareIqd,
        topupPct: t.topupPct, topupIqd: t.topupIqd, topupAffectsPool: hasTopup, topupName: null, // in the pool: no separate recipient
        topupStatus: topupReceived ? "RECEIVED" : "PENDING", topupReceivedOn: topupReceived ? day(new Date(saleDate.getTime() + 14 * DAY)) : null,
        topupReceivedIqd: topupReceived ? t.topupIqd : null, topupMethod: topupReceived ? "BANK" : null,
        kickbackPct: t.kickbackPct, kickbackIqd: t.kickbackIqd, kickbackName: hasKickback ? partnerOffice.name : null,
        bookingPaymentDate: day(new Date(saleDate.getTime() - 5 * DAY)), contractDate: isDraft ? null : day(new Date(saleDate.getTime() + 3 * DAY)),
        createdById: zainab.id, lockedById: !isDraft && i < 3 ? owner.id : null,
        kickbackStatus: kickbackPaid ? "RECEIVED" : "PENDING", kickbackPaidOn: kickbackPaid ? day(new Date(saleDate.getTime() + 10 * DAY)) : null,
        kickbackPaidIqd: kickbackPaid ? t.kickbackIqd : null, kickbackMethod: kickbackPaid ? "CASH" : null,
        devCommissionStatus: isDraft ? "PENDING" : i % 3 === 2 ? "PARTIAL" : i % 3 === 1 ? "PENDING" : "RECEIVED",
        lockedAt: !isDraft && i < 3 ? saleDate : null, createdAt: saleDate,
      },
    });
    for (const sp of t.splits) {
      const split = await prisma.commissionSplit.create({
        data: {
          agencyId: nukhba.id, saleId: sale.id, userId: sp.userId ?? null, recipientName: sp.recipientName ?? null,
          role: sp.role, baseMode: sp.baseMode, position: sp.position, percentage: sp.percentage, baseIqd: sp.baseIqd, amountIqd: sp.amountIqd,
          paidAt: !isDraft && i % 3 === 0 ? past(new Date(saleDate.getTime() + 12 * DAY)) : null,
        },
      });
      if (!isDraft && i % 3 === 0) {
        await prisma.splitPayment.create({ data: { agencyId: nukhba.id, splitId: split.id, seq: 1, paidById: zainab.id, amountIqd: sp.amountIqd, paidOn: day(new Date(saleDate.getTime() + 12 * DAY)), method: pick<PayMethod>(["CASH", "ZAINCASH", "FIB"]) } });
      } else if (!isDraft && i % 3 === 2 && sp.role === "AGENT") {
        await prisma.splitPayment.create({ data: { agencyId: nukhba.id, splitId: split.id, seq: 1, paidById: zainab.id, amountIqd: Math.round(sp.amountIqd / 2), paidOn: day(new Date(saleDate.getTime() + 9 * DAY)), method: "CASH", notes: "دفعة أولى" } });
      }
    }
    if (!isDraft && i % 3 !== 1) {
      const expected = t.commissionIqd - t.adminFeeIqd;
      await prisma.commissionReceipt.create({
        data: { agencyId: nukhba.id, saleId: sale.id, seq: 1, receivedById: zainab.id, amountIqd: i % 3 === 2 ? Math.round(expected / 2) : expected, receivedOn: day(new Date(saleDate.getTime() + 7 * DAY)), method: "BANK" },
      });
    }
  }

  // ── Cash box ──
  const cat = async (direction: "IN" | "OUT", name: string) =>
    prisma.cashCategory.create({ data: { agencyId: nukhba.id, direction, name } });
  const rent = await cat("OUT", "إيجار المكتب");
  const salaries = await cat("OUT", "رواتب");
  const ads = await cat("OUT", "إعلانات ممولة");
  const utilities = await cat("OUT", "كهرباء ومولّدة");
  const misc = await cat("OUT", "مصاريف متفرقة");
  const rentIncome = await cat("IN", "عمولة إيجار");
  const valuation = await cat("IN", "خدمة تثمين");
  const capital = await cat("IN", "رصيد افتتاحي");
  await prisma.cashEntry.create({ data: { agencyId: nukhba.id, categoryId: capital.id, direction: "IN", amountIqd: 85_000_000, method: "BANK", description: "رصيد الصندوق عند بدء استخدام النظام", entryDate: day(daysAgo(180)) } });
  for (let m = 5; m >= 0; m--) {
    const base = daysAgo(m * 30 + 2);
    const rows: [string, "IN" | "OUT", number, PayMethod, string][] = [
      [rent.id, "OUT", 3_500_000, "CASH", "إيجار المكتب الشهري"],
      [salaries.id, "OUT", 9_200_000, "BANK", "رواتب الموظفين"],
      [ads.id, "OUT", int(12, 25) * 100_000, "QI_CARD", "حملة إعلانات انستغرام وفيسبوك"],
      [utilities.id, "OUT", int(4, 7) * 100_000, "CASH", "اشتراك المولّدة"],
      [misc.id, "OUT", int(1, 4) * 100_000, "CASH", "ضيافة وقرطاسية"],
      [rentIncome.id, "IN", int(15, 40) * 100_000, "CASH", "عمولة عقد إيجار شقة"],
      ...(m % 2 === 0 ? [[valuation.id, "IN", 750_000, "ZAINCASH", "تثمين عقار لعميل"] as [string, "IN", number, PayMethod, string]] : []),
    ];
    const counterparty: Record<string, { counterpartyName?: string; counterpartyUserId?: string; projectId?: string }> = {
      [rent.id]: { counterpartyName: "الحاج كاظم (مالك المكتب)" },
      [salaries.id]: { counterpartyUserId: pick(agents).id },
      [ads.id]: { counterpartyName: "Meta Ads", projectId: pick(proj).id },
      [utilities.id]: { counterpartyName: "مولّدة الحي" },
    };
    for (const [categoryId, direction, amountIqd, method, description] of rows) {
      await prisma.cashEntry.create({
        data: {
          agencyId: nukhba.id, categoryId, direction, amountIqd, method, description, entryDate: day(new Date(base.getTime() + int(0, 20) * DAY)),
          fxRateIqdPerUsd: 1310, amountUsd: Math.round((amountIqd / 1310) * 100) / 100, createdById: zainab.id, ...(counterparty[categoryId] ?? {}),
        },
      });
    }
  }
  // Entries typed in dollars (common for ads and big services).
  await prisma.cashEntry.create({ data: { agencyId: nukhba.id, categoryId: ads.id, direction: "OUT", enteredCurrency: "USD", amountUsd: 500, fxRateIqdPerUsd: 1315, amountIqd: 657_500, method: "QI_CARD", description: "تمويل إعلان تيك توك لمشروع دجلة ريزيدنس", counterpartyName: "TikTok Ads", projectId: proj[0].id, createdById: zainab.id, entryDate: day(daysAgo(6)) } });
  await prisma.cashEntry.create({ data: { agencyId: nukhba.id, categoryId: valuation.id, direction: "IN", enteredCurrency: "USD", amountUsd: 300, fxRateIqdPerUsd: 1312, amountIqd: 393_600, method: "CASH", description: "تثمين فيلا لعميل مغترب", counterpartyName: "د. سامر العاني", createdById: zainab.id, entryDate: day(daysAgo(3)) } });
  await cat("OUT", "صيانة المكتب"); // unused category: shows the delete option

  // ── Targets ──
  const period = now.toISOString().slice(0, 7);
  // Previous five months too, so the target-history chart has data.
  for (let m = 1; m <= 5; m++) {
    const d = new Date(now.getFullYear(), now.getMonth() - m, 1);
    const p = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    for (const ag of agents) await prisma.monthlyTarget.create({ data: { agencyId: nukhba.id, userId: ag.id, period: p, targetCount: int(2, 4) } });
  }
  for (const [i, ag] of agents.entries()) {
    await prisma.monthlyTarget.create({ data: { agencyId: nukhba.id, userId: ag.id, period, targetCount: [4, 3, 3][i] } });
  }

  // ── Admin: tickets & audit ──
  await prisma.supportTicket.createMany({
    data: [
      { kind: "report_listing", subject: "سعر غير واقعي لإعلان في المنصور", body: "الإعلان SHN-2409 يعرض بيتاً بسعر أقل من نصف سعر المنطقة.", fromName: "مصطفى الدليمي", fromPhone: "+9647812345678", status: "OPEN", createdAt: daysAgo(0, 9) },
      { kind: "complaint", subject: "المكتب لم يرد على الاتصال", body: "اتصلت ثلاث مرات بخصوص شقة في الكرادة ولم يرد أحد.", fromName: "هدى العزاوي", fromPhone: "+9647701239876", status: "OPEN", createdAt: daysAgo(1) },
      { kind: "support", subject: "لا أستطيع تعديل رقم الهاتف", body: "أريد تغيير رقم الهاتف المرتبط بحسابي.", fromName: "كرار الشمري", fromPhone: "+9647512341234", status: "IN_PROGRESS", createdAt: daysAgo(3) },
      { kind: "report_listing", subject: "الإعلان مكرر", body: "نفس البيت منشور مرتين بصور مختلفة.", fromName: "آية البياتي", fromPhone: "+9647809871234", status: "RESOLVED", adminNote: "تم حذف النسخة المكررة.", createdAt: daysAgo(8) },
    ],
  });
  await prisma.auditLog.createMany({
    data: [
      { actorName: "مشرف المنصة", action: "agency.suspend", targetType: "agency", targetId: others[4].id, summary: "إيقاف «الواحة للاستثمار العقاري»: إعلانات بأسعار وهمية", createdAt: daysAgo(6) },
      { actorName: "مشرف المنصة", action: "agency.request_completion", targetType: "agency", targetId: others[3].id, summary: "طلب استكمال من «مكتب الأعظمية الحديث»", createdAt: daysAgo(5) },
      { actorName: "مشرف المنصة", action: "listing.approve", targetType: "listing", summary: "نشر الإعلان SHN-2403", createdAt: daysAgo(2) },
      { actorName: "مشرف المنصة", action: "listing.needs_edit", targetType: "listing", summary: "طلب تعديل للإعلان SHN-2412", createdAt: daysAgo(1) },
    ],
  });

  await prisma.agency.update({ where: { id: nukhba.id }, data: { saleSeq: ref - 1 } });

  // ── Marketplace & admin demo content (Shnasheel parity) ──
  await prisma.agency.update({
    where: { id: nukhba.id },
    data: { hoursAr: "السبت إلى الخميس، ٩ص حتى ٧م", serviceAreasAr: "المنصور، الجادرية، الكرادة، اليرموك، الحارثية", websiteUrl: "https://nukhba-realestate.iq", appliedAt: daysAgo(172), reviewedAt: daysAgo(170) },
  });
  const FEATURES: [string, string, string, string][] = [
    ["parking", "موقف سيارات", "Parking", "Car"], ["elevator", "مصعد", "Elevator", "ArrowUpDown"], ["generator", "مولّدة", "Generator", "Zap"],
    ["garden", "حديقة", "Garden", "Trees"], ["pool", "مسبح", "Pool", "Waves"], ["central-ac", "تكييف مركزي", "Central AC", "AirVent"],
    ["security", "أمن وحراسة", "Security", "ShieldCheck"], ["kitchen", "مطبخ مجهز", "Fitted kitchen", "CookingPot"], ["internet", "إنترنت", "Internet", "Wifi"],
    ["balcony", "شرفة", "Balcony", "Sun"],
  ];
  const featureRows = [];
  for (const [i, [slug, labelAr, labelEn, icon]] of FEATURES.entries()) featureRows.push(await prisma.feature.create({ data: { slug, labelAr, labelEn, icon, sortOrder: i } }));
  const allListings = await prisma.listing.findMany({ orderBy: { referenceCode: "asc" } });
  for (const [i, l] of allListings.entries()) {
    const n = int(3, 6);
    const pics = Array.from({ length: n }, (_, k) => `/listings/p${((i + k) % 14) + 1}.webp`);
    await prisma.listingImage.createMany({ data: pics.map((url, k) => ({ listingId: l.id, url, sort: k })) });
    const feats = [...featureRows].sort(() => rnd() - 0.5).slice(0, int(3, 6));
    await prisma.listing.update({
      where: { id: l.id },
      data: {
        imageUrl: pics[0], photoCount: n, features: { connect: feats.map((f) => ({ id: f.id })) },
        availabilityConfirmedAt: ["AVAILABLE", "RESERVED"].includes(l.status) ? daysAgo(int(1, 5)) : null,
        isFeatured: i === 0 || i === 2,
        ...(i % 3 === 0 ? { mandateType: i % 2 ? "OPEN" : "EXCLUSIVE", commissionPct: 2, titleDeedNo: `${int(100, 999)}/${int(1000, 9999)}`, address: `بغداد، ${l.districtAr}، محلة ${int(600, 999)}` } : {}),
        ...(i === 1 ? { previousPrice: l.priceAmount + BigInt(25_000_000), priceChangedAt: daysAgo(3) } : {}),
      },
    });
  }
  // A near-duplicate of the first listing (another office, price within 2%): admin review warns about it.
  const dupSrc = allListings[0];
  await prisma.listing.create({
    data: {
      agencyId: others[0].id, referenceCode: "SHN-2490", titleAr: "شقة على دجلة ثلاث غرف نوم", descriptionAr: dupSrc.descriptionAr, propertyTypeAr: dupSrc.propertyTypeAr,
      purpose: dupSrc.purpose, priceAmount: (dupSrc.priceAmount * BigInt(102)) / BigInt(100), bedrooms: dupSrc.bedrooms, bathrooms: dupSrc.bathrooms, areaSize: dupSrc.areaSize,
      districtAr: dupSrc.districtAr, imageUrl: dupSrc.imageUrl, photoCount: 1, reviewState: "PENDING", createdAt: daysAgo(0, 8),
    },
  });
  for (const v of await prisma.verification.findMany()) {
    await prisma.verificationPhoto.createMany({ data: Array.from({ length: int(3, 6) }, (_, k) => ({ verificationId: v.id, url: `/listings/p${((k * 3 + 2) % 14) + 1}.webp` })) });
  }

  // An agency under review with uploaded documents (private files), a trial, and a listing it can't publish yet.
  const review = others[1];
  const docDir = path.join(process.cwd(), "storage", "private", review.id, "documents");
  await mkdir(docDir, { recursive: true });
  const docSvg = (title: string) =>
    Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="900" height="620"><rect width="900" height="620" fill="#f8fafc"/><rect x="30" y="30" width="840" height="560" fill="none" stroke="#0f766e" stroke-width="4"/><text x="450" y="120" font-family="Arial" font-size="44" text-anchor="middle" fill="#0f1f1c">${title}</text>${Array.from({ length: 8 }, (_, k) => `<rect x="90" y="${190 + k * 45}" width="${720 - (k % 3) * 120}" height="14" rx="7" fill="#cbd5e1"/>`).join("")}<circle cx="760" cy="500" r="50" fill="none" stroke="#b98a2e" stroke-width="5"/></svg>`);
  for (const [type, title] of [["license", "LICENSE / إجازة"], ["id", "NATIONAL ID"]] as const) {
    const name = `${type}-demo.webp`;
    await sharp(docSvg(title)).webp({ quality: 80 }).toFile(path.join(docDir, name));
    await prisma.agencyDocument.create({ data: { agencyId: review.id, type, url: `/files/${review.id}/documents/${name}` } });
  }
  await prisma.agency.update({ where: { id: review.id }, data: { appliedAt: daysAgo(2), trialEndsAt: new Date(now.getTime() + 12 * DAY), descriptionAr: "مكتب عقاري جديد في زيونة متخصص بالبيوت والشقق العائلية." } });
  await prisma.listing.create({
    data: {
      agencyId: review.id, referenceCode: "SHN-2491", titleAr: "بيت عائلي في زيونة ٢٥٠ متر", descriptionAr: "بيت طابقين، أربع غرف نوم، قريب من الشارع الرئيسي.", propertyTypeAr: "بيت", purpose: "SALE",
      priceAmount: BigInt(420_000_000), bedrooms: 4, bathrooms: 3, areaSize: 250, districtAr: "زيونة", imageUrl: "/listings/p4.webp", photoCount: 1, reviewState: "PENDING", createdAt: daysAgo(1),
    },
  });

  // CMS: home banners + legal pages.
  const listingForBanner = allListings[2];
  await prisma.homeBanner.createMany({
    data: [
      { titleAr: "اكتشف بيتك القادم في بغداد", subtitleAr: "آلاف العقارات الموثّقة من مكاتب معتمدة", imageUrl: "/listings/p12.webp", sortOrder: 0 },
      { titleAr: "فيلا مميزة في الحارثية", subtitleAr: "حديقة ومسبح وتشطيب حديث", imageUrl: "/listings/p3.webp", linkType: "listing", linkValue: listingForBanner.id, sortOrder: 1 },
      { titleAr: "سجّل مكتبك العقاري مجاناً", subtitleAr: "تجربة ١٤ يوماً لإدارة العملاء والمبيعات", imageUrl: "/listings/p11.webp", linkType: "url", linkValue: "https://shnasheel.iq/signup", sortOrder: 2 },
    ],
  });
  await prisma.legalDoc.createMany({
    data: [
      { slug: "privacy", titleAr: "سياسة الخصوصية", bodyAr: "نحترم خصوصيتك. لا نعرض رقم مالك العقار للعامة، ونستخدم بياناتك فقط لتقديم خدمات شناشيل وتحسينها." },
      { slug: "terms", titleAr: "شروط الاستخدام", bodyAr: "باستخدامك شناشيل توافق على نشر معلومات عقارية صحيحة، وعلى مراجعة الإعلانات قبل نشرها." },
      { slug: "about", titleAr: "عن شناشيل", bodyAr: "شناشيل منصة عقارية عراقية تربط الباحثين بالمكاتب المعتمدة، وتمنح الشركات نظاماً كاملاً لإدارة العملاء والمبيعات." },
    ],
  });

  // Tickets: link targets, close one.
  const tks = await prisma.supportTicket.findMany({ orderBy: { createdAt: "desc" } });
  const dupTarget = allListings.find((l) => l.referenceCode === "SHN-2409");
  if (tks[0] && dupTarget) await prisma.supportTicket.update({ where: { id: tks[0].id }, data: { targetType: "listing", targetId: dupTarget.id } });
  if (tks[1]) await prisma.supportTicket.update({ where: { id: tks[1].id }, data: { targetType: "agency", targetId: nukhba.id } });
  if (tks[3]) await prisma.supportTicket.update({ where: { id: tks[3].id }, data: { status: "CLOSED" } });

  // Viewings: one rescheduled and one rejected, with the note shown to the client.
  const vs = await prisma.viewing.findMany({ where: { agencyId: nukhba.id, status: "REQUESTED" }, take: 2 });
  if (vs[0]) await prisma.viewing.update({ where: { id: vs[0].id }, data: { status: "RESCHEDULED", agencyNote: "المالك مسافر، نقترح موعداً بعد يومين في نفس الوقت.", scheduledAt: new Date(vs[0].scheduledAt.getTime() + 2 * DAY) } });
  if (vs[1]) await prisma.viewing.update({ where: { id: vs[1].id }, data: { status: "REJECTED", agencyNote: "العقار محجوز حالياً لعميل آخر." } });

  // Owner's notification bell: a mix of read and unread.
  const notes: [string, string, string, boolean][] = [
    ["LEAD_ASSIGNED", "طلب جديد من إعلانات ميتا", "/app/leads", false],
    ["DRAFT_SALE", "مسودة بيع جديدة بانتظار الإكمال", "/app/sales?tab=drafts", false],
    ["DEAL_TRANSFER_REQUEST", "سيف العامري يطلب تحويل صفقة إلى رنا الخفاجي", "/app/transfers", false],
    ["MANAGER_ALERT", "طلب تأخر الرد عليه مرتين وأُعيد توزيعه", "/app/leads", false],
    ["ACTIVITY_DUE", "متابعة مستحقة خلال ساعة", "/app/followups", true],
    ["DEAL_STALE", "صفقة لم تتحرك منذ 3 أيام", "/app/pipeline/sale", true],
  ];
  for (const [k, [type, title, link, isRead]] of notes.entries()) {
    await prisma.notification.create({ data: { agencyId: nukhba.id, userId: owner.id, type: type as "SYSTEM", title, link, isRead, createdAt: new Date(now.getTime() - (k * 47 + 5) * 60_000) } });
  }

  // Agency logo for PDF letterheads (stored like any upload: WebP under ./storage/public).
  const logoDir = path.join(process.cwd(), "storage", "public", "logos");
  await mkdir(logoDir, { recursive: true });
  await sharp(path.join(process.cwd(), "public", "brand", "logo-horizontal-color.png")).resize(600, 600, { fit: "inside" }).webp({ quality: 85 }).toFile(path.join(logoDir, "nukhba.webp"));
  await prisma.agency.update({ where: { id: nukhba.id }, data: { logoUrl: "/media/logos/nukhba.webp" } });

  console.log("Seeded: 6 agencies, team of 6 at النخبة العقارية, %d leads, %d sales", leads.length, won.length);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
