"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { Prisma } from "@/generated/prisma/client";
import { db } from "@/server/db";
import { env } from "@/lib/env";
import { hashPassword, verifyPassword } from "@/server/auth/password";
import {
  createSession,
  destroyAllSessionsForUser,
  destroySession,
  getClientIp,
} from "@/server/auth/session";
import { assertUser } from "@/server/auth/guards";
import { generateToken, hashToken } from "@/server/auth/tokens";
import { rateLimit, resetRateLimit } from "@/server/rate-limit";
import { fail, ok, zodFieldErrors, type ActionResult } from "@/lib/action-result";
import { homeForRole, roleCanAccess, safeNextPath, type AppRole } from "@/lib/roles";
import {
  changePasswordSchema,
  forgotPasswordSchema,
  loginSchema,
  profileSchema,
  registerSchema,
  resetPasswordSchema,
} from "@/lib/validation/auth";

const GENERIC_LOGIN_ERROR = "Incorrect email or password.";
const RESET_TOKEN_TTL_MS = 60 * 60 * 1000;

/**
 * Real bcrypt hash (same cost) compared against when the email doesn't exist,
 * so response time doesn't reveal whether an account exists. Computed once.
 */
let dummyHash: Promise<string> | undefined;
function getDummyHash(): Promise<string> {
  return (dummyHash ??= hashPassword(generateToken()));
}

function destinationFor(role: AppRole, next: string | null): string {
  const safe = safeNextPath(next);
  return safe && roleCanAccess(role, safe) && !safe.startsWith("/login") ? safe : homeForRole(role);
}

// ───────────────────────────── Login / logout ─────────────────────────────

export async function loginAction(input: unknown, next: string | null): Promise<ActionResult> {
  const parsed = loginSchema.safeParse(input);
  if (!parsed.success) return fail("Check the highlighted fields.", zodFieldErrors(parsed.error));
  const { email, password } = parsed.data;

  const ip = await getClientIp();
  const limitKey = `login:${ip}:${email}`;
  const limit = rateLimit(limitKey, 8, 15 * 60 * 1000);
  if (!limit.allowed) {
    return fail(`Too many sign-in attempts. Try again in ${Math.ceil(limit.retryAfterSeconds / 60)} min.`);
  }

  const user = await db.user.findUnique({
    where: { email },
    select: { id: true, passwordHash: true, role: true, isActive: true },
  });

  const valid = await verifyPassword(password, user?.passwordHash ?? (await getDummyHash()));
  if (!user || !valid) return fail(GENERIC_LOGIN_ERROR);
  if (!user.isActive) return fail("This account has been deactivated. Please contact the shop.");

  resetRateLimit(limitKey);
  await createSession(user.id);
  await db.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });

  redirect(destinationFor(user.role, next));
}

export async function logoutAction(): Promise<void> {
  await destroySession();
  redirect("/");
}

// ───────────────────────────── Registration ─────────────────────────────

export async function registerAction(input: unknown, next: string | null): Promise<ActionResult> {
  const parsed = registerSchema.safeParse(input);
  if (!parsed.success) return fail("Check the highlighted fields.", zodFieldErrors(parsed.error));
  const { name, email, phone, password } = parsed.data;

  const ip = await getClientIp();
  const limit = rateLimit(`register:${ip}`, 10, 60 * 60 * 1000);
  if (!limit.allowed) return fail("Too many sign-ups from this network. Please try again later.");

  let userId: string;
  try {
    const user = await db.user.create({
      data: { name, email, phone, passwordHash: await hashPassword(password), role: "CUSTOMER" },
      select: { id: true },
    });
    userId = user.id;
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
      return fail("An account with this email already exists.", {
        email: "An account with this email already exists. Try signing in.",
      });
    }
    throw err;
  }

  await createSession(userId);
  redirect(destinationFor("CUSTOMER", next));
}

// ───────────────────────────── Password reset ─────────────────────────────

/**
 * Always answers the same way whether or not the email exists (no account
 * enumeration). With no email provider configured in the MVP, the reset link is
 * written to the server log in development (see docs/ARCHITECTURE.md).
 */
