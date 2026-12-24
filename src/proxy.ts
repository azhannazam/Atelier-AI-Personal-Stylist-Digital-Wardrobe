import { NextResponse, type NextRequest } from "next/server";

/**
 * Optimistic route protection: redirect signed-out visitors to /login before rendering.
 * Real authorisation happens server-side (session lookup) in every page and API route.
 */
const PUBLIC = ["/login", "/register"];

export function proxy(req: NextRequest) {
  const hasSession = req.cookies.has("atelier_session");
  const { pathname } = req.nextUrl;
  const isPublic = PUBLIC.some((p) => pathname === p || pathname.startsWith(`${p}/`));
  if (!hasSession && !isPublic) {
    const url = req.nextUrl.clone();
    url.pathname = "/login";
    url.search = pathname === "/" ? "" : `?next=${encodeURIComponent(pathname)}`;
    return NextResponse.redirect(url);
  }
  // Signed-in users on /login are redirected by the (auth) layout after a real session check,
  // so a stale cookie can never cause a redirect loop.
  return NextResponse.next();
}

export const config = {
  // Skip API routes (they authenticate themselves), Next internals and static files.
  matcher: ["/((?!api|_next/static|_next/image|icons|sw.js|offline.html|manifest.webmanifest|favicon.ico).*)"],
};
