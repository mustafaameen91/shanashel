const dateFmt = new Intl.DateTimeFormat("ar-IQ-u-nu-latn", { day: "numeric", month: "short", year: "numeric" });
const dateTimeFmt = new Intl.DateTimeFormat("ar-IQ-u-nu-latn", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
const timeFmt = new Intl.DateTimeFormat("ar-IQ-u-nu-latn", { hour: "numeric", minute: "2-digit" });
const monthFmt = new Intl.DateTimeFormat("ar-IQ-u-nu-latn", { month: "short" });

export const fmtDate = (d: Date | string | null | undefined) => (d ? dateFmt.format(new Date(d)) : "—");
export const fmtDateTime = (d: Date | string | null | undefined) => (d ? dateTimeFmt.format(new Date(d)) : "—");
export const fmtTime = (d: Date | string) => timeFmt.format(new Date(d));
export const fmtMonth = (d: Date | string) => monthFmt.format(new Date(d));
export const isoDay = (d: Date) => d.toISOString().slice(0, 10);

/** Relative time in Arabic with Western digits. */
export function ago(d: Date | string) {
  const s = Math.round((Date.now() - new Date(d).getTime()) / 1000);
  if (s < 60) return "الآن";
  const m = Math.round(s / 60);
  if (m < 60) return `منذ ${m} د`;
  const h = Math.round(m / 60);
  if (h < 24) return `منذ ${h} س`;
  const days = Math.round(h / 24);
  if (days < 30) return `منذ ${days} يوم`;
  return fmtDate(d);
}

/** +9647701234567 -> 0770 123 4567 */
export function fmtPhone(p: string | null | undefined) {
  if (!p) return "—";
  return p.replace(/^\+964/, "0").replace(/^(\d{4})(\d{3})(\d{4})$/, "$1 $2 $3");
}

/** Local Iraqi input (07XX…, 7XX…, +9647…) -> +9647XXXXXXXXX, or null if invalid. */
export function normalizePhone(raw: string): string | null {
  let d = raw.replace(/[\s-]/g, "");
  if (d.startsWith("+964")) d = d.slice(4);
  else if (d.startsWith("00964")) d = d.slice(5);
  if (d.startsWith("0")) d = d.slice(1);
  return /^7\d{9}$/.test(d) ? `+964${d}` : null;
}

export function initials(name: string) {
  // Skip the Arabic article so "النخبة العقارية" -> "نع", not "اا".
  const parts = name.trim().split(/\s+/).map((w) => w.replace(/^ال(?=..)/, ""));
  return (parts[0]?.[0] ?? "") + (parts[1]?.[0] ?? "");
}
