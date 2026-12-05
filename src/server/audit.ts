import "server-only";
import type { Prisma } from "@/generated/prisma/client";

/**
 * Audit trail for admin actions that affect pricing, schedules, transactions
 * and access (PRD §3.1). Written in the same transaction as the change.
 * Never put secrets (passwords, tokens) in `metadata`.
 */
export type AuditEntry = {
  actorId: string;
  action: string;
  entityType: string;
  entityId?: string | null;
  metadata?: Prisma.InputJsonValue;
};

export async function audit(tx: Prisma.TransactionClient, entry: AuditEntry): Promise<void> {
  await tx.auditLog.create({
    data: {
      actorId: entry.actorId,
      action: entry.action.slice(0, 80),
      entityType: entry.entityType.slice(0, 60),
      entityId: entry.entityId?.slice(0, 64) ?? null,
      metadata: entry.metadata,
    },
  });
}
