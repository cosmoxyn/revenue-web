import { NextResponse } from "next/server";
import { COOKIE, authConfigured, validToken } from "./lib/auth";

// Team lock. Every page and API needs the signed login cookie, except /login, /api/login, /logout,
// /api/health and static files. No SITE_PASSWORD or no SESSION_SECRET -> nobody gets in (fail closed).
const OPEN = ["/login", "/api/login", "/logout"];

export async function proxy(req) {
  const { pathname, search } = req.nextUrl;
  if (OPEN.includes(pathname)) return NextResponse.next();
  const api = pathname.startsWith("/api/");
  if (!authConfigured()) {
    if (api) return NextResponse.json({ error: "Site locked: login is not set up." }, { status: 503, headers: { "cache-control": "no-store" } });
    return NextResponse.redirect(new URL("/login?e=off", req.url));
  }
  if (await validToken(req.cookies.get(COOKIE)?.value)) return NextResponse.next();
  if (api) return NextResponse.json({ error: "Login needed." }, { status: 401, headers: { "cache-control": "no-store" } });
  const to = new URL("/login", req.url);
  if (pathname !== "/") to.searchParams.set("next", pathname + search);
  return NextResponse.redirect(to);
}

export const config = {
  matcher: ["/((?!api/health|_next/static|_next/image|favicon.ico|apple-icon.png|robots.txt).*)"],
};
