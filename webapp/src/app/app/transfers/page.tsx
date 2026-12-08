import { ArrowLeftRight } from "lucide-react";
import { prisma } from "@/lib/db";
import { requireAgency, allowedTracks, isManager, CRM } from "@/lib/session";
import { trackSlug } from "@/lib/pipeline";
import { num } from "@/lib/money";
import { EmptyState, LinkButton, PageHeader, Tabs } from "@/components/ui";
import { TransferList, type TransferRow } from "./list";

export default async function TransfersPage({ searchParams }: PageProps<"/app/transfers">) {
  const user = await requireAgency(CRM);
  const manager = isManager(user.role);
  const tab = (await searchParams).tab === "history" ? "history" : "pending";
  const scope = {
    agencyId: user.agencyId,
    lead: { track: { in: allowedTracks(user.role) } },
    // Managers see every request; others see the ones they're part of.
    ...(manager ? {} : { OR: [{ requestedById: user.id }, { fromUserId: user.id }, { toUserId: user.id }] }),
  };
  const [rows, pendingCount] = await Promise.all([
    prisma.dealTransfer.findMany({
      where: { ...scope, status: tab === "pending" ? "PENDING" : { not: "PENDING" } },
      orderBy: tab === "pending" ? { createdAt: "asc" } : { decidedAt: "desc" },
      take: 200,
      include: {
        lead: { select: { id: true, track: true, valueIqd: true, client: { select: { name: true } }, stage: { select: { name: true } }, project: { select: { nameAr: true } } } },
        fromUser: { select: { name: true } },
        toUser: { select: { name: true } },
      },
    }),
    prisma.dealTransfer.count({ where: { ...scope, status: "PENDING" } }),
  ]);
  const people = await prisma.user.findMany({
    where: { agencyId: user.agencyId, id: { in: [...new Set(rows.flatMap((r) => [r.requestedById, r.decidedById].filter((x): x is string => !!x)))] } },
    select: { id: true, name: true },
  });
  const nameOf = new Map(people.map((p) => [p.id, p.name]));

  const items: TransferRow[] = rows.map((r) => ({
    id: r.id,
    leadId: r.lead.id,
    track: r.lead.track,
    trackHref: `/app/pipeline/${trackSlug(r.lead.track)}`,
    client: r.lead.client.name,
    stage: r.lead.stage.name,
    project: r.lead.project?.nameAr ?? null,
    value: r.lead.valueIqd != null ? num(r.lead.valueIqd) : null,
    from: r.fromUser.name,
    to: r.toUser.name,
    requestedBy: nameOf.get(r.requestedById) ?? "",
    mine: r.requestedById === user.id,
    status: r.status,
    note: r.note,
    decisionNote: r.decisionNote,
    decidedBy: r.decidedById ? (nameOf.get(r.decidedById) ?? null) : null,
    createdAt: r.createdAt.toISOString(),
    decidedAt: r.decidedAt?.toISOString() ?? null,
  }));

  return (
    <>
      <PageHeader
        title="طلبات تحويل الصفقات"
        description={manager ? "لا تنتقل الصفقة إلى موظف آخر إلا بموافقتك. راجع الطلب ثم وافق أو ارفض مع ذكر السبب." : "طلبات التحويل التي قدّمتها أو تخصّك."}
      />
      <Tabs
        active={tab}
        items={[
          { key: "pending", label: "بانتظار القرار", href: "/app/transfers", count: pendingCount },
          { key: "history", label: "السجل", href: "/app/transfers?tab=history" },
        ]}
      />
      {items.length === 0 ? (
        <div className="rounded-m border border-line bg-surface">
          <EmptyState
            icon={ArrowLeftRight}
            title={tab === "pending" ? "لا طلبات بانتظار القرار" : "لا طلبات محسومة بعد"}
            description="يُقدَّم طلب التحويل من قائمة البطاقة في خط المبيعات."
            action={<LinkButton href="/app/pipeline" variant="secondary">فتح خط المبيعات</LinkButton>}
          />
        </div>
      ) : (
        <TransferList items={items} manager={manager} />
      )}
    </>
  );
}
