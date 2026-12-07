import { db } from "../lib/db";
import { lastSync, STALE_MIN } from "../lib/fresh";
import { plat } from "../lib/fmt";
import Ago from "../lib/Ago";
import { contactType } from "../lib/stage";

export const dynamic = "force-dynamic";

// Owner 7 Dec: a clean dashboard in plain words: 4 big numbers, what needs you, who is waiting, where leads come from.
function Big({ href, label, n, sub, tone }) {
  return (
    <a className={`kpi ${tone || ""}`} href={href}>
      <span className="kl">{label}</span><span className="kn">{n}</span>{sub && <span className="ks">{sub}</span>}
    </a>
  );
}

export default async function Home() {
  const d = await db();
  const [status, leads, out] = await Promise.all([
    lastSync(),
    d.collection("leads").find({}, { projection: { stage: 1, platforms: 1, found: 1, "detail.first_seen": 1, outbound: 1, research: 1 } }).toArray(),
    d.collection("outreach").find({}, { projection: { events: 1, label: 1 } }).toArray(),
  ]);
  const n = (s) => leads.filter((l) => (l.stage || "not_researched") === s).length;
  const replies = out.filter((o) => (o.events || []).some((e) => e.kind === "reply_in")).length;
  const emailed = out.filter((o) => (o.events || []).some((e) => e.kind === "email_sent")).length;
  const followups = out.filter((o) => o.label?.code === "followup_due").length;
  const byDay = {};
  for (const l of leads.filter((x) => x.stage === "real")) {
    const dy = String(l.detail?.first_seen || l.found || "").slice(0, 10); if (!dy) continue;
    byDay[dy] = byDay[dy] || [0, 0]; byDay[dy][0]++; if (contactType(l) === "person") byDay[dy][1]++;
  }
  const waiting = Object.entries(byDay).sort((a, b) => (a[0] < b[0] ? 1 : -1)).slice(0, 7);
  const platCount = {};
  for (const l of leads.filter((x) => ["real", "contacted", "replied", "bounced"].includes(x.stage)))
    for (const p of (l.platforms || []).slice(0, 1)) platCount[p] = (platCount[p] || 0) + 1;
  const plats = Object.entries(platCount).sort((a, b) => b[1] - a[1]);
  const maxP = Math.max(1, ...plats.map(([, v]) => v));
  const lp = status.loop || {};
  const fmtDay = (dy) => new Date(dy + "T00:00:00Z").toLocaleDateString("en-GB", { weekday: "short", day: "2-digit", month: "short", timeZone: "UTC" });
  return (
    <>
      <div className="pagehead"><div>
        <h1>Today</h1>
        <div className="status-line"><Ago iso={status.at} warn={STALE_MIN} />
          <span className="row" style={{ gap: 6 }}><span className={`dot ${lp.running ? "real" : "dropped"}`} />
            Lead search {lp.running ? "is running now" : "is not running (it runs every night 19:05–06:45)"}</span></div>
      </div></div>

      <div className="kpis">
        <Big href="/leads?stage=real" label="Ready to contact" n={n("real")} sub="checked, not emailed yet" tone="attn" />
        <Big href="/leads?stage=reached" label="Contacted" n={emailed} sub="companies we emailed" />
        <Big href="/leads?stage=replied" label="Replied" n={replies} sub="real answers" tone={replies ? "good" : ""} />
        <Big href="/leads?stage=bounced" label="Email bounced" n={n("bounced")} sub="we look for another contact" />
      </div>

      <div className="grid2" style={{ marginTop: 18 }}>
        <section>
          <h2>Needs you</h2>
          <div className="panel"><ul className="mini">
            <li><a className="l" href="/leads?stage=replied">Replies to answer</a><span className="r num">{replies}</span></li>
            <li><a className="l" href="/outreach?show=followup">Follow-ups due</a><span className="r num">{followups}</span></li>
            <li><a className="l" href="/leads?stage=hold">Leads that need a check</a><span className="r num">{n("hold")}</span></li>
            <li><a className="l" href="/leads?stage=bounced">Bounced emails</a><span className="r num">{n("bounced")}</span></li>
          </ul></div>
          <p className="muted tiny-text" style={{ margin: "8px 2px 0" }}>Drafts are approved in the team dashboard on the Mac. Nothing is sent without a yes.</p>
        </section>
        <section>
          <h2>Ready to contact — by the day we found them</h2>
          {waiting.length === 0 ? <p className="muted">Everyone ready has been contacted.</p> : (
            <div className="panel"><ul className="mini">{waiting.map(([dy, [c, p]]) => (
              <li key={dy}><a className="l" href={`/leads?stage=real&found=${dy}`}>{fmtDay(dy)}<span className="muted small"> · {p} with a person's email</span></a>
                <span className="r num">{c}</span></li>))}</ul></div>)}
        </section>
      </div>

      <h2>Where our leads come from</h2>
      <div className="panel" style={{ padding: "10px 16px" }}>{plats.map(([p, v]) => (
        <a key={p} className="hbar" href={`/leads?stage=all&platform=${p}`}><span className="hl">{plat(p)}</span>
          <span className="ht"><span className="hf" style={{ width: `${(v / maxP) * 100}%` }} /></span><span className="hv">{v}</span></a>))}
        <p className="muted tiny-text" style={{ margin: "6px 0 0" }}>Companies we could contact (ready, contacted, replied or bounced), by the site where we found their post.</p></div>
    </>
  );
}
