"use client";
import { useEffect, useMemo, useState, useTransition } from "react";
import Link from "next/link";
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  AlarmClock, AlertCircle, ArrowLeftRight, Building2, CheckCircle2, ChevronDown, ChevronLeft, ChevronRight, Clock3,
  ExternalLink, Hourglass, MessageCircle, MoreVertical, Pencil, Phone, Plus, Receipt, Search, Star, ThumbsDown,
  Trophy, Undo2, UserRound, X,
} from "lucide-react";
import { Dialog, SubmitButton } from "@/components/client";
import { Avatar, Field, Input, LinkButton, Num, Select, Textarea, btn, cx, inputClass } from "@/components/ui";
import { fmtCompact } from "@/lib/money";
import { fmtPhone } from "@/lib/format";
import { stageTone } from "@/lib/labels";
import { createDeal, markLost, markWon, moveLead, saveDeal, setProject, setStars } from "./actions";
import { cancelTransfer, requestTransfer } from "../transfers/actions";

export type BoardCard = {
  id: string;
  stageId: string;
  clientId: string;
  client: string;
  phone: string;
  tags: { id: string; name: string; color: string }[];
  listing: string | null;
  projectId: string | null;
  project: string | null;
  value: number | null;
  expectedClose: string | null;
  stars: number;
  agentId: string | null;
  agentName: string | null;
  stageSince: string;
  lastActivityAt: string | null;
  followUpLate: boolean;
  lostReason: string | null;
  pending: { id: string; to: string; canCancel: boolean } | null;
};
type Stage = { id: string; name: string; color: string; isWon: boolean; isLost: boolean };
type Opt = { value: string; label: string };
type Person = { id: string; name: string };
type Me = { id: string; manager: boolean; finance: boolean };
type Res = { ok: true; message?: string; draftSaleId?: string | null; draftRemoved?: boolean; stageName?: string } | { ok: false; error: string };

// ── Freshness: days since the client's last real contact ───────────────────
type Fresh = "green" | "amber" | "red" | "grey";
const FRESH_ORDER: Fresh[] = ["green", "amber", "red", "grey"];
// shortcut: no amber token exists, so "cooling" is a half-strength flag; switch when the token set gains a warning colour.
const freshMeta: Record<Fresh, { label: string; bg: string }> = {
  green: { label: "تواصل حديث (يومان أو أقل)", bg: "bg-gain" },
  amber: { label: "يبرد (حتى 5 أيام)", bg: "bg-flag/45" },
  red: { label: "مهمل (أكثر من 5 أيام)", bg: "bg-flag" },
  grey: { label: "بلا أي تواصل", bg: "bg-line" },
};
function freshOf(iso: string | null): Fresh {
  if (!iso) return "grey";
  const d = (Date.now() - new Date(iso).getTime()) / 86_400_000;
  return d <= 2 ? "green" : d <= 5 ? "amber" : "red";
}
const daysSince = (iso: string) => Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000));
function daysLabel(n: number) {
  if (n <= 0) return "اليوم";
  if (n === 1) return "يوم";
  if (n === 2) return "يومان";
  if (n <= 10) return `${n} أيام`;
  return `${n} يوماً`;
}
const byPriority = (a: BoardCard, b: BoardCard) => b.stars - a.stars || a.stageSince.localeCompare(b.stageSince);
const waLink = (phone: string) => `https://wa.me/${phone.replace(/\D/g, "")}`;

type ModalIn = { kind: "edit" | "project" | "won" | "lost" | "transfer"; card: BoardCard } | { kind: "new"; stageId: string };
type Modal = ModalIn & { n: number };

