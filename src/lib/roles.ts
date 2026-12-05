/**
 * Role helpers shared by server and client. Client code uses these only to
 * choose navigation; every permission is enforced again on the server.
 */
export const ROLES = ["SUPER_ADMIN", "ADMIN", "BARBER", "CUSTOMER"] as const;
export type AppRole = (typeof ROLES)[number];

export const STAFF_ROLES: readonly AppRole[] = ["SUPER_ADMIN", "ADMIN", "BARBER"];
export const ADMIN_ROLES: readonly AppRole[] = ["SUPER_ADMIN", "ADMIN"];

export const ROLE_LABEL: Record<AppRole, string> = {
  SUPER_ADMIN: "Super Admin",
  ADMIN: "Admin",
  BARBER: "Barber",
  CUSTOMER: "Customer",
};

/** Landing page after sign-in for each role. */
export function homeForRole(role: AppRole): string {
  switch (role) {
    case "SUPER_ADMIN":
    case "ADMIN":
      return "/admin/dashboard";
    case "BARBER":
      return "/barber/dashboard";
    case "CUSTOMER":
      return "/account/appointments";
  }
}

/** Area prefixes and the roles allowed in each (mirrors server guards in layouts). */
export const PROTECTED_AREAS: { prefix: string; roles: readonly AppRole[] }[] = [
  { prefix: "/admin", roles: ADMIN_ROLES },
  { prefix: "/barber", roles: ["BARBER"] },
  { prefix: "/account", roles: ["CUSTOMER"] },
];

/**
 * Only allow same-site relative redirect targets ("/path"), never "//host" or
 * absolute URLs, to prevent open redirects via ?next=.
 */
export function safeNextPath(next: string | null | undefined): string | null {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) return null;
  return next;
}

/** Whether `role` may land on `path` (used to validate ?next= after sign-in). */
export function roleCanAccess(role: AppRole, path: string): boolean {
  const area = PROTECTED_AREAS.find((a) => path === a.prefix || path.startsWith(`${a.prefix}/`));
  return area ? area.roles.includes(role) : true;
}
