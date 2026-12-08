"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireAgency, MANAGERS, type AgencyUser } from "@/lib/session";
import { CAN_WORK, canWorkTrack } from "@/lib/leads";
import type { ActionResult } from "@/components/client";
import { MetaError, backfill, metaStatus, metaTrack, syncForms } from "@/app/api/_lib/meta";

/** The Graph credentials are per deployment: only the configured agency may use them. */
function tenantError(user: AgencyUser): string | null {
  const s = metaStatus(user.agency.slug);
  if (!s.active) return "ربط ميتا غير مفعّل على الخادم";
  if (!s.usable) return "ربط ميتا على هذا الخادم مخصّص لشركة أخرى";
  return null;
}

const graphFail = (e: unknown): ActionResult => {
  console.error("[meta]", e);
  if (e instanceof MetaError && e.message === "meta_page_unknown") return { error: "تعذّر تحديد صفحة فيسبوك. اضبط META_PAGE_ID على الخادم." };
  if (e instanceof MetaError && e.message.startsWith("no default")) return { error: "لا توجد مرحلة بداية لمسار ميتا. أضفها من إعدادات المراحل." };
  return { error: "تعذّر الاتصال بفيسبوك. تحقق من رمز الوصول ثم أعد المحاولة." };
};

export async function syncMetaForms(): Promise<ActionResult> {
  const user = await requireAgency(MANAGERS);
  const err = tenantError(user);
  if (err) return { error: err };
  try {
    const { forms } = await syncForms(user.agencyId);
    revalidatePath("/app/settings/meta");
    return { ok: true, message: `تمت مزامنة ${forms.length} نموذج` };
  } catch (e) {
    return graphFail(e);
  }
}

export async function backfillMeta(): Promise<ActionResult> {
  const user = await requireAgency(MANAGERS);
  const err = tenantError(user);
  if (err) return { error: err };
  try {
    const r = await backfill(user.agencyId);
    revalidatePath("/app/settings/meta");
    revalidatePath("/app/settings/projects");
    revalidatePath("/app/leads");
    return { ok: true, message: `تم: ${r.forms} نموذج، ${r.leads} عميل. أُضيف ${r.created} وتُخطّي ${r.skipped} موجود مسبقاً.` };
  } catch (e) {
    return graphFail(e);
  }
}

const formSchema = z.object({
  id: z.string().min(1),
  assignedToId: z.string().optional().transform((v) => v || null),
  projectId: z.string().optional().transform((v) => v || null),
});

export async function saveMetaForm(_: ActionResult, form: FormData): Promise<ActionResult> {
  const user = await requireAgency(MANAGERS);
  const r = formSchema.safeParse(Object.fromEntries(form));
  if (!r.success) return { error: "بيانات غير صالحة" };
  const a = user.agencyId;
  const { id, assignedToId, projectId } = r.data;
  if (!(await prisma.metaForm.findFirst({ where: { id, agencyId: a } }))) return { error: "النموذج غير موجود" };
  if (assignedToId) {
    const u = await prisma.user.findFirst({ where: { id: assignedToId, agencyId: a, ...CAN_WORK }, select: { role: true } });
    if (!u) return { error: "الموظف غير متاح" };
    if (!canWorkTrack(u.role, metaTrack())) return { error: "هذا الموظف لا يعمل على مسار طلبات ميتا" };
  }
  if (projectId && !(await prisma.project.findFirst({ where: { id: projectId, agencyId: a } }))) return { error: "المشروع غير موجود" };
  await prisma.metaForm.updateMany({ where: { id, agencyId: a }, data: { assignedToId, projectId } });
  revalidatePath("/app/settings/meta");
  return { ok: true, message: "حُفظ" };
}
