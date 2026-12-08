import Link from "next/link";
import { ExternalLink, LifeBuoy, Phone } from "lucide-react";
import type { TicketStatus } from "@prisma/client";
import { prisma } from "@/lib/db";
import { requireAdmin } from "@/lib/session";
import { ago, fmtPhone } from "@/lib/format";
import { ticketStatusLabel } from "@/lib/labels";
import { Badge, EmptyState, Field, Num, PageHeader, Select, Tabs, Textarea, type Tone } from "@/components/ui";
import { ActionForm, SubmitButton } from "@/components/client";
import { updateTicket } from "./actions";
import { kindLabel } from "./kinds";

const kindTone: Record<string, Tone> = { report_listing: "flag", complaint: "warn", support: "petrol" };
const statusTone: Record<TicketStatus, Tone> = { OPEN: "warn", IN_PROGRESS: "petrol", RESOLVED: "gain", CLOSED: "neutral" };

const TABS: { key: string; label: string; status?: TicketStatus }[] = [
  { key: "open", label: "مفتوحة", status: "OPEN" },
  { key: "progress", label: "قيد المعالجة", status: "IN_PROGRESS" },
  { key: "resolved", label: "محلولة", status: "RESOLVED" },
  { key: "closed", label: "مغلقة", status: "CLOSED" },
  { key: "all", label: "الكل" },
];

export default async function TicketsPage({ searchParams }: PageProps<"/admin/tickets">) {
  await requireAdmin();
  const sp = await searchParams;
  const tab = TABS.find((t) => t.key === sp.tab) ?? TABS[0];

  const [groups, tickets] = await Promise.all([
    prisma.supportTicket.groupBy({ by: ["status"], _count: true }),
    prisma.supportTicket.findMany({ where: tab.status ? { status: tab.status } : {}, orderBy: { createdAt: tab.status === "RESOLVED" || tab.status === "CLOSED" ? "desc" : "asc" }, take: 100 }),
  ]);
  const ids = (type: string) => tickets.filter((t) => t.targetType === type && t.targetId).map((t) => t.targetId!);
  const [tListings, tAgencies] = await Promise.all([
    prisma.listing.findMany({ where: { id: { in: ids("listing") } }, select: { id: true, titleAr: true, referenceCode: true } }),
    prisma.agency.findMany({ where: { id: { in: ids("agency") } }, select: { id: true, nameAr: true } }),
  ]);
  const target = (t: (typeof tickets)[number]) => {
    if (t.targetType === "listing") {
      const l = tListings.find((x) => x.id === t.targetId);
      return l && { href: `/admin/listings?tab=all#${l.id}`, label: `الإعلان: ${l.titleAr} (${l.referenceCode})` };
    }
    if (t.targetType === "agency") {
      const a = tAgencies.find((x) => x.id === t.targetId);
      return a && { href: `/admin/agencies/${a.id}`, label: `الشركة: ${a.nameAr}` };
    }
    return null;
  };
  const count = (s?: TicketStatus) => (s ? groups.find((g) => g.status === s)?._count ?? 0 : groups.reduce((n, g) => n + g._count, 0));
  const statusOptions = (Object.keys(ticketStatusLabel) as TicketStatus[]).map((s) => ({ value: s, label: ticketStatusLabel[s] }));

  return (
    <>
      <PageHeader title="البلاغات والدعم" description="بلاغات المستخدمين عن الإعلانات والشكاوى وطلبات الدعم. الأقدم أولاً." />
      <Tabs active={tab.key} items={TABS.map((t) => ({ key: t.key, label: t.label, href: `/admin/tickets?tab=${t.key}`, count: count(t.status) }))} />

      {tickets.length === 0 ? (
        <div className="rounded-m border border-line bg-surface">
          <EmptyState icon={LifeBuoy} title={tab.status === "OPEN" ? "لا بلاغات مفتوحة" : "لا توجد بلاغات هنا"} description="البلاغات الجديدة من التطبيق والموقع تظهر هنا." />
        </div>
      ) : (
        <ul className="space-y-3">
          {tickets.map((t) => (
            <li key={t.id} className="grid gap-5 rounded-m border border-line bg-surface p-5 lg:grid-cols-[1fr_320px]">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge tone={kindTone[t.kind] ?? "neutral"}>{kindLabel[t.kind] ?? t.kind}</Badge>
                  <Badge tone={statusTone[t.status]}>{ticketStatusLabel[t.status]}</Badge>
                  <span className="text-micro text-slate">{ago(t.createdAt)}</span>
                </div>
                <h2 className="mt-2 text-bodyL font-semibold text-ink">{t.subject}</h2>
                <p className="mt-1 flex items-center gap-1.5 text-caption text-slate">
                  {t.fromName} <Phone className="size-3.5" />
                  <a href={`tel:${t.fromPhone}`} className="text-petrol hover:underline"><Num>{fmtPhone(t.fromPhone)}</Num></a>
                </p>
                {(() => {
                  const tg = target(t);
                  return tg ? (
                    <Link href={tg.href} className="mt-2 inline-flex items-center gap-1 text-caption text-petrol hover:underline">
                      <ExternalLink className="size-3.5" /> {tg.label}
                    </Link>
                  ) : t.targetType ? (
                    <p className="mt-2 text-caption text-slate">الهدف المرتبط لم يعد موجوداً</p>
                  ) : null;
                })()}
                <p className="mt-3 max-w-[70ch] whitespace-pre-line text-body leading-7 text-ink">{t.body}</p>
              </div>

              <ActionForm action={updateTicket} className="space-y-3 border-line lg:border-s lg:ps-5">
                <input type="hidden" name="id" value={t.id} />
                <Field label="الحالة">
                  <Select name="status" defaultValue={t.status} options={statusOptions} />
                </Field>
                <Field label="ملاحظة الإدارة">
                  <Textarea name="adminNote" defaultValue={t.adminNote ?? ""} placeholder="ما الذي تم بشأن هذا البلاغ؟" />
                </Field>
                <SubmitButton size="sm" className="w-full">حفظ التحديث</SubmitButton>
              </ActionForm>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
