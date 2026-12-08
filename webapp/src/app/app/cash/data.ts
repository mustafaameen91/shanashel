import "server-only";
import { prisma } from "@/lib/db";
import { latestFxRate } from "@/lib/finance";
import type { EntryOptions } from "./EntryDialog";

/** Pickers for the cash entry dialog, for one direction. */
export async function entryOptions(agencyId: string, direction: "IN" | "OUT"): Promise<EntryOptions> {
  const [categories, team, projects, fx] = await Promise.all([
    prisma.cashCategory.findMany({ where: { agencyId, direction, isActive: true }, orderBy: { name: "asc" }, select: { id: true, name: true } }),
    prisma.user.findMany({ where: { agencyId, isActive: true }, orderBy: { name: "asc" }, select: { id: true, name: true } }),
    prisma.project.findMany({ where: { agencyId }, orderBy: [{ isActive: "desc" }, { nameAr: "asc" }], select: { id: true, nameAr: true } }),
    latestFxRate(agencyId),
  ]);
  return { categories, team, projects: projects.map((p) => ({ id: p.id, name: p.nameAr })), latestRate: fx?.rate ?? null };
}

const DAY = /^\d{4}-\d{2}-\d{2}$/;
/** from/to search params (inclusive days), defaulting to the current month. */
export function rangeFrom(sp: { from?: string; to?: string }, defaultMonth = true) {
  const now = new Date();
  const first = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)).toISOString().slice(0, 10);
  const last = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 0)).toISOString().slice(0, 10);
  let from = sp.from && DAY.test(sp.from) ? sp.from : defaultMonth ? first : "";
  let to = sp.to && DAY.test(sp.to) ? sp.to : defaultMonth ? last : "";
  if (from && to && from > to) [from, to] = [to, from];
  return { from, to };
}

export const dayDate = (s: string) => new Date(`${s}T00:00:00Z`);