export function Board({
  track,
  stages,
  initialCards,
  projects,
  assignees,
  me,
  closedDays,
}: {
  track: "SALE" | "RENT";
  stages: Stage[];
  initialCards: BoardCard[];
  projects: Opt[];
  assignees: Person[];
  me: Me;
  closedDays: number;
}) {
  // Server data wins after every revalidation; local state only carries optimistic moves.
  const [cards, setCards] = useState(initialCards);
  const [seen, setSeen] = useState(initialCards);
  if (seen !== initialCards) {
    setSeen(initialCards);
    setCards(initialCards);
  }
  const [activeId, setActiveId] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const [project, setProjectFilter] = useState("");
  const [tag, setTag] = useState("");
  const [agent, setAgent] = useState("");
  const [fresh, setFresh] = useState<Fresh | "">("");
  const [colFresh, setColFresh] = useState<Record<string, Fresh | undefined>>({});
  const [modal, setModal] = useState<Modal | null>(null);
  const [toast, setToast] = useState<{ text: string; error?: boolean } | null>(null);
  const [draft, setDraft] = useState<{ saleId: string; client: string } | null>(null);
  const [, startTransition] = useTransition();
  const [n, setN] = useState(0);
  const open = (m: ModalIn) => {
    setN(n + 1);
    setModal({ ...m, n: n + 1 });
  };

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 4000);
    return () => clearTimeout(t);
  }, [toast]);

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }), useSensor(KeyboardSensor));
  const rent = track === "RENT";
  const firstOpen = stages.find((s) => !s.isWon && !s.isLost) ?? stages[0];

  const tags = useMemo(() => {
    const m = new Map<string, string>();
    for (const c of cards) for (const t of c.tags) m.set(t.id, t.name);
    return [...m].map(([value, label]) => ({ value, label })).sort((a, b) => a.label.localeCompare(b.label, "ar"));
  }, [cards]);

  const matches = (c: BoardCard) => {
    const needle = q.trim();
    if (needle) {
      const digits = needle.replace(/\D/g, "");
      const hay = [c.client, c.listing ?? "", c.project ?? ""].join(" ");
      const phoneHit = digits.length >= 3 && (c.phone.replace(/\D/g, "").includes(digits) || c.phone.replace(/\D/g, "").includes(digits.replace(/^0/, "")));
      if (!hay.includes(needle) && !phoneHit) return false;
    }
    if (project && (project === "none" ? c.projectId : c.projectId !== project)) return false;
    if (tag && !c.tags.some((t) => t.id === tag)) return false;
    if (agent && (agent === "none" ? c.agentId : c.agentId !== agent)) return false;
    if (fresh && freshOf(c.lastActivityAt) !== fresh) return false;
    return true;
  };
  const filtered = cards.filter(matches);
  const activeFilters = [q.trim(), project, tag, agent, fresh].filter(Boolean).length + Object.values(colFresh).filter(Boolean).length;
  const clearFilters = () => {
    setQ("");
    setProjectFilter("");
    setTag("");
    setAgent("");
    setFresh("");
    setColFresh({});
  };

  function handle(r: Res, card?: BoardCard) {
    if (!r.ok) {
      setToast({ text: r.error, error: true });
      return false;
    }
    if (r.draftSaleId && card) {
      if (me.finance) setDraft({ saleId: r.draftSaleId, client: card.client });
      setToast({ text: "أُنشئت مسودة بيع للمحاسب" });
    } else if (r.draftRemoved) setToast({ text: "حُذفت مسودة البيع لأن الصفقة خرجت من مرحلة الفوز" });
    else if (r.message) setToast({ text: r.message });
    else if (r.stageName) setToast({ text: `نُقلت إلى «${r.stageName}»` });
    return true;
  }

  /** Every move goes here: closing stages need a confirmation (won) or a reason (lost). */
  function moveTo(card: BoardCard, stageId: string) {
    const target = stages.find((s) => s.id === stageId);
    if (!target || card.stageId === stageId) return;
    if (target.isWon) return open({ kind: "won", card });
    if (target.isLost) return open({ kind: "lost", card });
    const before = cards;
    setCards((cs) => cs.map((c) => (c.id === card.id ? { ...c, stageId, stageSince: new Date().toISOString() } : c)));
    startTransition(async () => {
      const r = await moveLead(card.id, stageId);
      if (!r.ok) setCards(before);
      handle(r, card);
    });
  }
  function step(card: BoardCard, dir: -1 | 1) {
    const i = stages.findIndex((s) => s.id === card.stageId);
    const target = stages[i + dir];
    if (target) moveTo(card, target.id);
  }
  function rate(card: BoardCard, value: number) {
    const stars = card.stars === value ? 0 : value;
    const before = cards;
    setCards((cs) => cs.map((c) => (c.id === card.id ? { ...c, stars } : c)));
    startTransition(async () => {
      const r = await setStars(card.id, stars);
      if (!r.ok) setCards(before);
      handle(r);
    });
  }
  function cancel(card: BoardCard) {
    if (!card.pending) return;
    startTransition(async () => {
      handle(await cancelTransfer(card.pending!.id));
    });
  }

  function onDragEnd(e: DragEndEvent) {
    setActiveId(null);
    const card = cards.find((c) => c.id === e.active.id);
    if (card && e.over?.id) moveTo(card, String(e.over.id));
  }
  const active = activeId ? cards.find((c) => c.id === activeId) : null;
  const cardName = (id: unknown) => cards.find((c) => c.id === id)?.client ?? "";
  const stageName = (id: unknown) => stages.find((s) => s.id === id)?.name ?? "";
  // Screen-reader copy for drag and drop, in Arabic (dnd-kit defaults are English).
  const accessibility = {
    screenReaderInstructions: { draggable: "لالتقاط البطاقة اضغط مسافة، ثم حرّكها بالأسهم، واضغط مسافة للإفلات أو Escape للإلغاء. أو استخدم أزرار المرحلة السابقة والتالية." },
    announcements: {
      onDragStart: ({ active }: { active: { id: unknown } }) => `التُقطت بطاقة ${cardName(active.id)}`,
      onDragOver: ({ over }: { over: { id: unknown } | null }) => (over ? `فوق مرحلة ${stageName(over.id)}` : "خارج المراحل"),
      onDragEnd: ({ active, over }: { active: { id: unknown }; over: { id: unknown } | null }) => (over ? `أُفلتت بطاقة ${cardName(active.id)} في مرحلة ${stageName(over.id)}` : "أُلغي النقل"),
      onDragCancel: () => "أُلغي النقل",
    },
  };
  const actions: CardActions = { moveTo, step, rate, cancel, open };

  return (
    <>
      {draft && (
        <div role="status" className="mb-4 flex flex-wrap items-center gap-3 rounded-m border border-gain/30 bg-gain/5 px-4 py-3">
          <Receipt className="size-5 text-gain" />
          <p className="min-w-0 flex-1 text-body text-ink">
            أُنشئت مسودة بيع لصفقة <b>{draft.client}</b>. أكمل السعر والعمولة ثم أكّدها.
          </p>
          <LinkButton href={`/app/sales/${draft.saleId}`} size="sm">فتح المسودة</LinkButton>
          <button type="button" onClick={() => setDraft(null)} className={btn("ghost", "sm")} aria-label="إغلاق">
            <X className="size-4" />
          </button>
        </div>
      )}

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <div className="relative w-full max-w-xs">
          <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-slate" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="ابحث بالاسم أو الهاتف أو العقار" aria-label="بحث" className={cx(inputClass, "ps-9")} />
        </div>
        <FilterSelect label="المشروع" value={project} onChange={setProjectFilter} options={[{ value: "", label: "كل المشاريع" }, ...projects, { value: "none", label: "بدون مشروع" }]} />
        {tags.length > 0 && <FilterSelect label="وسم العميل" value={tag} onChange={setTag} options={[{ value: "", label: "كل الوسوم" }, ...tags]} />}
        {me.manager && (
          <FilterSelect
            label="الموظف"
            value={agent}
            onChange={setAgent}
            options={[{ value: "", label: "كل الموظفين" }, ...assignees.map((a) => ({ value: a.id, label: a.name })), { value: "none", label: "غير مُسند" }]}
          />
        )}
        <FilterSelect
          label="حداثة التواصل"
          value={fresh}
          onChange={(v) => setFresh(v as Fresh | "")}
          options={[{ value: "", label: "كل الحالات" }, ...FRESH_ORDER.map((f) => ({ value: f, label: freshMeta[f].label }))]}
        />
        {activeFilters > 0 && (
          <button type="button" onClick={clearFilters} className={btn("ghost", "sm")}>
            <X className="size-4" /> مسح التصفية (<Num>{activeFilters}</Num>)
          </button>
        )}
        <span className="ms-auto">
          <button type="button" onClick={() => open({ kind: "new", stageId: firstOpen?.id ?? "" })} className={btn("primary")} disabled={!firstOpen}>
            <Plus className="size-4" /> صفقة جديدة
          </button>
        </span>
      </div>

      {cards.length === 0 && (
        <p className="mb-3 rounded-m border border-dashed border-line bg-surface px-4 py-3 text-caption text-slate">
          لا صفقات في {rent ? "مسار الإيجار" : "مسار البيع"} بعد. أضف أول صفقة من زر «إضافة» في أي مرحلة، أو حوّل طلباً وارداً إلى هذا المسار.
        </p>
      )}
      {cards.length > 0 && filtered.length === 0 && (
        <p className="mb-3 rounded-m border border-dashed border-line bg-surface px-4 py-3 text-caption text-slate">
          لا صفقات تطابق التصفية الحالية.{" "}
          <button type="button" onClick={clearFilters} className="font-medium text-petrol hover:underline">مسح التصفية</button>
        </p>
      )}

      <DndContext id={`pipeline-${track}`} accessibility={accessibility} sensors={sensors} onDragStart={(e) => setActiveId(String(e.active.id))} onDragEnd={onDragEnd} onDragCancel={() => setActiveId(null)}>
        <div className="-mx-1 flex gap-3 overflow-x-auto px-1 pb-4">
          {stages.map((s, i) => {
            const all = filtered.filter((c) => c.stageId === s.id);
            const colFilter = colFresh[s.id];
            const shown = (colFilter ? all.filter((c) => freshOf(c.lastActivityAt) === colFilter) : all).sort(byPriority);
            return (
              <Column
                key={s.id}
                stage={s}
                all={all}
                cards={shown}
                colFilter={colFilter}
                onColFilter={(f) => setColFresh((m) => ({ ...m, [s.id]: m[s.id] === f ? undefined : f }))}
                onAdd={() => open({ kind: "new", stageId: s.id })}
                closedDays={closedDays}
                rent={rent}
                render={(c) => (
                  <DraggableCard
                    key={c.id}
                    card={c}
                    dimmed={c.id === activeId}
                    canPrev={i > 0}
                    canNext={i < stages.length - 1}
                    stages={stages}
                    showAgent={me.manager}
                    rent={rent}
                    actions={actions}
                  />
                )}
              />
            );
          })}
        </div>
        <DragOverlay dropAnimation={{ duration: 160, easing: "cubic-bezier(0.16,1,0.3,1)" }}>
          {active ? <CardBody card={active} lifted rent={rent} showAgent={me.manager} /> : null}
        </DragOverlay>
      </DndContext>

      {modal && (
        <ModalHost
          key={modal.n}
          modal={modal}
          stages={stages}
          projects={projects}
          assignees={assignees}
          me={me}
          rent={rent}
          onResult={handle}
        />
      )}

      {toast && (
        <div role="status" className={cx("fixed inset-x-0 bottom-6 z-50 mx-auto flex w-fit items-center gap-2 rounded-s px-4 py-2.5 text-body shadow-float animate-[rise_200ms_cubic-bezier(0.16,1,0.3,1)]", toast.error ? "bg-flag text-white" : "bg-ink text-white")}>
          {toast.error ? <AlertCircle className="size-4" /> : <CheckCircle2 className="size-4 text-gain" />}
          {toast.text}
        </div>
      )}
    </>
  );
}

