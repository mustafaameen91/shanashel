// Self-check for the CSV import rules: `npx tsx src/app/app/leads/import/csv.test.ts`
import assert from "node:assert/strict";
import { distribute, hasRequiredColumns, parseCsv, splitDuplicates, templateCsv, validateRows } from "./csv";

const csv = '﻿الاسم,الهاتف,المسار,المصدر,الاهتمام\r\n"علي, حسن",٠٧٧٠١٢٣٤٥٦٧,بيع,واتساب,"شقة ""كبيرة""\nفي المنصور"\r\nس,07701234567,بيع,,\r\nزينب,123,إيجار,,\r\nمريم,07801234567,شراء ايجار,,\r\nحيدر,07701234567,إيجار,معرض,\r\n\r\n';
const rows = parseCsv(csv);
assert.equal(rows.length, 5);
assert.equal(rows[0]["الاسم"], "علي, حسن");
assert.equal(rows[0]["الاهتمام"], 'شقة "كبيرة"\nفي المنصور');
assert.ok(hasRequiredColumns(rows));

const { valid, invalid } = validateRows(rows, (t) => t === "SALE" || t === "RENT");
assert.deepEqual(invalid.map((r) => [r.row, r.code]), [[3, "name_short"], [4, "phone_invalid"], [5, "track_unknown"]]);
assert.equal(valid[0].phone, "+9647701234567"); // Arabic-Indic digits normalised
assert.equal(valid[0].source, "WHATSAPP");
assert.equal(valid[1].source, "EXHIBITION");
assert.equal(validateRows(rows, (t) => t === "SALE").invalid.at(-1)?.code, "track_forbidden");

const { unique, dupes } = splitDuplicates(valid, {});
assert.equal(unique.length, 1);
assert.equal(dupes[0].reason, "file");
assert.equal(splitDuplicates(valid, { "+9647701234567": "lead" }).dupes.length, 2);

const d = distribute(
  [...valid, ...valid, { ...valid[0] }],
  [{ id: "a", tracks: ["SALE"] }, { id: "b", tracks: ["SALE"] }],
);
assert.deepEqual(d.counts, { a: 2, b: 1 });
assert.deepEqual(d.unassigned, { SALE: 0, RENT: 2 });

// Semicolon-separated (Excel in some locales) and the template round-trip.
assert.equal(parseCsv("name;phone;track\nAli;07701234567;sale")[0].phone, "07701234567");
assert.equal(validateRows(parseCsv(templateCsv()), () => true).valid.length, 2);
console.log("csv import: all checks passed");
