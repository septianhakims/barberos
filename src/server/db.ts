import "server-only";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";
import { env } from "@/lib/env";

/**
 * Prisma client singleton.
 * In development, Next.js hot reload re-evaluates modules; caching the client on
 * globalThis prevents exhausting PostgreSQL connections.
 */
function createPrismaClient() {
  // The driver adapter sends and reads timestamps without a UTC offset, so the
  // session must run in UTC. Without this, a server whose TimeZone is not UTC
  // (e.g. Asia/Jakarta) silently shifts every stored instant by its offset.
  const adapter = new PrismaPg({ connectionString: env.DATABASE_URL, options: "-c TimeZone=UTC" });
  return new PrismaClient({
    adapter,
    // Query errors are not logged here: expected ones (e.g. the 23P01 raised when
    // two bookings race for one slot) are handled by callers, and unexpected ones
    // surface where they are caught.
    log: ["warn"],
  });
}

type PrismaClientSingleton = ReturnType<typeof createPrismaClient>;

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClientSingleton | undefined;
};

export const db = globalForPrisma.prisma ?? createPrismaClient();

if (env.NODE_ENV !== "production") globalForPrisma.prisma = db;
