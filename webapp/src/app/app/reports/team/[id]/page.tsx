import Link from "next/link";
import { notFound } from "next/navigation";
import { Activity as ActivityIcon, CircleX, HandCoins, Inbox, Trophy, UserRound } from "lucide-react";
import { prisma } from "@/lib/db";
import { requireAgency, MANAGERS } from "@/lib/session";
import { fmtCompact, fmtNum, num } from "@/lib/money";
import { ago, fmtDate, fmtDateTime } from "@/lib/format";
import { roleLabel, stageTone, trackLabel } from "@/lib/labels";
import { Avatar, Badge, Card, EmptyState, LinkButton, Num, PageHeader, Stat, cx } from "@/components/ui";

const activityLabel: Record<string, string> = {
  NOTE: "ملاحظة", CALL: "اتصال", WHATSAPP: "واتساب", MEETING: "اجتماع", STAGE_CHANGE: "تغيير مرحلة", VIEWING: "معاينة", SYSTEM: "النظام", OTHER: "أخرى", ASSIGNMENT: "إسناد",
};

export default async function EmployeePipelinePage({ params }: PageProps<"/app/reports/team/[id]">) {
  const user = await requireAgency(MANAGERS);
  const a = user.agencyId;
  const { id } = await params;
  const person = await prisma.user.findFirst({ where: { id, agencyId: a }, select: { id: true, name: true, role: true, phone: true, isActive: true } });
  if (!person) notFound();

  const [leads, stages, activities] = await Promise.all([
    prisma.lead.findMany({
      where: { agencyId: a, agentId: id },
      orderBy: { updatedAt: "desc" },
      select: {
        id: true, track: true, valueIqd: true, stars: true, stageId: true, stageEnteredAt: true, closedAt: true, updatedAt: true, respondedAt: true,
        client: { select: { name: true } },
        project: { select: { nameAr: true } },
        stage: { select: { isWon: true, isLost: true, name: true } },
      },
    }),
    prisma.leadStage.findMany({ where: { agencyId: a }, orderBy: [{ track: "asc" }, { sort: "asc" }] }),
    prisma.activity.findMany({
      where: { agencyId: a, authorId: id },
      orderBy: { createdAt: "desc" },
      take: 30,
      select: { id: true, type: true, body: true, createdAt: true, dueAt: true, isDone: true, leadId: true, client: { select: { name: true } } },
    }),
  ]);

  const open = leads.filter((l) => !l.stage.isWon && !l.stage.isLost);
  const won = leads.filter((l) => l.stage.isWon);
  const lost = leads.filter((l) => l.stage.isLost);
  const value = (ls: typeof leads) => ls.reduce((t, l) => t + num(l.valueIqd), 0);
  const tracks = new Set(leads.map((l) => l.track));
  const columns = stages
    .filter((s) => !s.isWon && !s.isLost && tracks.has(s.track))
    .map((s) => ({ ...s, items: open.filter((l) => l.stageId === s.id) }));
  const recentClosed = leads.filter((l) => l.stage.isWon || l.stage.isLost).slice(0, 10);
  const conv = won.length + lost.length ? Math.round((won.length / (won.length + lost.length)) * 100) : null;

  return (
    <>
      <PageHeader
        title={person.name}
        description={<>{roleLabel[person.role]} · خط المبيعات الكامل لهذا الشخص{!person.isActive && " · حساب موقوف"}</>}
        back={{ href: "/app/reports/team", label: "أداء الفريق" }}
        actions={<LinkButton href={`/app/people/${person.id}`} variant="secondary"><UserRound className="size-4" /> الملف الشخصي</LinkButton>}
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="طلبات مفتوحة" icon={Inbox} value={<Num>{open.length}</Num>} hint={<><Num>{open.filter((l) => !l.respondedAt).length}</Num> بانتظار أول رد</>} />
        <Stat label="قيمة المفتوحة" icon={HandCoins} value={fmtCompact(value(open))} hint="مجموع قيمة الصفقة" />
        <Stat label="رابحة" icon={Trophy} value={<Num>{won.length}</Num>} hint={<>بقيمة <Num>{fmtCompact(value(won))}</Num></>} />
        <Stat label="خاسرة" icon={CircleX} value={<Num>{lost.length}</Num>} hint={conv == null ? "لا طلبات مغلقة" : <>التحويل <Num>{`${conv}%`}</Num></>} />
      </div>

      <Card className="mt-6" title="الطلبات المفتوحة حسب المرحلة">
        {columns.length === 0 || open.length === 0 ? (
          <EmptyState icon={Inbox} title="لا طلبات مفتوحة" description="الطلبات المُسندة لهذا الشخص ستظهر هنا حسب مرحلتها." />
        ) : (
          <div className="flex gap-3 overflow-x-auto pb-2">
            {columns.map((c) => (
              <div key={c.id} className="w-60 shrink-0 rounded-m bg-paper p-3">
                <div className="mb-2 flex items-center justify-between gap-2 text-caption">
                  <span className="flex items-center gap-1.5 font-medium text-ink">
                    <span className={cx("size-2 rounded-full", stageTone[c.color]?.dot ?? "bg-slate")} /> {c.name}
                    {tracks.size > 1 && <span className="text-micro text-slate">({trackLabel[c.track]})</span>}
                  </span>
                  <Num className="text-slate">{c.items.length}</Num>
                </div>
                <p className="mb-2 text-micro text-slate"><Num>{fmtCompact(value(c.items))}</Num></p>
                <ul className="space-y-2">
                  {c.items.map((l) => (
                    <li key={l.id}>
                      <Link href={`/app/leads/${l.id}`} className="block rounded-s bg-surface px-3 py-2 ring-1 ring-line/80 hover:ring-petrol/40">
                        <p className="truncate text-caption font-medium text-ink">{l.client.name}</p>
                        <p className="truncate text-micro text-slate">
                          {l.project?.nameAr ?? "بدون مشروع"} · منذ دخول المرحلة {ago(l.stageEnteredAt).replace("منذ ", "")}
                        </p>
                        {l.valueIqd != null && <Num className="text-micro text-ink">{fmtNum(l.valueIqd)}</Num>}
                      </Link>
                    </li>
                  ))}
                  {c.items.length === 0 && <li className="py-2 text-center text-micro text-slate">لا شيء</li>}
                </ul>
              </div>
            ))}
          </div>
        )}
      </Card>

      <div className="mt-6 grid gap-6 xl:grid-cols-2">
        <Card title="آخر الطلبات المغلقة" bodyClassName="p-0">
          {recentClosed.length === 0 ? (
            <EmptyState icon={Trophy} title="لا طلبات مغلقة بعد" />
          ) : (
            <ul className="divide-y divide-line">
              {recentClosed.map((l) => (
                <li key={l.id}>
                  <Link href={`/app/leads/${l.id}`} className="flex items-center gap-3 px-5 py-3 hover:bg-paper/70">
                    <Avatar name={l.client.name} size="sm" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium text-ink">{l.client.name}</p>
                      <p className="truncate text-caption text-slate">{l.project?.nameAr ?? "بدون مشروع"} · <bdi>{fmtDate(l.closedAt ?? l.updatedAt)}</bdi></p>
                    </div>
                    {l.valueIqd != null && <Num className="text-caption text-ink">{fmtCompact(l.valueIqd)}</Num>}
                    <Badge tone={l.stage.isWon ? "gain" : "flag"}>{l.stage.isWon ? "رابحة" : "خاسرة"}</Badge>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card title="آخر 30 نشاطاً" bodyClassName="p-0">
          {activities.length === 0 ? (
            <EmptyState icon={ActivityIcon} title="لا نشاطات مسجّلة" />
          ) : (
            <ul className="max-h-[520px] divide-y divide-line overflow-y-auto">
              {activities.map((x) => (
                <li key={x.id} className="flex gap-3 px-5 py-3 text-caption">
                  <Badge tone={x.dueAt && !x.isDone ? "warn" : "neutral"}>{activityLabel[x.type] ?? x.type}</Badge>
                  <div className="min-w-0 flex-1">
                    {x.client && (x.leadId ? <Link href={`/app/leads/${x.leadId}`} className="font-medium text-ink hover:text-petrol">{x.client.name}</Link> : <span className="font-medium text-ink">{x.client.name}</span>)}
                    <p className="truncate text-slate">{x.body}</p>
                  </div>
                  <span className="shrink-0 text-micro text-slate"><bdi>{fmtDateTime(x.createdAt)}</bdi></span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </>
  );
}