type CardActions = {
  moveTo: (c: BoardCard, stageId: string) => void;
  step: (c: BoardCard, dir: -1 | 1) => void;
  rate: (c: BoardCard, n: number) => void;
  cancel: (c: BoardCard) => void;
  open: (m: ModalIn) => void;
};

function FilterSelect({ label, value, onChange, options }: { label: string; value: string; onChange: (v: string) => void; options: Opt[] }) {
  return (
    <div className="w-44">
      <Select value={value} onChange={(e) => onChange(e.target.value)} aria-label={label} className={cx(inputClass, value && "border-petrol/50")}>
        {options.map((o) => (
          <option key={o.value} value={o.value}>{o.label}</option>
        ))}
      </Select>
    </div>
  );
}

// ── Column ─────────────────────────────────────────────────────────────────

function Column({
  stage, all, cards, colFilter, onColFilter, onAdd, closedDays, rent, render,
}: {
  stage: Stage;
  all: BoardCard[];
  cards: BoardCard[];
  colFilter?: Fresh;
  onColFilter: (f: Fresh) => void;
  onAdd: () => void;
  closedDays: number;
  rent: boolean;
  render: (c: BoardCard) => React.ReactNode;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: stage.id });
  const total = cards.reduce((sum, c) => sum + (c.value ?? 0), 0);
  const counts = FRESH_ORDER.map((f) => ({ f, n: all.filter((c) => freshOf(c.lastActivityAt) === f).length })).filter((x) => x.n > 0);
  const closed = stage.isWon || stage.isLost;
  return (
    <section
      ref={setNodeRef}
      aria-label={stage.name}
      className={cx("flex w-[316px] shrink-0 flex-col rounded-xl border bg-surface/70 transition-colors", isOver ? "border-petrol/50 bg-petrol/5" : "border-line")}
    >
      <header className="space-y-2 border-b border-line px-3 py-2.5">
        <div className="flex items-center gap-2">
          <span className={cx("size-2 shrink-0 rounded-full", stageTone[stage.color]?.dot ?? "bg-slate")} />
          <h2 className="min-w-0 flex-1 truncate text-body font-semibold text-ink">{stage.name}</h2>
          <span className="num rounded-full bg-ink/5 px-1.5 text-micro text-slate">{cards.length}</span>
        </div>
        <p className="ps-4 text-micro text-slate">
          {total ? <><Num>{fmtCompact(total)}</Num>{rent && " شهرياً"}</> : "بلا قيم"}
          {closed && <> · آخر <Num>{closedDays}</Num> يوماً</>}
        </p>
        {/* Freshness bar: click a segment to show only those cards. */}
        <div className="flex items-center gap-2">
          <div className="flex h-2 flex-1 overflow-hidden rounded-full bg-line/60" role="group" aria-label="حداثة التواصل في المرحلة">
            {counts.map(({ f, n }) => (
              <button
                key={f}
                type="button"
                onClick={() => onColFilter(f)}
                title={`${freshMeta[f].label}: ${n}`}
                aria-label={`${freshMeta[f].label}: ${n}`}
                aria-pressed={colFilter === f}
                style={{ width: `${(n / all.length) * 100}%` }}
                className={cx("h-full transition-opacity", freshMeta[f].bg, colFilter && colFilter !== f && "opacity-30")}
              />
            ))}
          </div>
          {colFilter && (
            <button type="button" onClick={() => onColFilter(colFilter)} className="flex items-center gap-1 rounded-full bg-ink/5 px-1.5 text-micro text-slate hover:text-ink" aria-label="إلغاء تصفية الحداثة">
              <span className={cx("size-1.5 rounded-full", freshMeta[colFilter].bg)} /> <X className="size-3" />
            </button>
          )}
        </div>
      </header>
      <div className="flex min-h-32 flex-1 flex-col gap-2 p-2">
        {cards.map(render)}
        {cards.length === 0 && (
          <p className={cx("grid flex-1 place-items-center rounded-s border border-dashed px-3 py-6 text-center text-caption", isOver ? "border-petrol/50 text-petrol" : "border-line text-slate/80")}>
            {all.length ? "لا بطاقات تطابق التصفية" : stage.isWon ? "اسحب هنا الصفقة المكتملة" : stage.isLost ? "اسحب هنا الصفقة الخاسرة" : "أفلت البطاقة هنا"}
          </p>
        )}
      </div>
      {!stage.isLost && (
        <button type="button" onClick={onAdd} className="flex items-center justify-center gap-1 border-t border-line px-3 py-2 text-caption text-slate transition-colors hover:bg-petrol/5 hover:text-petrol">
          <Plus className="size-3.5" /> إضافة
        </button>
      )}
    </section>
  );
}

