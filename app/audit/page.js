import { db } from "../../lib/db";
import { plat } from "../../lib/fmt";

export const dynamic = "force-dynamic";

// Owner 7 Dec: what we did per week / month and what to improve, in plain words. Every number opens the leads behind it.
const t = (s) => { if (!s) return null; const v = String(s); const d = new Date(/T/.test(v) ? v : v.replace(" ", "T") + "Z"); return isNaN(d) ? null : d; };
const monday = (d) => { const x = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate())); x.setUTCDate(x.getUTCDate() - ((x.getUTCDay() + 6) % 7)); return x; };
const keyOf = (d, mode) => mode === "month" ? `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}` : monday(d).toISOString().slice(0, 10);
const label = (k, mode) => mode === "month" ? new Date(k + "-01T00:00:00Z").toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" })
  : "Week of " + new Date(k + "T00:00:00Z").toLocaleDateString("en-GB", { day: "2-digit", month: "short", timeZone: "UTC" });
const pct = (a, b) => (b ? Math.round((100 * a) / b) : 0);

function Kpi({ label, n, sub, href, tone }) {
  return <a className={`kpi ${tone || ""}`} href={href}><span className="kl">{label}</span><span className="kn">{n}</span>{sub && <span className="ks">{sub}</span>}</a>;
}