export async function requestPasswordResetAction(input: unknown): Promise<ActionResult> {
  const parsed = forgotPasswordSchema.safeParse(input);
  if (!parsed.success) return fail("Check the highlighted fields.", zodFieldErrors(parsed.error));
  const { email } = parsed.data;

  const ip = await getClientIp();
  const limit = rateLimit(`reset:${ip}`, 5, 15 * 60 * 1000);
  if (!limit.allowed) return fail("Too many requests. Please wait a few minutes and try again.");

  const user = await db.user.findUnique({ where: { email }, select: { id: true, isActive: true } });
  if (user?.isActive) {
    const token = generateToken();
    await db.$transaction([
      // Only the newest link stays valid.
      db.passwordResetToken.deleteMany({ where: { userId: user.id, usedAt: null } }),
      db.passwordResetToken.create({
        data: { userId: user.id, tokenHash: hashToken(token), expiresAt: new Date(Date.now() + RESET_TOKEN_TTL_MS) },
      }),
    ]);
    const link = `${env.NEXT_PUBLIC_APP_URL}/reset-password?token=${token}`;
    if (env.NODE_ENV !== "production") {
      console.info(`[auth] Password reset link for ${email} (valid 1 hour):\n${link}`);
    }
  }

  return ok(undefined, "If an account exists for that email, a reset link has been sent.");
}

export async function resetPasswordAction(input: unknown): Promise<ActionResult> {
  const parsed = resetPasswordSchema.safeParse(input);
  if (!parsed.success) return fail("Check the highlighted fields.", zodFieldErrors(parsed.error));
  const { token, password } = parsed.data;

  const record = await db.passwordResetToken.findUnique({
    where: { tokenHash: hashToken(token) },
    select: { id: true, userId: true, expiresAt: true, usedAt: true },
  });
  if (!record || record.usedAt || record.expiresAt.getTime() <= Date.now()) {
    return fail("This reset link is invalid or has expired. Please request a new one.");
  }

  const passwordHash = await hashPassword(password);
  await db.$transaction([
    db.user.update({ where: { id: record.userId }, data: { passwordHash } }),
    db.passwordResetToken.update({ where: { id: record.id }, data: { usedAt: new Date() } }),
  ]);
  // Sign out every device that used the old password.
  await destroyAllSessionsForUser(record.userId);

  return ok(undefined, "Your password has been updated. Please sign in.");
}

// ───────────────────────────── Own profile ─────────────────────────────

export async function updateProfileAction(input: unknown): Promise<ActionResult> {
  const user = await assertUser().catch(() => null);
  if (!user) return fail("Your session has ended. Please sign in again.");

  const parsed = profileSchema.safeParse(input);
  if (!parsed.success) return fail("Check the highlighted fields.", zodFieldErrors(parsed.error));

  await db.user.update({
    where: { id: user.id },
    data: { name: parsed.data.name, phone: parsed.data.phone },
  });
  // Staff names appear on the public site and in dashboards.
  if (user.role !== "CUSTOMER") revalidatePath("/", "layout");
  return ok(undefined, "Profile updated.");
}

export async function changePasswordAction(input: unknown): Promise<ActionResult> {
  const user = await assertUser().catch(() => null);
  if (!user) return fail("Your session has ended. Please sign in again.");

  const parsed = changePasswordSchema.safeParse(input);
  if (!parsed.success) return fail("Check the highlighted fields.", zodFieldErrors(parsed.error));

  const limit = rateLimit(`change-password:${user.id}`, 5, 15 * 60 * 1000);
  if (!limit.allowed) return fail("Too many attempts. Please wait a few minutes.");

  const record = await db.user.findUniqueOrThrow({ where: { id: user.id }, select: { passwordHash: true } });
  if (!(await verifyPassword(parsed.data.currentPassword, record.passwordHash))) {
    return fail("Current password is incorrect.", { currentPassword: "Current password is incorrect." });
  }

  await db.user.update({
    where: { id: user.id },
    data: { passwordHash: await hashPassword(parsed.data.newPassword) },
  });
  // Keep this device signed in, sign out all others.
  await destroyAllSessionsForUser(user.id, true);
  return ok(undefined, "Password changed. Other devices have been signed out.");
}
