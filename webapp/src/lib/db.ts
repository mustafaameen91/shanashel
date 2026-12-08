import { PrismaClient } from "@prisma/client";

// One client per process; survives Next dev hot reloads.
const g = globalThis as unknown as { prisma?: PrismaClient };
export const prisma = g.prisma ?? new PrismaClient();
if (process.env.NODE_ENV !== "production") g.prisma = prisma;