export default async function Audit({ searchParams }) {
  const mode = (await searchParams)?.p === "month" ? "month" : "week";
  const d = await db();
  const [posts, leads, outreach] = await Promise.all([
    d.collection("posts").find({}, { projection: { platform: 1, found: 1, bid_pick: 1 } }).toArray(),
    d.collection("leads").find({}, { projection: { platforms: 1, found: 1, stage: 1 } }).toArray(),
    d.collection("outreach").find({}, { projection: { lead_key: 1, events: 1 } }).toArray()]);
  const leadPlat = Object.fromEntries(leads.map((l) => [l._id, (l.platforms || [])[0] || "other"]));
  const P = {};
  const row = (k) => (P[k] = P[k] || { posts: 0, leads: 0, reached: new Set(), mails: 0, person: 0, company: 0, bounce: 0, replied: new Set(), li_inv: 0, li_acc: 0 });
  const byPlat = {};
  const pr = (p) => (byPlat[p] = byPlat[p] || { posts: 0, leads: 0, reached: new Set() });
  for (const p of posts) { const w = t(p.found); if (!w) continue; row(keyOf(w, mode)).posts++; pr(p.platform).posts++; }
  for (const l of leads) { const w = t(l.found); if (!w) continue; row(keyOf(w, mode)).leads++; pr((l.platforms || [])[0] || "other").leads++; }
  for (const o of outreach) {
    const lk = o.lead_key || o._id;
    for (const e of o.events || []) {
      const w = t(e.time); if (!w) continue; const r = row(keyOf(w, mode));
      if (e.kind === "email_sent") { r.mails++; r.reached.add(lk); e.to_type === "person" ? r.person++ : r.company++; pr(leadPlat[lk] || "other").reached.add(lk); }
      else if (e.kind === "bounce") r.bounce++;
      else if (e.kind === "reply_in") r.replied.add(lk);
      else if (e.kind === "li_invite") r.li_inv++;
      else if (e.kind === "li_accepted") r.li_acc++;
    }
  }
  const keys = Object.keys(P).sort().reverse().slice(0, mode === "month" ? 6 : 8);
  const sum = (f) => keys.reduce((a, k) => a + (P[k][f] instanceof Set ? P[k][f].size : P[k][f]), 0);
  const T = { posts: sum("posts"), leads: sum("leads"), reached: sum("reached"), mails: sum("mails"), person: sum("person"),
    company: sum("company"), bounce: sum("bounce"), replied: sum("replied"), li_inv: sum("li_inv"), li_acc: sum("li_acc") };
  const funnel = [["Posts we read", T.posts, "/posts"], ["Companies found", T.leads, "/leads?stage=all"],
    ["Companies emailed", T.reached, "/leads?stage=reached"], ["Real replies", T.replied, "/leads?stage=replied"]];
  const fmax = Math.max(1, ...funnel.map((f) => f[1]));
  const plats = Object.entries(byPlat).sort((a, b) => b[1].posts - a[1].posts);
  const span = mode === "month" ? "last 6 months" : "last 8 weeks";
  return (
    <>
      <div className="pagehead"><div><h1>Audit</h1>
        <p className="intro">How our outreach is going and what to improve. Click any number to see the companies behind it.</p></div></div>
      <nav className="tabs"><a className={mode === "week" ? "on" : ""} href="/audit">Weekly</a><a className={mode === "month" ? "on" : ""} href="/audit?p=month">Monthly</a></nav>

      <div className="kpis">
        <Kpi label="Companies emailed" n={T.reached} sub={span} href="/leads?stage=reached" />
        <Kpi label="Real replies" n={T.replied} sub={`${pct(T.replied, T.reached)}% of companies emailed`} href="/leads?stage=replied" tone={T.replied ? "good" : "attn"} />
        <Kpi label="Emails to a real person" n={`${pct(T.person, T.mails)}%`} sub={`${T.person} of ${T.mails} emails`} href="/leads?stage=reached&contact=person" tone={pct(T.person, T.mails) < 50 ? "attn" : ""} />
        <Kpi label="Emails that bounced" n={`${pct(T.bounce, T.mails)}%`} sub={`${T.bounce} of ${T.mails} emails`} href="/leads?stage=bounced" tone={pct(T.bounce, T.mails) > 5 ? "attn" : ""} />
      </div>

      <h2>From post to reply ({span})</h2>
      <div className="panel" style={{ padding: "10px 16px" }}>{funnel.map(([l, v, h]) => (
        <a key={l} className="hbar" href={h}><span className="hl">{l}</span><span className="ht"><span className="hf" style={{ width: `${Math.max(1, (v / fmax) * 100)}%` }} /></span><span className="hv">{v}</span></a>))}
      </div>

      <h2>{mode === "month" ? "Month by month" : "Week by week"}</h2>
      <div className="tbl"><table className="list"><thead><tr>
        <th>{mode === "month" ? "Month" : "Week"}</th><th>Posts read</th><th>Companies found</th><th>Companies emailed</th><th>Emails to a person</th><th>Emails to a shared inbox</th><th>Bounced</th><th>Real replies</th></tr></thead>
        <tbody>{keys.map((k) => { const r = P[k]; return (
          <tr key={k}><td><b>{label(k, mode)}</b></td><td>{r.posts}</td><td>{r.leads}</td>
            <td><a href="/leads?stage=reached">{r.reached.size}</a></td><td><a href="/leads?stage=reached&contact=person">{r.person}</a></td>
            <td><a href="/leads?stage=reached&contact=company">{r.company}</a></td><td><a href="/leads?stage=bounced">{r.bounce}</a></td>
            <td><a href="/leads?stage=replied"><b>{r.replied.size}</b></a></td></tr>); })}</tbody></table></div>

      <h2>Which sites give us the most</h2>
      <div className="tbl"><table className="list"><thead><tr><th>Site</th><th>Posts read</th><th>Companies found</th><th>Found per 100 posts</th><th>Companies emailed</th></tr></thead>
        <tbody>{plats.map(([p, v]) => (
          <tr key={p}><td><b>{plat(p) || "Other"}</b></td><td>{v.posts}</td><td><a href={`/leads?stage=all&platform=${p}`}>{v.leads}</a></td>
            <td>{pct(v.leads, v.posts)}</td><td><a href={`/leads?stage=reached&platform=${p}`}>{v.reached.size}</a></td></tr>))}</tbody></table></div>

      <h2>What to improve</h2>
      <div className="panel" style={{ padding: "8px 18px" }}><ul style={{ margin: "6px 0" }}>
        {T.mails > 0 && pct(T.person, T.mails) < 50 && <li><b>Most emails go to shared inboxes</b> (info@, support@). Only {pct(T.person, T.mails)}% reach a named person. Finding the right person first should bring more replies.</li>}
        {T.mails > 0 && pct(T.bounce, T.mails) > 5 && <li><b>Too many emails bounce</b> ({pct(T.bounce, T.mails)}%). We should check every address before we send it.</li>}
        {T.reached > 0 && T.replied === 0 && <li><b>No real reply yet</b> from {T.reached} companies. We should review the first email and the follow-ups.</li>}
        {T.li_inv > 0 && <li>LinkedIn: {T.li_acc} of {T.li_inv} invitations accepted.</li>}
        {plats[0] && <li>Most posts come from <b>{plat(plats[0][0])}</b>. Compare "Found per 100 posts" to see which site is worth the most time.</li>}
      </ul></div>
    </>
  );
}
