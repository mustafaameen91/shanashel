"use client";
import { useMemo, useRef, useState, useTransition } from "react";
import Link from "next/link";
import type { Track } from "@prisma/client";
import { AlertTriangle, CheckCircle2, Download, FileText, FileUp, LoaderCircle } from "lucide-react";
import { Avatar, Badge, Card, Field, Num, Select, btn, cx } from "@/components/ui";
import { fmtPhone } from "@/lib/format";
import { trackLabel } from "@/lib/labels";
import {
  MAX_ROWS, distribute, dupLabel, hasRequiredColumns, invalidLabel, parseCsv, splitDuplicates, templateCsv, tracksIn, validateRows,
  type DupRow, type InvalidRow, type ValidRow,
} from "./csv";
import { checkDuplicates, importLeads, type ImportResult } from "./actions";

type Person = { id: string; name: string; roleLabel: string; tracks: Track[] };

function download(filename: string, content: string) {
  const url = URL.createObjectURL(new Blob([content], { type: "text/csv;charset=utf-8;" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function ImportWizard({ manager, tracks, projects, team }: { manager: boolean; tracks: Track[]; projects: { id: string; label: string }[]; team: Person[] }) {
  const input = useRef<HTMLInputElement>(null);
  const [fileName, setFileName] = useState("");
  const [fileError, setFileError] = useState("");
  const [checking, setChecking] = useState(false);
  const [preview, setPreview] = useState<{ unique: ValidRow[]; dupes: DupRow[]; invalid: InvalidRow[] } | null>(null);
  const [includeDupes, setIncludeDupes] = useState(false);
  const [projectId, setProjectId] = useState(projects.length === 1 ? projects[0].id : "");
  const [mode, setMode] = useState<"auto" | "choose">("auto");
  const [selected, setSelected] = useState<string[]>([]);
  const [result, setResult] = useState<ImportResult | null>(null);
  const [pending, start] = useTransition();

  async function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setFileName(file.name);
    setFileError("");
    setResult(null);
    setPreview(null);
    if (/\.(xlsx?|xlsm|numbers)$/i.test(file.name)) {
      return setFileError("ملفات Excel غير مدعومة مباشرة. احفظ الملف بصيغة CSV (UTF-8) من «حفظ باسم» ثم أعد المحاولة.");
    }
    const raw = parseCsv(await file.text());
    if (!raw.length) return setFileError("الملف فارغ أو لا يحتوي إلا على سطر العناوين.");
    if (!hasRequiredColumns(raw)) return setFileError("لم نجد عمودي «الاسم» و«الهاتف» في السطر الأول. نزّل القالب واستخدم عناوينه.");
    if (raw.length > MAX_ROWS) return setFileError(`الملف يحتوي ${raw.length} صفاً، والحد الأقصى ${MAX_ROWS} في المرة الواحدة. قسّمه إلى ملفات أصغر.`);
    const { valid, invalid } = validateRows(raw, (t) => tracks.includes(t));
    setChecking(true);
    let existing: Record<string, "lead" | "client"> = {};
    try {
      if (valid.length) existing = await checkDuplicates(valid.map((v) => v.phone));
    } catch {
      existing = {}; // the server skips duplicates again on import
    } finally {
      setChecking(false);
    }
    const p = { ...splitDuplicates(valid, existing), invalid };
    setPreview(p);
    const trks = tracksIn(p.unique);
    setSelected(team.filter((u) => u.tracks.some((t) => trks.includes(t))).map((u) => u.id));
  }

  const rows = useMemo(() => (!preview ? [] : includeDupes ? [...preview.unique, ...preview.dupes.map((d) => d.row)] : preview.unique), [preview, includeDupes]);
  const trackCounts = { SALE: rows.filter((r) => r.track === "SALE").length, RENT: rows.filter((r) => r.track === "RENT").length };
  const rowTracks = tracksIn(rows);
  const eligible = team.filter((u) => u.tracks.some((t) => rowTracks.includes(t)));
  const chosen = team.filter((u) => selected.includes(u.id));
  const dist = distribute(rows, chosen);
  const done = result && "ok" in result;
  const canRun = rows.length > 0 && !!projectId && !done && !pending && !(manager && mode === "choose" && !chosen.length);

  function run() {
    if (!canRun) return;
    start(async () => {
      setResult(
        await importLeads({ rows, projectId, importDuplicates: includeDupes, ...(manager && mode === "choose" ? { assigneeIds: selected } : {}) }),
      );
    });
  }

  return (
    <div className="max-w-3xl space-y-5">
      <Card>
        <div className="flex flex-col items-center gap-2 rounded-m border-[1.5px] border-dashed border-line bg-paper px-6 py-8 text-center">
          <FileUp className="size-7 text-slate" strokeWidth={1.75} aria-hidden />
          <p className="font-display font-semibold text-ink">اختر ملف CSV يحتوي على العملاء المحتملين</p>
          <p className="text-caption text-slate">الأعمدة: الاسم، الهاتف، المسار (بيع أو إيجار)، المصدر، الاهتمام، مهلة الاستجابة بالدقائق، المشروع</p>
          <p className="text-caption text-slate">ملفات Excel: احفظها أولاً بصيغة CSV (UTF-8) من «حفظ باسم». الحد الأقصى <Num>{MAX_ROWS}</Num> صف.</p>
          <div className="mt-2 flex flex-wrap justify-center gap-2">
            <button type="button" className={btn("primary")} onClick={() => input.current?.click()}>اختيار ملف</button>
            <button type="button" className={btn("secondary")} onClick={() => download("shnasheel-leads-template.csv", templateCsv())}>
              <Download className="size-4" /> تنزيل القالب
            </button>
          </div>
          <input ref={input} type="file" accept=".csv,text/csv,.xlsx,.xls" hidden onChange={onFile} />
        </div>
        {fileName && <p className="mt-3 flex items-center gap-1.5 text-caption text-slate"><FileText className="size-4" /> <bdi>{fileName}</bdi></p>}
        {fileError && <p role="alert" className="mt-2 flex items-center gap-1.5 text-caption text-flag"><AlertTriangle className="size-4 shrink-0" /> {fileError}</p>}
        {checking && <p className="mt-2 flex items-center gap-1.5 text-caption text-slate"><LoaderCircle className="size-4 animate-spin" /> جارٍ فحص التكرارات…</p>}
      </Card>

      {preview && (
        <>
          <div className="grid grid-cols-3 gap-3">
            <Tile n={preview.unique.length} label="صالحة للاستيراد" className="bg-gain/10 text-gain" />
            <Tile n={preview.dupes.length} label="مكررة" className={cx("bg-petrol/10 text-petrol", !preview.dupes.length && "opacity-50")} />
            <Tile n={preview.invalid.length} label="بها أخطاء" className={cx("bg-flag/10 text-flag", !preview.invalid.length && "opacity-50")} />
          </div>

          {preview.invalid.length > 0 && (
            <Card title="صفوف بها أخطاء (لن تُستورد)" bodyClassName="px-6 pb-5 pt-3">
              <ul className="max-h-56 space-y-1.5 overflow-y-auto text-caption">
                {preview.invalid.slice(0, 100).map((r) => (
                  <li key={r.row} className="flex gap-3">
                    <span className="w-14 shrink-0 text-slate">سطر <Num>{r.row}</Num></span>
                    <span className="w-32 shrink-0 truncate text-ink">{r.name || "بلا اسم"}</span>
                    <span className="text-flag">{invalidLabel(r)}</span>
                  </li>
                ))}
              </ul>
              {preview.invalid.length > 100 && <p className="mt-2 text-caption text-slate">و<Num>{preview.invalid.length - 100}</Num> صف آخر</p>}
            </Card>
          )}

          {preview.dupes.length > 0 && (
            <Card title="أرقام مكررة" bodyClassName="px-6 pb-5 pt-3">
              <label className="mb-3 flex cursor-pointer items-start gap-2 text-body">
                <input type="checkbox" className="mt-1 accent-petrol" checked={includeDupes} onChange={(e) => setIncludeDupes(e.target.checked)} disabled={!!done} />
                <span>
                  استيراد <Num>{preview.dupes.length}</Num> صف مكرر أيضاً
                  <span className="block text-caption text-slate">تُتجاهل افتراضياً. عند الاستيراد يُضاف طلب جديد على العميل الموجود نفسه.</span>
                </span>
              </label>
              <ul className="max-h-48 space-y-1.5 overflow-y-auto text-caption">
                {preview.dupes.slice(0, 100).map((d, i) => (
                  <li key={i} className="flex items-center gap-3">
                    <span className="min-w-0 flex-1 truncate text-ink">{d.row.name}</span>
                    <Num className="text-slate">{fmtPhone(d.row.phone)}</Num>
                    <Badge tone={d.reason === "file" ? "neutral" : "petrol"}>{dupLabel[d.reason]}</Badge>
                  </li>
                ))}
              </ul>
            </Card>
          )}

          {rows.length > 0 && (
            <Card title="الإسناد والمشروع">
              <div className="mb-4 flex flex-wrap gap-2">
                {trackCounts.SALE > 0 && <Badge tone="petrol">مسار {trackLabel.SALE}: <Num>{trackCounts.SALE}</Num></Badge>}
                {trackCounts.RENT > 0 && <Badge tone="petrol">مسار {trackLabel.RENT}: <Num>{trackCounts.RENT}</Num></Badge>}
              </div>
              {projects.length ? (
                <Field label="المشروع الافتراضي *" hint="يُستخدم للصفوف التي لا تذكر مشروعاً أو تذكر مشروعاً غير موجود.">
                  <Select value={projectId} onChange={(e) => setProjectId(e.target.value)} options={projects.map((p) => ({ value: p.id, label: p.label }))} placeholder="اختر المشروع" disabled={!!done} />
                </Field>
              ) : (
                <p className="text-caption text-flag">
                  لا توجد مشاريع نشطة. كل طلب يجب أن يرتبط بمشروع، <Link href="/app/settings/projects" className="underline">أضف مشروعاً أولاً</Link>.
                </p>
              )}

              <div className="mt-5 border-t border-line pt-4">
                {manager ? (
                  <>
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <span className="font-medium text-ink">توزيع الطلبات على</span>
                      <div role="radiogroup" className="inline-flex rounded-s border border-line p-0.5">
                        {(["auto", "choose"] as const).map((m) => (
                          <button
                            key={m}
                            type="button"
                            role="radio"
                            aria-checked={mode === m}
                            disabled={!!done}
                            onClick={() => setMode(m)}
                            className={cx("rounded-s px-3 py-1.5 text-caption", mode === m ? "bg-petrol text-white" : "text-slate hover:text-ink")}
                          >
                            {m === "auto" ? "تلقائي" : "اختيار الموظفين"}
                          </button>
                        ))}
                      </div>
                    </div>
                    {mode === "auto" ? (
                      <p className="mt-2 text-caption text-slate">توزيع عادل بالتناوب على كل وكلاء المسار النشطين (وكلاء المبيعات للبيع، ووكلاء الإيجارات للإيجار).</p>
                    ) : (
                      <>
                        <p className="mt-2 text-caption text-slate">تقسيم بالتساوي على الموظفين المحددين (<Num>{chosen.length}</Num> محدد).</p>
                        <ul className="mt-3 max-h-64 space-y-1 overflow-y-auto">
                          {eligible.map((p) => {
                            const on = selected.includes(p.id);
                            return (
                              <li key={p.id}>
                                <label className={cx("flex cursor-pointer items-center gap-3 rounded-s px-2 py-1.5", on && "bg-petrol/5")}>
                                  <input
                                    type="checkbox"
                                    className="accent-petrol"
                                    checked={on}
                                    disabled={!!done}
                                    onChange={() => setSelected((s) => (on ? s.filter((x) => x !== p.id) : [...s, p.id]))}
                                  />
                                  <Avatar name={p.name} size="sm" />
                                  <span className="min-w-0 flex-1 truncate text-body text-ink">{p.name}</span>
                                  <span className="text-caption text-slate">{p.roleLabel}</span>
                                  {on && <Num className="min-w-7 rounded-full bg-petrol px-2 py-px text-center text-micro font-semibold text-white">{dist.counts[p.id] ?? 0}</Num>}
                                </label>
                              </li>
                            );
                          })}
                          {!eligible.length && <li className="text-caption text-slate">لا يوجد موظفون مؤهّلون لهذا المسار.</li>}
                        </ul>
                        {(["SALE", "RENT"] as const).map((t) =>
                          dist.unassigned[t] ? (
                            <p key={t} className="mt-2 flex items-center gap-1.5 text-caption text-flag">
                              <AlertTriangle className="size-4 shrink-0" /> <Num>{dist.unassigned[t]}</Num> طلب {trackLabel[t]} لن يُسند لأحد، لم تختر أي موظف لهذا المسار.
                            </p>
                          ) : null,
                        )}
                      </>
                    )}
                  </>
                ) : (
                  <p className="text-caption text-slate">ستُسند كل الطلبات المستوردة إليك.</p>
                )}
              </div>

              <div className="mt-5 flex flex-wrap items-center gap-3">
                <button type="button" onClick={run} disabled={!canRun} className={btn("primary")}>
                  {pending && <LoaderCircle className="size-4 animate-spin" />}
                  استيراد <Num>{rows.length}</Num> طلب
                </button>
                {done && <Link href="/app/leads?tab=all" className={btn("secondary")}>عرض الطلبات</Link>}
              </div>
            </Card>
          )}

          {result && "error" in result && (
            <p role="alert" className="flex items-center gap-1.5 text-body text-flag"><AlertTriangle className="size-4 shrink-0" /> {result.error}</p>
          )}
          {result && "ok" in result && (
            <Card title="نتيجة الاستيراد">
              <p role="status" className="mb-4 flex items-center gap-2 font-medium text-gain">
                <CheckCircle2 className="size-5" /> اكتمل الاستيراد
              </p>
              <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <Sum label="أُضيف" n={result.created} />
                <Sum label="بدون إسناد" n={result.unassigned} />
                <Sum label="مكرر تم تجاهله" n={result.skippedDuplicates} />
                <Sum label="فشل" n={result.failed} />
              </dl>
              {result.errors.length > 0 && (
                <ul className="mt-4 max-h-40 space-y-1 overflow-y-auto text-caption">
                  {result.errors.map((e) => (
                    <li key={e.row} className="flex gap-3"><span className="w-20 text-slate">الصف رقم <Num>{e.row}</Num></span><span className="text-flag">{e.message}</span></li>
                  ))}
                </ul>
              )}
            </Card>
          )}
        </>
      )}
    </div>
  );
}

function Tile({ n, label, className }: { n: number; label: string; className: string }) {
  return (
    <div className={cx("flex flex-col items-center rounded-m px-3 py-4", className)}>
      <Num className="font-display text-displayS font-semibold">{n}</Num>
      <span className="text-caption">{label}</span>
    </div>
  );
}

function Sum({ label, n }: { label: string; n: number }) {
  return (
    <div className="rounded-m bg-paper px-4 py-3">
      <dt className="text-caption text-slate">{label}</dt>
      <dd className="font-display text-title font-semibold text-ink"><Num>{n}</Num></dd>
    </div>
  );
}
