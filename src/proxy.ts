import { NextResponse, type NextRequest } from "next/server";
import { getSessionCookie } from "better-auth/cookies";

/**
 * Fast bounce for signed-out visitors. This only checks that a session cookie
 * exists; every page and action still verifies the session for real.
 */
export function proxy(request: NextRequest) {
  const signedIn = Boolean(getSessionCookie(request));
  // The front door: send people straight on without rendering a page that only redirects.
  if (request.nextUrl.pathname === "/") {
    return NextResponse.redirect(new URL(signedIn ? "/home" : "/login", request.url));
  }
  if (!signedIn) {
    const url = new URL("/login", request.url);
    const path = request.nextUrl.pathname + request.nextUrl.search;
    if (path !== "/") url.searchParams.set("next", path);
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = {
  matcher: [
    "/",
    "/home/:path*",
    "/roadmaps/:path*",
    "/tasks/:path*",
    "/assignments/:path*",
    "/reviews/:path*",
    "/people/:path*",
    "/attendance/:path*",
    "/progress/:path*",
    "/announcements/:path*",
    "/settings/:path*",
    "/admin/:path*",
    "/welcome",
  ],
};
