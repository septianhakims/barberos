import { randomInt } from "node:crypto";

/** Crockford-style alphabet without ambiguous characters (0/O, 1/I/L, U). */
const ALPHABET = "23456789ABCDEFGHJKMNPQRSTVWXYZ";

function randomCode(length: number): string {
  let out = "";
  for (let i = 0; i < length; i++) out += ALPHABET[randomInt(ALPHABET.length)];
  return out;
}

/**
 * Booking reference shown to customers, e.g. "BRB-7K3Q9X".
 * ~729M combinations; uniqueness is still guaranteed by a DB unique index and
 * callers retry on collision.
 */
export function generateBookingReference(): string {
  return `BRB-${randomCode(6)}`;
}

/** Receipt number, e.g. "INV-20261205-4KQ7". `datePart` is yyyyMMdd in shop time. */
export function generateReceiptNumber(datePart: string): string {
  return `INV-${datePart}-${randomCode(4)}`;
}
