// Public Meta Lead Ads webhook (no session). GET = subscription handshake; POST = leadgen
// events signed with X-Hub-Signature-256. We answer 200 at once and ingest after the response.
import { after, type NextRequest } from "next/server";
import { ingestLead, metaActive, metaAgencyId, verifySignature, verifyToken, type WebhookBody } from "../../_lib/meta";

export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams;
  if (verifyToken(q.get("hub.mode"), q.get("hub.verify_token"))) {
    return new Response(q.get("hub.challenge") ?? "", { headers: { "content-type": "text/plain" } });
  }
  return Response.json({ error: "forbidden" }, { status: 403 });
}

export async function POST(req: NextRequest) {
  // Integration off (no secret/token): accept and drop, so Meta doesn't retry forever.
  if (!metaActive()) return new Response("EVENT_RECEIVED");
  const raw = await req.text(); // the HMAC is over the exact bytes Meta sent
  if (!verifySignature(raw, req.headers.get("x-hub-signature-256"))) {
    return Response.json({ error: "bad_signature" }, { status: 401 });
  }
  let body: WebhookBody;
  try {
    body = JSON.parse(raw || "{}");
  } catch {
    return Response.json({ error: "bad_json" }, { status: 400 });
  }
  const events = (body.entry ?? [])
    .flatMap((e) => e.changes ?? [])
    .map((c) => c.value)
    .filter((v): v is { leadgen_id: string; form_id?: string } => !!v?.leadgen_id);

  if (events.length) {
    after(async () => {
      const agencyId = await metaAgencyId();
      if (!agencyId) return console.warn("[meta] META_COMPANY_SLUG missing or unknown, lead events ignored");
      for (const v of events) {
        try {
          const r = await ingestLead(agencyId, v.leadgen_id, v.form_id);
          console.info(`[meta] lead ${v.leadgen_id}: ${r}`);
        } catch (err) {
          console.error(`[meta] lead ${v.leadgen_id} ingestion failed`, err);
        }
      }
    });
  }
  return new Response("EVENT_RECEIVED");
}
