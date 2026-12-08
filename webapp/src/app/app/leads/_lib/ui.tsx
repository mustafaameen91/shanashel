// Server-safe CRM bits shared by leads, pipeline and clients.
import type { ActivityType } from "@prisma/client";
import { AlarmClock, ArrowLeftRight, CalendarClock, CheckCircle2, Info, MessageCircle, Phone, StickyNote, Timer, Users } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { ago, fmtDateTime } from "@/lib/format";
import { stageTone } from "@/lib/labels";
import { Badge, EmptyState, Num, cx } from "@/components/ui";
import { SlaBar } from "@/components/crm/SlaBar";

export const activityMeta: Record<ActivityType, { label: string; icon: LucideIcon }> = {
  CALL: { label: "مكالمة", icon: Phone },
  WHATSAPP: { label: "واتساب", icon: MessageCircle },
  MEETING: { label: "اجتماع", icon: Users },
  NOTE: { label: "ملاحظة", icon: StickyNote },
  STAGE_CHANGE: { label: "تغيير مرحلة", icon: ArrowLeftRight },
  VIEWING: { label: "معاينة", icon: CalendarClock },
  SYSTEM: { label: "النظام", icon: Info },
  OTHER: { label: "أخرى", icon: StickyNote },
  ASSIGNMENT: { label: "إسناد", icon: Users },
};

/** 754 -> "12 د", 8000 -> "2 س 13 د" */
export function fmtDuration(seconds: number) {
  if (seconds < 60) return `${seconds} ث`;
  const m = Math.round(seconds / 60);
  if (m < 60) return `${m} د`;
  const h = Math.floor(m / 60);
  if (h < 24) return m % 60 ? `${h} س ${m % 60} د` : `${h} س`;
  return `${Math.round(h / 24)} يوم`;
}

export function StageChip({ name, color }: { name: string; color: string }) {
  return (
    <span className={cx("inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2 py-0.5 text-caption font-medium", stageTone[color]?.chip ?? stageTone.slate.chip)}>
      <span className={cx("size-1.5 rounded-full", stageTone[color]?.dot ?? stageTone.slate.dot)} />
      {name}
    </span>
  );
}

/** Live SLA state of a lead: late flag, waiting time, or the response time once answered. */
export function SlaState({
  createdAt,
  slaDueAt,
  respondedAt,
  responseTimeSeconds,
  closed,
  assignedAt,
}: {
  assignedAt?: Date | null;
  createdAt: Date;
  slaDueAt: Date | null;
  respondedAt: Date | null;
  responseTimeSeconds: number | null;
  closed?: boolean;
}) {
  if (respondedAt) {
    const fast = slaDueAt ? respondedAt <= slaDueAt : true;
    return (
      <span className="inline-flex items-center gap-1 text-caption text-slate">
        <span className={cx("size-1.5 rounded-full", fast ? "bg-gain" : "bg-flag")} />
        رد خلال <span className="font-medium text-ink">{fmtDuration(responseTimeSeconds ?? 0)}</span>
      </span>
    );
  }
  if (closed) return <span className="text-caption text-slate">أُغلق دون رد مسجّل</span>;
  if (slaDueAt && slaDueAt < new Date()) {
    return (
      <Badge tone="flag">
        <Timer className="size-3.5" /> متأخر {ago(slaDueAt).replace("منذ ", "")}
      </Badge>
    );
  }
  if (slaDueAt) return <SlaBar start={(assignedAt ?? createdAt).toISOString()} due={slaDueAt.toISOString()} />;
  return (
    <Badge tone="neutral">
      <Timer className="size-3.5" /> {ago(createdAt)}
    </Badge>
  );
}

export type TimelineItem = {
  id: string;
  type: ActivityType;
  body: string;
  createdAt: Date;
  author: { name: string } | null;
  context?: string | null;
  dueAt?: Date | null;
  isDone?: boolean;
};

/** Follow-up state chip: scheduled, overdue or done. */
export function DueBadge({ dueAt, isDone }: { dueAt: Date; isDone?: boolean }) {
  if (isDone) return <Badge tone="gain"><CheckCircle2 className="size-3.5" /> تمّت</Badge>;
  const late = dueAt < new Date();
  return (
    <Badge tone={late ? "flag" : "petrol"}>
      <AlarmClock className="size-3.5" /> {late ? "متأخرة" : "مجدولة"} <Num>{fmtDateTime(dueAt)}</Num>
    </Badge>
  );
}

export function Timeline({
  items,
  emptyHint,
  actions,
}: {
  items: TimelineItem[];
  emptyHint?: string;
  /** Per-item controls (done / reschedule / delete), rendered at the end of the row. */
  actions?: (item: TimelineItem) => React.ReactNode;
}) {
  if (items.length === 0) {
    return <EmptyState icon={StickyNote} title="لا نشاطات بعد" description={emptyHint ?? "سجّل أول مكالمة أو ملاحظة لتبدأ سجل المتابعة."} />;
  }
  return (
    <ol className="relative space-y-5 before:absolute before:inset-y-2 before:start-[15px] before:w-px before:bg-line">
      {items.map((a) => {
        const meta = activityMeta[a.type];
        const Icon = meta.icon;
        const extra = actions?.(a);
        const system = a.type === "SYSTEM" || a.type === "STAGE_CHANGE" || a.type === "ASSIGNMENT";
        return (
          <li key={a.id} className="relative flex gap-3">
            <span
              className={cx(
                "relative z-10 grid size-8 shrink-0 place-items-center rounded-full border border-line",
                system ? "bg-paper text-slate" : "bg-petrol/10 text-petrol",
              )}
            >
              <Icon className="size-4" strokeWidth={1.75} />
            </span>
            <div className="min-w-0 flex-1 pt-1">
              <p className="flex flex-wrap items-center gap-x-2 text-caption text-slate">
                <span className="font-medium text-ink">{a.author?.name ?? "النظام"}</span>
                <span>{meta.label}</span>
                {a.context && <span>· {a.context}</span>}
                <span className="ms-auto text-micro" title={fmtDateTime(a.createdAt)}>
                  {ago(a.createdAt)}
                </span>
              </p>
              <p className={cx("mt-1 whitespace-pre-line", system ? "text-caption text-slate" : "text-body text-ink", a.isDone && "text-slate line-through decoration-slate/40")}>{a.body}</p>
              {(a.dueAt || extra) && (
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  {a.dueAt && <DueBadge dueAt={a.dueAt} isDone={a.isDone} />}
                  {extra}
                </div>
              )}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
