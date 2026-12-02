// Simple team login: one shared password (SITE_PASSWORD) -> signed cookie (HMAC-SHA256 with SESSION_SECRET), 7 days.
// Fail closed: if SITE_PASSWORD or SESSION_SECRET is missing, nobody gets in.
// Web Crypto only (works in proxy.js, route handlers and pages). No library.
export const COOKIE = "cx_session";
export const MAX_AGE = 7 * 24 * 60 * 60; // seconds

export const authConfigured = () => Boolean(process.env.SITE_PASSWORD && process.env.SESSION_SECRET);

const te = new TextEncoder();
const hex = (buf) => Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, "0")).join("");

async function hmac(text) {
  const key = await crypto.subtle.importKey("raw", te.encode(process.env.SESSION_SECRET), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return hex(await crypto.subtle.sign("HMAC", key, te.encode(text)));
}

function sameText(a, b) {
  if (typeof a !== "string" || typeof b !== "string" || a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}

// The password is part of the signed text: a new SITE_PASSWORD logs everybody out.
const signed = (exp) => hmac(`v1.${exp}.${process.env.SITE_PASSWORD}`);

export async function makeToken(now = Date.now()) {
  const exp = Math.floor(now / 1000) + MAX_AGE;
  return `${exp}.${await signed(exp)}`;
}

export async function validToken(token, now = Date.now()) {
  if (!authConfigured() || !token) return false;
  const m = /^(\d{10})\.([0-9a-f]{64})$/.exec(String(token));
  if (!m || Number(m[1]) <= Math.floor(now / 1000)) return false;
  return sameText(m[2], await signed(m[1]));
}

// Compare HMACs of both, so the time does not depend on how much of the password is right.
export async function passwordOk(given) {
  if (!authConfigured() || typeof given !== "string" || !given) return false;
  return sameText(await hmac("pw." + given), await hmac("pw." + process.env.SITE_PASSWORD));
}

export const cookieOptions = (maxAge = MAX_AGE) => ({ httpOnly: true, secure: true, sameSite: "lax", path: "/", maxAge });

// Only a local path is allowed after login (no open redirect).
export const safeNext = (n) => (typeof n === "string" && /^\/(?![/\\])/.test(n) && !n.startsWith("/login") ? n : "/");
