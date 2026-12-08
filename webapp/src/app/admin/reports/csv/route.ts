import { currentUser } from "@/lib/session";
import { parseRange, platformReport } from "../data";

const cell = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`;

export async function GET(req: Request) {
  const user = await currentUser();
  if (user?.role !== "ADMIN") return new Response("Forbidden", { status: 403 });
  const range = parseRange(Object.fromEntries(new URL(req.url).searchParams));
  const d = await platformReport(range);
  const rows: (string | number)[][] = [
    ["الفترة", `${range.from} إلى ${range.to}`],
    ["المؤشر", "القيمة"],
    ["إجمالي مشاهدات الإعلانات (كل الفترات)", d.totalViews],
    ["الإعلانات الفعّالة", d.listings],
    ["الشركات المقبولة", d.agencies],
    ["الطلبات", d.leads],
    ["المعاينات", d.viewings],
    ["تحويل المشاهدات إلى طلبات %", d.viewsToLeadsPct],
    ["تحويل الطلبات إلى معاينات %", d.leadsToViewingsPct],
    [],
    ["الطلبات حسب القناة", "العدد"],
    ...d.byChannel.map((r) => [r.label, r.n]),
    [],
    ["المعاينات حسب الحالة", "العدد"],
    ...d.byStatus.map((r) => [r.label, r.n]),
    [],
    ["أكثر الشركات طلبات", "الطلبات"],
    ...d.topAgencies.map((a) => [a.nameAr, a.leads]),
  ];
  const body = "﻿" + rows.map((r) => r.map(cell).join(",")).join("\r\n");
  return new Response(body, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="shnasheel-platform-${range.from}_${range.to}.csv"`,
    },
  });
}
