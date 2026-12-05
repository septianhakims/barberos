import { NextResponse } from "next/server";
import { getCurrentUser } from "@/server/auth/session";
import { homeForRole } from "@/lib/roles";

/**
 * Minimal identity for client UI (header user menu). The public pages are
 * cached, so they can't read the session at render time; the header asks here.
 * Exposes no more than the user's own first name and role.
 */
export async function GET() {
  const user = await getCurrentUser();
  const body = user
    ? { user: { firstName: user.name.split(" ")[0], role: user.role, home: homeForRole(user.role) } }
    : { user: null };
  return NextResponse.json(body, { headers: { "Cache-Control": "private, no-store" } });
}
