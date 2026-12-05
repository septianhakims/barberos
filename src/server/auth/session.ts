import "server-only";
import { cache } from "react";
import { cookies, headers } from "next/headers";
import { db } from "@/server/db";
import { env } from "@/lib/env";
import type { AppRole } from "@/lib/roles";
import { generateToken, hashToken } from "./tokens";

/**
 * Database-backed sessions (PRD AUTH-005).
 * - Cookie holds an opaque random token; the DB stores only its HMAC.
 * - httpOnly + SameSite=Lax + Secure in production; 30-day lifetime.
 * - Revocable: deleting the row signs the device out (logout, password reset).
 */
export const SESSION_COOKIE = "barberos_session";
const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;
/** Only write last_seen_at at most this often, to avoid a DB write per request. */
const TOUCH_INTERVAL_MS = 10 * 60 * 1000;

export type SessionUser = {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  role: AppRole;
};

export async function createSession(userId: string): Promise<void> {
  const token = generateToken();
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS);
  const h = await headers();

  // Housekeeping: drop this user's expired sessions so the table doesn't grow unbounded.
  await db.session.deleteMany({ where: { userId, expiresAt: { lte: new Date() } } });
  await db.session.create({
    data: {
      userId,
      tokenHash: hashToken(token),
      expiresAt,
      userAgent: h.get("user-agent")?.slice(0, 512) ?? null,
      ipAddress: clientIp(h),
    },
  });

  const store = await cookies();
  store.set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires: expiresAt,
  });
}

/** Revoke the current session (DB row + cookie). Safe to call when signed out. */
export async function destroySession(): Promise<void> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (token) {
    await db.session.deleteMany({ where: { tokenHash: hashToken(token) } });
  }
  store.delete(SESSION_COOKIE);
}

/** Revoke every session of a user, e.g. after a password reset. */
export async function destroyAllSessionsForUser(userId: string, exceptCurrent = false): Promise<void> {
  if (!exceptCurrent) {
    await db.session.deleteMany({ where: { userId } });
    return;
  }
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  await db.session.deleteMany({
    where: { userId, ...(token ? { tokenHash: { not: hashToken(token) } } : {}) },
  });
}

/**
 * The signed-in user for this request, or null. Cached per request, so layouts
 * and pages can all call it. Expired sessions and deactivated users are treated
 * as signed out.
 */
export const getCurrentUser = cache(async (): Promise<SessionUser | null> => {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return null;

  const session = await db.session.findUnique({
    where: { tokenHash: hashToken(token) },
    select: {
      id: true,
      expiresAt: true,
      lastSeenAt: true,
      user: { select: { id: true, name: true, email: true, phone: true, role: true, isActive: true } },
    },
  });

  if (!session) return null;
  const now = Date.now();
  if (session.expiresAt.getTime() <= now || !session.user.isActive) {
    await db.session.delete({ where: { id: session.id } }).catch(() => undefined);
    return null;
  }

  if (now - session.lastSeenAt.getTime() > TOUCH_INTERVAL_MS) {
    await db.session
      .update({ where: { id: session.id }, data: { lastSeenAt: new Date(now) } })
      .catch(() => undefined);
  }

  const { id, name, email, phone, role } = session.user;
  return { id, name, email, phone, role };
});

function clientIp(h: Headers): string | null {
  const forwarded = h.get("x-forwarded-for")?.split(",")[0]?.trim();
  return (forwarded || h.get("x-real-ip") || null)?.slice(0, 64) ?? null;
}

export async function getClientIp(): Promise<string> {
  return clientIp(await headers()) ?? "unknown";
}
