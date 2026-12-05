import "server-only";
import { createHmac, randomBytes } from "node:crypto";
import { env } from "@/lib/env";

/** 256-bit random token, URL-safe. Sent to the client (cookie or reset link) only. */
export function generateToken(): string {
  return randomBytes(32).toString("base64url");
}

/**
 * Keyed hash of a token for storage. A leaked database alone cannot be used to
 * forge cookies or reset links, because the key (SESSION_SECRET) lives only in
 * the environment.
 */
export function hashToken(token: string): string {
  return createHmac("sha256", env.SESSION_SECRET).update(token).digest("hex");
}

