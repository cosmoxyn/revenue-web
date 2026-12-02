import { NextResponse } from "next/server";
import { COOKIE, cookieOptions } from "../../lib/auth";

export const dynamic = "force-dynamic";

// Log out: clear the cookie, back to /login. POST from the header button; GET also works (a typed link).
function out(req) {
  const res = NextResponse.redirect(new URL("/login?out=1", req.url), 303);
  res.cookies.set(COOKIE, "", cookieOptions(0));
  res.headers.set("cache-control", "no-store");
  return res;
}
export const GET = out;
export const POST = out;