// ── Card ───────────────────────────────────────────────────────────────────

function DraggableCard({
  card, dimmed, canPrev, canNext, stages, showAgent, rent, actions,
}: {
  card: BoardCard;
  dimmed: boolean;
  canPrev: boolean;
  canNext: boolean;
  stages: Stage[];
  showAgent: boolean;
  rent: boolean;
  actions: CardActions;
}) {
  const { setNodeRef, listeners, attributes } = useDraggable({ id: card.id });
  return (
    <div
      ref={setNodeRef}
      {...attributes}
      {...listeners}
      // Keyboard pick-up only from the card itself, so Enter/Space on inner buttons keep their own meaning.
      onKeyDown={(e) => e.target === e.currentTarget && listeners?.onKeyDown?.(e)}
      aria-roledescription="بطاقة قابلة للسحب"
      aria-label={card.client}
      className={cx("touch-none rounded-s outline-none focus-visible:ring-2 focus-visible:ring-petrol/40", dimmed && "opacity-35")}
    >
      <CardBody card={card} rent={rent} showAgent={showAgent} controls={{ canPrev, canNext, stages, actions }} />
    </div>
  );
}

function CardBody({
  card, lifted, rent, showAgent, controls,
}: {
  card: BoardCard;
  lifted?: boolean;
  rent: boolean;
  showAgent: boolean;
  controls?: { canPrev: boolean; canNext: boolean; stages: Stage[]; actions: CardActions };
}) {
  const days = daysSince(card.stageSince);
  const f = freshOf(card.lastActivityAt);
  const a = controls?.actions;
  return (
    <article
      className={cx(
        "relative cursor-grab rounded-s border bg-surface p-3 ps-4 transition-colors",
        lifted ? "rotate-[-1.5deg] cursor-grabbing border-petrol/40 shadow-float" : "border-line hover:border-petrol/40",
      )}
    >
      <span className={cx("absolute -inset-y-px -start-px w-1 rounded-s-s", freshMeta[f].bg)} title={freshMeta[f].label} aria-label={freshMeta[f].label} />

      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <Link href={`/app/leads/${card.id}`} className="block truncate font-medium text-ink hover:text-petrol" draggable={false}>
            {card.client}
          </Link>
          <a href={`tel:${card.phone}`} className="flex items-center gap-1 text-micro text-slate hover:text-petrol" draggable={false}>
            <Phone className="size-3" /> <Num>{fmtPhone(card.phone)}</Num>
          </a>
        </div>
        <a href={waLink(card.phone)} target="_blank" rel="noreferrer" className={btn("ghost", "sm")} aria-label="مراسلة واتساب" title="واتساب" draggable={false}>
          <MessageCircle className="size-4" />
        </a>
      </div>

      <button
        type="button"
        onClick={() => a?.open({ kind: "project", card })}
        className={cx("mt-2 flex w-full items-center gap-1.5 rounded-s border border-line px-2 py-1 text-start text-caption transition-colors hover:border-petrol/40", card.project ? "text-ink" : "border-dashed text-slate")}
        aria-label="تغيير المشروع"
      >
        <Building2 className="size-3.5 shrink-0 text-slate" />
        <span className="min-w-0 flex-1 truncate">{card.project ?? "اختر المشروع"}</span>
        <ChevronDown className="size-3.5 shrink-0 text-slate" />
      </button>
      {card.listing && <p className="mt-1 truncate text-micro text-slate">{card.listing}</p>}

      {card.tags.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1">
          {card.tags.slice(0, 3).map((t) => (
            <span key={t.id} className={cx("rounded-full px-1.5 text-micro", stageTone[t.color]?.chip ?? stageTone.slate.chip)}>{t.name}</span>
          ))}
          {card.tags.length > 3 && <span className="text-micro text-slate">+<Num>{card.tags.length - 3}</Num></span>}
        </div>
      )}

      {card.pending && (
        <p className="mt-2 flex items-center gap-1 text-micro font-medium text-petrol" role="status">
          <Clock3 className="size-3.5" /> بانتظار الموافقة ← {card.pending.to}
        </p>
      )}
      {card.lostReason && <p className="mt-2 line-clamp-2 text-micro text-flag">السبب: {card.lostReason}</p>}

      <div className="mt-2.5 flex items-center gap-2">
        <span className="whitespace-nowrap text-caption font-medium text-ink">
          {card.value ? <><Num>{fmtCompact(card.value)}</Num>{rent && <span className="text-micro font-normal text-slate"> شهرياً</span>}</> : <span className="font-normal text-slate">بلا قيمة</span>}
        </span>
        <span className="ms-auto flex items-center gap-1.5">
          <span
            title="المدة في هذه المرحلة"
            className={cx(
              "flex items-center gap-0.5 whitespace-nowrap rounded-full text-micro",
              days >= 7 ? "bg-flag/10 px-1.5 font-medium text-flag" : days >= 3 ? "bg-flag/[0.07] px-1.5 text-flag/90" : "text-slate",
            )}
          >
            {days >= 3 && <Hourglass className="size-3" />} {daysLabel(days)}
          </span>
          {showAgent &&
            (card.agentName ? (
              <span title={card.agentName}><Avatar name={card.agentName} size="sm" /></span>
            ) : (
              <span className="grid size-7 place-items-center rounded-full border border-dashed border-line text-micro text-slate" title="غير مُسند">؟</span>
            ))}
        </span>
      </div>

      {card.followUpLate && (
        <p className="mt-2 flex items-center gap-1 text-micro font-medium text-flag">
          <AlarmClock className="size-3.5" /> متابعة متأخرة
        </p>
      )}

      {controls && a && (
        <div className="mt-2 flex items-center gap-0.5 border-t border-line pt-2">
          <div role="group" aria-label={`الأولوية: ${card.stars} من 3`} className="flex items-center">
            {[1, 2, 3].map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => a.rate(card, n)}
                aria-label={`أولوية ${n}`}
                aria-pressed={card.stars >= n}
                className={cx("rounded-s p-1 transition-colors", card.stars >= n ? "text-petrol" : "text-slate/40 hover:text-slate")}
              >
                <Star className="size-4" fill={card.stars >= n ? "currentColor" : "none"} />
              </button>
            ))}
          </div>
          <span className="flex-1" />
          {!card.pending && (
            <button type="button" onClick={() => a.open({ kind: "transfer", card })} className={btn("ghost", "sm")} aria-label="طلب تحويل" title="طلب تحويل">
              <ArrowLeftRight className="size-4" />
            </button>
          )}
          {/* RTL: the previous stage sits to the right, the next to the left. */}
          <button type="button" disabled={!controls.canPrev} onClick={() => a.step(card, -1)} className={btn("ghost", "sm")} aria-label="المرحلة السابقة" title="المرحلة السابقة">
            <ChevronRight className="size-4" />
          </button>
          <button type="button" disabled={!controls.canNext} onClick={() => a.step(card, 1)} className={btn("ghost", "sm")} aria-label="المرحلة التالية" title="المرحلة التالية">
            <ChevronLeft className="size-4" />
          </button>
          <CardMenu card={card} stages={controls.stages} actions={a} />
        </div>
      )}
    </article>
  );
}

