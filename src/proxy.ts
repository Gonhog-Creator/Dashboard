import { NextResponse, type NextRequest } from "next/server";
import { getToken } from "next-auth/jwt";

// Paths that authenticate themselves (login/auth flow, bearer-keyed machine
// endpoints). Everything else requires a dashboard session.
const PUBLIC_PATHS = [
  "/login",
  "/api/auth",
  "/api/bot/status",
  "/api/fits/ingest",
  "/api/reports/ingest",
];

export async function proxy(request: NextRequest) {
  // Auth is optional — when Google creds aren't configured, everything is open.
  if (!process.env.AUTH_GOOGLE_ID || !process.env.AUTH_GOOGLE_SECRET) {
    return NextResponse.next();
  }

  const { pathname } = request.nextUrl;
  if (PUBLIC_PATHS.some((p) => pathname.startsWith(p))) {
    return NextResponse.next();
  }

  const token = await getToken({
    req: request,
    secret: process.env.AUTH_SECRET,
    // The session cookie is issued under the __Secure- prefix when AUTH_URL is
    // https, but requests arriving via tailscale serve look plain-http
    // internally — so the cookie name must come from AUTH_URL's scheme, not
    // the proxied request URL, or the session is never found.
    secureCookie: (process.env.AUTH_URL ?? "").startsWith("https"),
  });
  if (!token) {
    const login = new URL("/login", request.url);
    login.searchParams.set("callbackUrl", pathname);
    return NextResponse.redirect(login);
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
