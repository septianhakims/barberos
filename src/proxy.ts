import { NextResponse, type NextRequest } from "next/server";

/**
 * Optimistic route protection (UX only — the security boundary is the
 * server-side guard in each protected layout and every Server Action).
 *
 * - Requests to protected areas without a session cookie are redirected to
 *   /login?next=… before any rendering work happens.
 * - Forwards the requested path as `x-pathname` so server guards can build
 *   the same ?next= link when a cookie exists but the session is invalid.
 */
const SESSION_COOKIE = "barberos_session";
const PROTECTED_PREFIXES = ["/admin", "/barber", "/account", "/booking/confirmation"];

export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const isProtected = PROTECTED_PREFIXES.some((p) => pathname === p || pathname.startsWith(`${p}/`));

  if (isProtected && !request.cookies.has(SESSION_COOKIE)) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.search = `?next=${encodeURIComponent(pathname + search)}`;
    return NextResponse.redirect(url);
  }

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-pathname", pathname + search);
  return NextResponse.next({ request: { headers: requestHeaders } });
}

export const config = {
  // Skip static assets and image optimisation; run on pages, actions and API routes.
  matcher: ["/((?!_next/static|_next/image|favicon.ico|robots.txt|sitemap.xml|.*\.(?:png|jpg|jpeg|svg|webp|avif|ico)$).*)"],
};
