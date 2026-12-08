import { redirect } from "next/navigation";
import { Inbox } from "lucide-react";
import { prisma } from "@/lib/db";
import { requireAgency, allowedTracks, isFinance, isManager, CRM } from "@/lib/session";
import { ensureDefaultStages, eligibleWhere, pipelineScope, trackFromSlug, trackSlug } from "@/lib/pipeline";
import { num } from "@/lib/money";
import { LinkButton, PageHeader, Tabs } from "@/components/ui";
import { Board, type BoardCard } from "../board";

// Closed (won/lost) columns show only recent closes so the board stays a working tool.
const CLOSED_DAYS = 30;
const closedSince = () => new Date(Date.now() - CLOSED_DAYS * 86_400_000);

export default async function PipelineBoard({ params }: PageProps<"/app/pipeline/[track]">) {
  const user = await requireAgency(CRM);
  const tracks = allowedTracks(user.role);
  const track = trackFromSlug((await params).track);
  if (!track || !tracks.includes(track)) redirect(`/app/pipeline/${trackSlug(tracks[0])}`);
  const a = user.agencyId;
  const manager = isManager(user.role);
  await ensureDefaultStages(a);

  const since = closedSince();
  const [stages, leads, projects, assignees, pendingTransfers] = await Promise.all([
    prisma.leadStage.findMany({ where: { agencyId: a, track }, orderBy: { sort: "asc" } }),
    prisma.lead.findMany({
      where: {
        ...pipelineScope(user),
        track,
        OR: [{ stage: { isWon: false, isLost: false } }, { closedAt: { gte: since } }],
      },
      orderBy: [{ stars: "desc" }, { stageEnteredAt: "asc" }],
      include: {
        client: { select: { id: true, name: true, phone: true, tags: { select: { id: true, name: true, color: true }, orderBy: { name: "asc" } } } },
        agent: { select: { id: true, name: true } },
        listing: { select: { titleAr: true } },
        project: { select: { id: true, nameAr: true } },
        transfers: { where: { status: "PENDING" }, take: 1, select: { id: true, requestedById: true, toUser: { select: { name: true } } } },
      },
      take: 2000,
    }),
    prisma.project.findMany({ where: { agencyId: a, isActive: true }, orderBy: { nameAr: "asc" }, select: { id: true, nameAr: true } }),
    prisma.user.findMany({ where: eligibleWhere(a, track), orderBy: { name: "asc" }, select: { id: true, name: true } }),
    manager ? prisma.dealTransfer.count({ where: { agencyId: a, status: "PENDING" } }) : 0,
  ]);

  // Freshness = the client's latest real contact (system rows and stage moves don't count).
  const clientIds = [...new Set(leads.map((l) => l.clientId))];
  const leadIds = leads.map((l) => l.id);
  const [lastActs, overdue] = await Promise.all([
    prisma.activity.groupBy({
      by: ["clientId"],
      where: { agencyId: a, clientId: { in: clientIds }, type: { notIn: ["SYSTEM", "STAGE_CHANGE", "ASSIGNMENT"] } },
      _max: { createdAt: true },
    }),
    prisma.activity.groupBy({
      by: ["leadId"],
      where: { agencyId: a, leadId: { in: leadIds }, isDone: false, dueAt: { lt: new Date() } },
      _count: true,
    }),
  ]);
  const lastAt = new Map(lastActs.map((x) => [x.clientId, x._max.createdAt]));
  const late = new Set(overdue.map((x) => x.leadId));

  const cards: BoardCard[] = leads.map((l) => ({
    id: l.id,
    stageId: l.stageId,
    clientId: l.client.id,
    client: l.client.name,
    phone: l.client.phone,
    tags: l.client.tags,
    listing: l.listing?.titleAr ?? null,
    projectId: l.project?.id ?? null,
    project: l.project?.nameAr ?? null,
    value: l.valueIqd != null ? num(l.valueIqd) : null,
    expectedClose: l.expectedClose ? l.expectedClose.toISOString().slice(0, 10) : null,
    stars: l.stars,
    agentId: l.agent?.id ?? null,
    agentName: l.agent?.name ?? null,
    stageSince: l.stageEnteredAt.toISOString(),
    lastActivityAt: lastAt.get(l.clientId)?.toISOString() ?? null,
    followUpLate: late.has(l.id),
    lostReason: l.lostReason,
    pending: l.transfers[0] ? { id: l.transfers[0].id, to: l.transfers[0].toUser.name, canCancel: manager || l.transfers[0].requestedById === user.id } : null,
  }));

  const rent = track === "RENT";
  return (
    <>
      <PageHeader
        title={rent ? "خط الإيجار" : "خط البيع"}
        description={
          rent
            ? "اسحب البطاقة إلى المرحلة التالية أو استخدم الأسهم. قيمة الصفقة هنا إيجار شهري."
            : "اسحب البطاقة إلى المرحلة التالية أو استخدم الأسهم. نقل الصفقة إلى «تم البيع» يرسل مسودة بيع إلى المحاسب."
        }
        actions={
          manager && (
            <LinkButton href="/app/transfers" variant="secondary">
              <Inbox className="size-4" /> طلبات التحويل
              {pendingTransfers > 0 && <span className="num rounded-full bg-flag px-1.5 text-micro text-white">{pendingTransfers}</span>}
            </LinkButton>
          )
        }
      />
      {tracks.length > 1 && (
        <Tabs
          active={track}
          items={[
            { key: "SALE", label: "مسار البيع", href: "/app/pipeline/sale" },
            { key: "RENT", label: "مسار الإيجار", href: "/app/pipeline/rent" },
          ]}
        />
      )}
      <Board
        key={track}
        track={track}
        stages={stages.map((s) => ({ id: s.id, name: s.name, color: s.color, isWon: s.isWon, isLost: s.isLost }))}
        initialCards={cards}
        projects={projects.map((p) => ({ value: p.id, label: p.nameAr }))}
        assignees={assignees}
        me={{ id: user.id, manager, finance: isFinance(user.role) }}
        closedDays={CLOSED_DAYS}
      />
    </>
  );
}
