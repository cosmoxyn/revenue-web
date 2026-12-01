import { db } from "../../../lib/db";

export const dynamic = "force-dynamic";

// Says WHICH part fails (never prints the connection string or password).
export async function GET() {
  const uri = process.env.MONGODB_URI || "";
  const out = {
    MONGODB_URI_set: Boolean(uri),
    uri_starts_ok: uri.startsWith("mongodb+srv://") || uri.startsWith("mongodb://"),
    uri_has_brackets: /<|>/.test(uri),
    MONGODB_DB: process.env.MONGODB_DB || "(default cosmoxyn_revenue)",
  };
  try {
    const d = await db();
    out.leads = await d.collection("leads").countDocuments({});
    out.ok = true;
  } catch (e) {
    const m = String(e?.message || e);
    out.ok = false;
    out.reason = /not set/.test(m) ? "MONGODB_URI is missing in Vercel (Production)"
      : /auth|Authentication/i.test(m) ? "Wrong user name or password in MONGODB_URI"
      : /Server selection timed out|ENOTFOUND|ECONNREFUSED|timed out/i.test(m) ? "Atlas Network Access: 0.0.0.0/0 is not Active yet (or wrong cluster host)"
      : /not authorized|Unauthorized/i.test(m) ? "The user has no read role on the database"
      : "Other: " + m.replace(/mongodb(\+srv)?:\/\/[^\s]+/g, "[uri]").slice(0, 160);
  }
  return Response.json(out, { headers: { "cache-control": "no-store" } });
}
