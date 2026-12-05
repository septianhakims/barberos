"use server";

import { db } from "@/server/db";
import { assertUser } from "@/server/auth/guards";
import { fail, ok, type ActionResult } from "@/lib/action-result";

/** Mark all of the caller's own notifications as read. The client refreshes its view. */
export async function markNotificationsReadAction(): Promise<ActionResult> {
  const user = await assertUser().catch(() => null);
  if (!user) return fail("Please sign in again.");
  await db.notification.updateMany({ where: { userId: user.id, readAt: null }, data: { readAt: new Date() } });
  return ok(undefined);
}
