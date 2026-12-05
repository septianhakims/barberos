import "server-only";
import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { homeForRole, type AppRole } from "@/lib/roles";
import { getCurrentUser, type SessionUser } from "./session";

/**
 * Data-access-layer guards (PRD §3.1: authorization enforced on the server).
 * Use in layouts/pages (they redirect) and in Server Actions via the
 * `assert*` variants (they throw, so the action returns an error).
 */

export class AuthError extends Error {
  constructor(
    message: string,
    public readonly status: 401 | 403,
  ) {
    super(message);
    this.name = "AuthError";
  }
}

async function currentPath(): Promise<string> {
  const h = await headers();
  return h.get("x-pathname") ?? "/";
}

/** Page/layout guard: signed in, else redirect to /login?next=<current path>. */
export async function requireUser(): Promise<SessionUser> {
  const user = await getCurrentUser();
  if (!user) {
    redirect(`/login?next=${encodeURIComponent(await currentPath())}`);
  }
  return user;
}

/**
 * Page/layout guard: signed in with one of `roles`.
 * Signed-in users with the wrong role land on /forbidden (TC-005).
 */
export async function requireRole(roles: readonly AppRole[]): Promise<SessionUser> {
  const user = await requireUser();
  if (!roles.includes(user.role)) {
    redirect(`/forbidden?home=${encodeURIComponent(homeForRole(user.role))}`);
  }
  return user;
}

/** Action guard: throws AuthError(401) when signed out. */
export async function assertUser(): Promise<SessionUser> {
  const user = await getCurrentUser();
  if (!user) throw new AuthError("Please sign in to continue.", 401);
  return user;
}

/** Action guard: throws AuthError(403) when the role is not allowed. */
export async function assertRole(roles: readonly AppRole[]): Promise<SessionUser> {
  const user = await assertUser();
  if (!roles.includes(user.role)) {
    throw new AuthError("You don't have permission to do that.", 403);
  }
  return user;
}
