import type { Track } from "@prisma/client";
import { prisma } from "@/lib/db";
import { requireAgency, isManager, allowedTracks, CRM } from "@/lib/session";
import { CAN_WORK, canWorkTrack } from "@/lib/leads";
import { roleLabel } from "@/lib/labels";
import { LinkButton, PageHeader } from "@/components/ui";
import { ImportWizard } from "./ImportWizard";

export default async function ImportLeadsPage() {
  const user = await requireAgency(CRM);
  const manager = isManager(user.role);
  const [projects, team] = await Promise.all([
    prisma.project.findMany({
      where: { agencyId: user.agencyId, isActive: true },
      orderBy: { nameAr: "asc" },
      select: { id: true, nameAr: true, developer: { select: { name: true } } },
    }),
    manager
      ? prisma.user.findMany({
          where: { agencyId: user.agencyId, ...CAN_WORK, role: { in: CRM } },
          orderBy: { createdAt: "asc" },
          select: { id: true, name: true, role: true },
        })
      : [],
  ]);

  return (
    <>
      <PageHeader
        title="استيراد الطلبات"
        description="ارفع ملف CSV بالعملاء المحتملين، راجع الأخطاء والتكرارات، ثم وزّعهم على الفريق."
        back={{ href: "/app/leads", label: "الطلبات الواردة" }}
        actions={!projects.length ? <LinkButton href="/app/settings/projects" variant="secondary">إضافة مشروع</LinkButton> : undefined}
      />
      <ImportWizard
        manager={manager}
        tracks={allowedTracks(user.role)}
        projects={projects.map((p) => ({ id: p.id, label: `${p.nameAr} · ${p.developer.name}` }))}
        team={team.map((u) => ({
          id: u.id,
          name: u.name,
          roleLabel: roleLabel[u.role],
          tracks: (["SALE", "RENT"] as Track[]).filter((t) => canWorkTrack(u.role, t)),
        }))}
      />
    </>
  );
}
