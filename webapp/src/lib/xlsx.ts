import ExcelJS from "exceljs";

/** One right-to-left sheet with a bold header row; returns a download Response. */
export type XlsxColumn = { header: string; key: string; width?: number; money?: boolean };

export async function xlsxResponse(filename: string, sheets: { name: string; columns: XlsxColumn[]; rows: Record<string, unknown>[]; totals?: Record<string, unknown> }[]) {
  const wb = new ExcelJS.Workbook();
  wb.creator = "Shnasheel";
  for (const s of sheets) {
    const ws = wb.addWorksheet(s.name.slice(0, 31), { views: [{ rightToLeft: true, state: "frozen", ySplit: 1 }] });
    ws.columns = s.columns.map((c) => ({ header: c.header, key: c.key, width: c.width ?? 18, style: c.money ? { numFmt: "#,##0" } : {} }));
    ws.getRow(1).font = { bold: true };
    ws.getRow(1).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFE6F0EE" } };
    ws.addRows(s.rows);
    if (s.totals) {
      const r = ws.addRow(s.totals);
      r.font = { bold: true };
    }
  }
  const buf = await wb.xlsx.writeBuffer();
  return new Response(new Uint8Array(buf as ArrayBuffer), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(filename)}`,
      "Cache-Control": "private, no-store",
    },
  });
}
