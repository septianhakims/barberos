import "server-only";
import type { NotificationType } from "@/generated/prisma/enums";
import type { Prisma } from "@/generated/prisma/client";

/**
 * In-app notifications (PRD BK-011: confirmations are displayed in the app; no
 * paid email/SMS/WhatsApp provider is required). Written inside the caller's
 * transaction so a notification never exists for a change that rolled back.
 */
export type NotificationInput = {
  userId: string;
  type: NotificationType;
  title: string;
  body?: string;
  link?: string;
};

export async function notify(tx: Prisma.TransactionClient, items: NotificationInput[]): Promise<void> {
  if (items.length === 0) return;
  await tx.notification.createMany({
    data: items.map((n) => ({
      userId: n.userId,
      type: n.type,
      title: n.title.slice(0, 160),
      body: n.body?.slice(0, 1000) ?? null,
      link: n.link?.slice(0, 300) ?? null,
    })),
  });
}