function CardMenu({ card, stages, actions }: { card: BoardCard; stages: Stage[]; actions: CardActions }) {
  const [open, setOpen] = useState(false);
  const item = "flex w-full items-center gap-2 rounded-s px-2.5 py-1.5 text-start text-body text-ink hover:bg-ink/5 disabled:opacity-50";
  const run = (fn: () => void) => () => {
    setOpen(false);
    fn();
  };
  return (
    <div className="relative">
      <button type="button" onClick={() => setOpen(!open)} className={btn("ghost", "sm")} aria-label="إجراءات البطاقة" aria-expanded={open} aria-haspopup="menu">
        <MoreVertical className="size-4" />
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} aria-hidden />
          <div
            role="menu"
            onKeyDown={(e) => e.key === "Escape" && setOpen(false)}
            className="absolute end-0 top-full z-50 mt-1 max-h-[70vh] w-56 overflow-y-auto rounded-m border border-line bg-surface p-1 shadow-float"
          >
            <Link role="menuitem" href={`/app/leads/${card.id}`} className={item}><ExternalLink className="size-4 text-slate" /> فتح الطلب</Link>
            <Link role="menuitem" href={`/app/clients/${card.clientId}`} className={item}><UserRound className="size-4 text-slate" /> فتح العميل</Link>
            <button role="menuitem" type="button" className={item} onClick={run(() => actions.open({ kind: "edit", card }))}><Pencil className="size-4 text-slate" /> تعديل الصفقة</button>
            {card.pending ? (
              card.pending.canCancel ? (
                <button role="menuitem" type="button" className={item} onClick={run(() => actions.cancel(card))}><Undo2 className="size-4 text-slate" /> إلغاء طلب التحويل</button>
              ) : (
                <p className="px-2.5 py-1.5 text-caption text-slate">بانتظار الموافقة على التحويل</p>
              )
            ) : (
              <button role="menuitem" type="button" className={item} onClick={run(() => actions.open({ kind: "transfer", card }))}><ArrowLeftRight className="size-4 text-slate" /> طلب تحويل لموظف آخر</button>
            )}
            <p className="mt-1 border-t border-line px-2.5 pb-1 pt-2 text-micro text-slate">نقل إلى مرحلة</p>
            {stages.filter((s) => s.id !== card.stageId).map((s) => (
              <button key={s.id} role="menuitem" type="button" className={item} onClick={run(() => actions.moveTo(card, s.id))}>
                <span className={cx("size-2 rounded-full", stageTone[s.color]?.dot ?? "bg-slate")} /> {s.name}
              </button>
            ))}
            <div className="mt-1 border-t border-line pt-1">
              <button role="menuitem" type="button" className={cx(item, "text-gain")} onClick={run(() => actions.open({ kind: "won", card }))}><Trophy className="size-4" /> تمّت الصفقة</button>
              <button role="menuitem" type="button" className={cx(item, "text-flag")} onClick={run(() => actions.open({ kind: "lost", card }))}><ThumbsDown className="size-4" /> صفقة خاسرة</button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

// ── Dialogs ────────────────────────────────────────────────────────────────

/** Opens the kit Dialog as soon as it mounts (dialogs here are opened from menus, not a trigger button). */
function AutoOpen({ open }: { open: () => void }) {
  useEffect(() => {
    open();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return null;
}

function ErrorLine({ text }: { text: string | null }) {
  if (!text) return null;
  return (
    <p role="alert" className="flex items-center gap-1.5 text-caption text-flag">
      <AlertCircle className="size-4 shrink-0" /> {text}
    </p>
  );
}

function Actions({ close, children }: { close: () => void; children: React.ReactNode }) {
  return (
    <div className="flex justify-end gap-2 border-t border-line pt-4 sm:col-span-2">
      <button type="button" onClick={close} className={btn("ghost")}>إلغاء</button>
      {children}
    </div>
  );
}

const TITLES: Record<Modal["kind"], string> = {
  edit: "تعديل الصفقة",
  project: "تغيير المشروع",
  won: "تأكيد إتمام الصفقة",
  lost: "تسجيل صفقة خاسرة",
  transfer: "طلب تحويل الصفقة",
  new: "صفقة جديدة",
};

function ModalHost({
  modal, stages, projects, assignees, me, rent, onResult,
}: {
  modal: Modal;
  stages: Stage[];
  projects: Opt[];
  assignees: Person[];
  me: Me;
  rent: boolean;
  onResult: (r: Res, card?: BoardCard) => boolean;
}) {
  const [error, setError] = useState<string | null>(null);
  const card = modal.kind === "new" ? undefined : modal.card;
  const submit = (fn: (fd: FormData) => Promise<Res>, close: () => void) => async (fd: FormData) => {
    setError(null);
    const r = await fn(fd);
    if (!r.ok) return setError(r.error);
    onResult(r, card);
    close();
  };
  const valueLabel = rent ? "الإيجار الشهري (دينار)" : "قيمة الصفقة (دينار)";
  const wonStage = stages.find((s) => s.isWon);

  return (
    <Dialog title={TITLES[modal.kind]} wide={modal.kind === "new" || modal.kind === "edit"} trigger={(open) => <AutoOpen open={open} />}>
      {(close) => {
        switch (modal.kind) {
          case "edit": {
            const c = modal.card;
            return (
              <form action={submit((fd) => saveDeal(c.id, fd), close)} className="grid gap-4 sm:grid-cols-2">
                <p className="text-body font-medium text-ink sm:col-span-2">{c.client}</p>
                <Field label={valueLabel}>
                  <Input name="value" inputMode="numeric" dir="ltr" defaultValue={c.value ?? ""} placeholder="150000000" className="text-end" />
                </Field>
                <Field label="تاريخ الإغلاق المتوقع">
                  <Input name="expectedClose" type="date" dir="ltr" defaultValue={c.expectedClose ?? ""} className="text-end" />
                </Field>
                <Field label="الأولوية">
                  <Select name="stars" defaultValue={String(c.stars)} options={[{ value: "0", label: "بلا أولوية" }, { value: "1", label: "نجمة واحدة" }, { value: "2", label: "نجمتان" }, { value: "3", label: "ثلاث نجوم" }]} />
                </Field>
                <Field label="المشروع">
                  <Select name="projectId" required defaultValue={c.projectId ?? ""} options={projects} placeholder="اختر المشروع" />
                </Field>
                <div className="sm:col-span-2"><ErrorLine text={error} /></div>
                <Actions close={close}><SubmitButton>حفظ الصفقة</SubmitButton></Actions>
              </form>
            );
          }
          case "project": {
            const c = modal.card;
            return (
              <form action={submit((fd) => setProject(c.id, String(fd.get("projectId") ?? "")), close)} className="space-y-4">
                {projects.length === 0 ? (
                  <p className="text-body text-slate">لا مشاريع فعّالة. أضف مشروعاً من الإعدادات أولاً.</p>
                ) : (
                  <Field label={`مشروع صفقة ${c.client}`}>
                    <Select name="projectId" required autoFocus defaultValue={c.projectId ?? ""} options={projects} placeholder="اختر المشروع" />
                  </Field>
                )}
                <ErrorLine text={error} />
                <Actions close={close}><SubmitButton>حفظ المشروع</SubmitButton></Actions>
              </form>
            );
          }
          case "won": {
            const c = modal.card;
            return (
              <form action={submit(() => markWon(c.id), close)} className="space-y-4">
                <p className="text-body text-ink">
                  نقل صفقة <b>{c.client}</b> إلى «{wonStage?.name ?? "تمّت"}».
                  {rent ? " صفقات الإيجار لا تُنشئ مسودة بيع." : " ستُنشأ مسودة بيع للمحاسب بقيمة الصفقة ونسبة عمولة المشروع، ويُبلَّغ المالك والمدير والمحاسب."}
                </p>
                {!rent && !c.value && <p className="text-caption text-flag">لا قيمة لهذه الصفقة بعد، فستُنشأ المسودة بسعر صفر يكمله المحاسب.</p>}
                <ErrorLine text={error} />
                <Actions close={close}><SubmitButton><Trophy className="size-4" /> تأكيد إتمام الصفقة</SubmitButton></Actions>
              </form>
            );
          }
          case "lost": {
            const c = modal.card;
            return (
              <form action={submit((fd) => markLost(c.id, String(fd.get("reason") ?? "")), close)} className="space-y-4">
                <Field label={`لماذا خسرنا صفقة ${c.client}؟`} hint="يظهر السبب في سجل الطلب والتقارير">
                  <Textarea name="reason" required minLength={2} maxLength={300} autoFocus placeholder="مثال: اشترى من مكتب آخر، الميزانية لا تكفي" />
                </Field>
                <ErrorLine text={error} />
                <Actions close={close}><SubmitButton variant="danger">تسجيل الخسارة</SubmitButton></Actions>
              </form>
            );
          }
          case "transfer": {
            const c = modal.card;
            const options = assignees.filter((p) => p.id !== c.agentId).map((p) => ({ value: p.id, label: p.name }));
            return (
              <form action={submit((fd) => requestTransfer(c.id, fd), close)} className="space-y-4">
                <p className="text-body text-ink">
                  <b>{c.client}</b> <span className="text-slate">· لدى {c.agentName ?? "غير مُسند"}</span>
                </p>
                <Field label="تحويل إلى" hint={options.length ? undefined : "لا يوجد موظف آخر يعمل على هذا المسار"}>
                  <Select name="toUserId" required options={options} placeholder="اختر الموظف" />
                </Field>
                <Field label="ملاحظة للإدارة" hint="اختياري">
                  <Textarea name="note" maxLength={1000} placeholder="مثال: العميل يفضّل التعامل مع موظف في فرع المنصور" />
                </Field>
                <p className="rounded-s bg-paper px-3 py-2 text-caption text-slate">لا تنتقل الصفقة إلا بعد موافقة المدير. يصل الطلب إلى الإدارة فوراً.</p>
                <ErrorLine text={error} />
                <Actions close={close}>{options.length > 0 && <SubmitButton>إرسال الطلب</SubmitButton>}</Actions>
              </form>
            );
          }
          case "new": {
            const choices = stages.filter((s) => !s.isLost).map((s) => ({ value: s.id, label: s.name }));
            return (
              <form action={submit(createDeal, close)} className="grid gap-4 sm:grid-cols-2">
                <Field label="اسم العميل">
                  <Input name="name" required autoFocus placeholder="مثال: مصطفى كريم" />
                </Field>
                <Field label="رقم الهاتف" hint="إن كان الرقم مسجّلاً تُربط الصفقة بالعميل نفسه">
                  <Input name="phone" required inputMode="tel" dir="ltr" placeholder="0770 123 4567" className="text-end" />
                </Field>
                <Field label="المشروع">
                  <Select name="projectId" required options={projects} placeholder="اختر المشروع" />
                </Field>
                <Field label={valueLabel} hint="اختياري">
                  <Input name="value" inputMode="numeric" dir="ltr" placeholder="150000000" className="text-end" />
                </Field>
                <Field label="المرحلة">
                  <Select name="stageId" defaultValue={modal.stageId} options={choices} />
                </Field>
                {me.manager && (
                  <Field label="المسؤول عن الصفقة">
                    <Select name="assignTo" defaultValue="me" options={[{ value: "me", label: "أنا" }, ...assignees.filter((p) => p.id !== me.id).map((p) => ({ value: p.id, label: p.name }))]} />
                  </Field>
                )}
                <div className="sm:col-span-2"><ErrorLine text={error} /></div>
                <Actions close={close}><SubmitButton><Plus className="size-4" /> إضافة الصفقة</SubmitButton></Actions>
              </form>
            );
          }
        }
      }}
    </Dialog>
  );
}
