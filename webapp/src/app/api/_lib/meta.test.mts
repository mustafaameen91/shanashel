// Meta Lead Ads integration self-check: `npx tsx src/app/api/_lib/meta.test.mts`
// Points META_GRAPH_BASE at a local Graph stub, creates a throwaway agency in the dev DB,
// drives signature check + webhook ingest + form mapping + backfill, then deletes everything.
import { createServer } from "node:http";
import { createHmac } from "node:crypto";
import type { AddressInfo } from "node:net";
import assert from "node:assert/strict";

const SECRET = "test-app-secret";
const SLUG = `meta-test-${Date.now()}`;
const LEADS: Record<string, { id: string; created_time: string; form_id: string; field_data: { name: string; values: string[] }[] }> = {
  L1: {
    id: `TEST_L1_${SLUG}`, created_time: "2026-10-01T09:30:00+0000", form_id: "FORM_A",
    field_data: [
      { name: "full_name", values: ["سارة كريم"] },
      { name: "phone_number", values: ["+9647990002201"] },
      { name: "preferred_area", values: ["الكرادة"] },
    ],
  },
  L2: {
    id: `TEST_L2_${SLUG}`, created_time: "2026-10-02T10:00:00+0000", form_id: "FORM_B",
    field_data: [{ name: "first_name", values: ["علي"] }, { name: "last_name", values: ["حسن"] }, { name: "mobile_phone", values: ["07990002202"] }],
  },
};
const byId = (id: string) => Object.values(LEADS).find((l) => l.id === id);

const stub = createServer((req, res) => {
  const u = new URL(req.url!, "http://stub");
  const parts = u.pathname.split("/").filter(Boolean); // [v21.0, ...]
  const send = (code: number, body: unknown) => { res.writeHead(code, { "content-type": "application/json" }); res.end(JSON.stringify(body)); };
  const token = u.searchParams.get("access_token");
  if (parts[1] === "PAGE1" && parts.length === 2) return send(200, { id: "PAGE1", access_token: "page-token" });
  if (token !== "page-token") return send(400, { error: { message: `wrong token ${token}` } });
  if (parts[1] === "PAGE1" && parts[2] === "leadgen_forms") return send(200, { data: [{ id: `TESTFORM_A_${SLUG}`, name: "نموذج الأبراج" }, { id: `TESTFORM_B_${SLUG}`, name: "نموذج الفلل" }] });
  if (parts[2] === "leads") return send(200, { data: Object.values(LEADS).filter((l) => parts[1].startsWith(`TESTFORM_${l.form_id.slice(-1)}`)).map((l) => ({ id: l.id, created_time: l.created_time, field_data: l.field_data })) });
  const lead = byId(parts[1]);
  return lead ? send(200, { ...lead, form_id: `TESTFORM_${lead.form_id.slice(-1)}_${SLUG}` }) : send(404, { error: { message: "unknown" } });
});
await new Promise<void>((r) => stub.listen(0, "127.0.0.1", r));

Object.assign(process.env, {
  META_APP_SECRET: SECRET, META_PAGE_ACCESS_TOKEN: "system-token", META_VERIFY_TOKEN: "vt", META_COMPANY_SLUG: SLUG,
  META_PAGE_ID: "PAGE1", META_GRAPH_BASE: `http://127.0.0.1:${(stub.address() as AddressInfo).port}`,
});
const { prisma } = await import("@/lib/db");
const meta = await import("./meta");

const agency = await prisma.agency.create({ data: { nameAr: "اختبار ميتا", slug: SLUG, status: "ACCEPTED" } });
const a = agency.id;
try {
  await prisma.leadStage.create({ data: { agencyId: a, track: "SALE", name: "جديد", isDefault: true } });
  const [agent1, agent2] = await Promise.all([
    prisma.user.create({ data: { name: "وكيل أول", role: "AGENT", agencyId: a } }),
    prisma.user.create({ data: { name: "وكيل ثان", role: "AGENT", agencyId: a } }),
  ]);
  const dev = await prisma.developer.create({ data: { agencyId: a, name: "مطور" } });
  const pDefault = await prisma.project.create({ data: { agencyId: a, developerId: dev.id, nameAr: "افتراضي", districtAr: "", isMetaDefault: true } });
  const pVilla = await prisma.project.create({ data: { agencyId: a, developerId: dev.id, nameAr: "فلل", districtAr: "" } });

  // Signature + handshake
  const body = JSON.stringify({ object: "page", entry: [{ changes: [{ field: "leadgen", value: { leadgen_id: LEADS.L1.id } }] }] });
  const sig = "sha256=" + createHmac("sha256", SECRET).update(body).digest("hex");
  assert.ok(meta.verifySignature(body, sig));
  assert.ok(!meta.verifySignature(body + " ", sig));
  assert.ok(!meta.verifySignature(body, null));
  assert.ok(meta.verifyToken("subscribe", "vt") && !meta.verifyToken("subscribe", "x"));
  assert.equal(await meta.metaAgencyId(), a);

  // Live webhook ingest of an unseen form -> round-robin + default project, form recorded, notified
  assert.equal(await meta.ingestLead(a, LEADS.L1.id), "created");
  assert.equal(await meta.ingestLead(a, LEADS.L1.id), "skipped"); // idempotent
  const l1 = await prisma.lead.findUniqueOrThrow({ where: { metaLeadId: LEADS.L1.id }, include: { client: true } });
  assert.equal(l1.source, "META_ADS");
  assert.equal(l1.client.name, "سارة كريم");
  assert.equal(l1.client.phone, "+9647990002201");
  assert.equal(l1.projectId, pDefault.id);
  assert.ok(l1.agentId && l1.slaDueAt, "assigned with an SLA deadline");
  assert.match(l1.interest ?? "", /الكرادة/);
  assert.ok(await prisma.metaForm.findUnique({ where: { id: `TESTFORM_A_${SLUG}` } }), "unseen form recorded");
  assert.equal(await prisma.notification.count({ where: { entityId: l1.id, type: "LEAD_ASSIGNED" } }), 1);

  // Sync + map form B -> agent2 + villa project, then backfill: SLA 0, no notification, L1 skipped
  await meta.syncForms(a);
  await prisma.metaForm.update({ where: { id: `TESTFORM_B_${SLUG}` }, data: { assignedToId: agent2.id, projectId: pVilla.id } });
  const r = await meta.backfill(a);
  assert.deepEqual(r, { forms: 2, leads: 2, created: 1, skipped: 1 });
  const l2 = await prisma.lead.findUniqueOrThrow({ where: { metaLeadId: LEADS.L2.id }, include: { client: true } });
  assert.equal(l2.agentId, agent2.id);
  assert.equal(l2.projectId, pVilla.id);
  assert.equal(l2.slaMinutes, 0);
  assert.equal(l2.slaDueAt, null);
  assert.equal(l2.client.name, "علي حسن");
  assert.equal(await prisma.notification.count({ where: { entityId: l2.id } }), 0);
  assert.equal((await prisma.leadReassignment.findFirstOrThrow({ where: { leadId: l2.id } })).reason, "MANUAL");
  void agent1;
  console.log("meta: all checks passed");
} finally {
  await prisma.lead.deleteMany({ where: { agencyId: a } });
  await prisma.user.deleteMany({ where: { agencyId: a } });
  await prisma.project.deleteMany({ where: { agencyId: a } });
  await prisma.agency.delete({ where: { id: a } });
  await prisma.$disconnect();
  stub.close();
}
