import "server-only";
import { db } from "@/server/db";

/** The signed-in user's latest notifications and unread count. */
export async function getMyNotifications(userId: string, take = 12) {
  const [items, unread] = await Promise.all([
    db.notification.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      take,
      select: { id: true, title: true, body: true, link: true, readAt: true, createdAt: true },
    }),
    db.notification.count({ where: { userId, readAt: null } }),
  ]);
  return { items, unread };
}

export type MyNotifications = Awaited<ReturnType<typeof getMyNotifications>>;
