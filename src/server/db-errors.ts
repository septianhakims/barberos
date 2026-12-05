import "server-only";

/**
 * PostgreSQL error inspection for errors raised through Prisma + @prisma/adapter-pg.
 *
 * With driver adapters, Prisma wraps database errors as
 * `PrismaClientKnownRequestError { code: "P20xx", meta.driverAdapterError.cause.originalCode }`.
 * Unique violations keep the classic `P2002` code; other SQLSTATEs (e.g. the
 * 23P01 raised by the `appointments_no_overlap` EXCLUDE constraint) are only
 * visible through the adapter cause.
 */

type UnknownRecord = Record<string, unknown>;

function isRecord(value: unknown): value is UnknownRecord {
  return typeof value === "object" && value !== null;
}

/** SQLSTATE of the underlying PostgreSQL error, if any. */
export function pgErrorCode(error: unknown): string | null {
  if (!isRecord(error)) return null;
  const meta = error.meta;
  if (isRecord(meta) && isRecord(meta.driverAdapterError)) {
    const cause = meta.driverAdapterError.cause;
    if (isRecord(cause)) {
      if (typeof cause.originalCode === "string") return cause.originalCode;
      if (typeof cause.code === "string") return cause.code;
    }
  }
  // Raw pg errors (e.g. from $executeRaw) carry the SQLSTATE directly.
  if (typeof error.code === "string" && /^[0-9A-Z]{5}$/.test(error.code)) return error.code;
  return null;
}

/** Constraint name reported by PostgreSQL, if any. */
export function pgConstraint(error: unknown): string | null {
  if (!isRecord(error) || !isRecord(error.meta)) return null;
  const adapter = error.meta.driverAdapterError;
  if (isRecord(adapter) && isRecord(adapter.cause)) {
    const message = adapter.cause.originalMessage ?? adapter.cause.message;
    if (typeof message === "string") return /constraint "([^"]+)"/.exec(message)?.[1] ?? null;
  }
  return null;
}

/** Two active appointments for one barber would overlap (anti-double-booking constraint). */
export function isBookingOverlapError(error: unknown): boolean {
  return pgErrorCode(error) === "23P01";
}

/** Unique constraint violation (Prisma P2002 / SQLSTATE 23505). */
export function isUniqueViolation(error: unknown, field?: string): boolean {
  if (!isRecord(error)) return false;
  const unique = error.code === "P2002" || pgErrorCode(error) === "23505";
  if (!unique || !field) return unique;
  return JSON.stringify(error.meta ?? {}).includes(field);
}
