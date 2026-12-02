import { NextResponse } from "next/server";
import { COOKIE, authConfigured, passwordOk, makeToken, cookieOptions, safeNext } from "../../../lib/auth";

export const dynamic = "force-dynamic";

// POST from the /login form. Right password -> signed cookie (7 days) -> back to the page asked for.
export async function POST(req) {
  const f = await req.formData().catch(() => null);
  const next = safeNext(f?.get("next"));
  const back = (e) => {
    const u = new URL("/login", req.url);
    u.searchParams.set("e", e);
    if (next !== "/") u.searchParams.set("next", next);
    return NextResponse.redirect(u, 303);
  };
  if (!authConfigured()) return back("off");
  if (!(await passwordOk(String(f?.get("password") ?? "")))) {
    await new Promise((r) => setTimeout(r, 700)); // slow down guessing
    return back("1");
  }
  const res = NextResponse.redirect(new URL(next, req.url), 303);
  res.cookies.set(COOKIE, await makeToken(), cookieOptions());
  res.headers.set("cache-control", "no-store");
  return res;
}
