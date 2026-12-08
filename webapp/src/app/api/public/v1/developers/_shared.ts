import type { Prisma } from "@prisma/client";
import { abs } from "@/lib/mobile-serializers";

// Developers are per-agency: public when active and their agency is accepted (or platform-wide).
export const DEVELOPER_WHERE = {
  isActive: true,
  OR: [{ agencyId: null }, { agency: { is: { status: "ACCEPTED" } } }],
} satisfies Prisma.DeveloperWhereInput;
export const PROJECT_WHERE = { isActive: true, agency: { is: { status: "ACCEPTED" } } } satisfies Prisma.ProjectWhereInput;

export const projectSelect = {
  id: true, nameAr: true, districtAr: true, imageUrl: true, status: true,
  _count: { select: { units: { where: { status: "AVAILABLE" } } } },
} satisfies Prisma.ProjectSelect;
type ProjectRow = Prisma.ProjectGetPayload<{ select: typeof projectSelect }>;

export const developerSelect = {
  id: true, name: true, taglineAr: true, logoUrl: true, phone: true, createdAt: true,
  projects: { where: PROJECT_WHERE, select: projectSelect, orderBy: { createdAt: "asc" } },
} satisfies Prisma.DeveloperSelect;
type DeveloperRow = Prisma.DeveloperGetPayload<{ select: typeof developerSelect }>;

export const toProject = (p: ProjectRow, origin: string) => ({
  id: p.id,
  nameAr: p.nameAr,
  districtAr: p.districtAr,
  imageUrl: abs(origin, p.imageUrl),
  units: p._count.units,
  status: p.status === "READY" ? "ready" : "offPlan",
});

// No cover/established year/verification on the new Developer: cover = first project image,
// year = 0 (unknown), isVerified false (brass is for field verification only).
export const toDeveloper = (d: DeveloperRow, origin: string) => ({
  id: d.id,
  name: d.name,
  taglineAr: d.taglineAr ?? "",
  logoUrl: abs(origin, d.logoUrl ?? "/icons/icon-192.png"),
  coverUrl: abs(origin, d.projects.find((p) => p.imageUrl)?.imageUrl),
  projects: d.projects.length,
  units: d.projects.reduce((s, p) => s + p._count.units, 0),
  establishedYear: 0,
  isVerified: false,
});
