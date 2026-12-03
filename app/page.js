import { db } from "../lib/db";
import { lastSync, STALE_MIN } from "../lib/fresh";
import { when, plat } from "../lib/fmt";
import Ago from "../lib/Ago";
import { enc } from "../lib/ui";
import { STAGES, ACTIVE } from "../lib/stage";
import { fuGroup } from "../lib/followups";

export const dynamic = "force-dynamic";

// One stat card: a number that matters today, linked to the list behind it.
function Stat({ href, label, n, sub, dot, attn }) {
  return (
    <a className={`stat ${n === 0 ? "zero" : attn ? "attn" : ""}`} href={href}>
      <span className="lab">{dot && <span className={`dot ${dot}`} />}{label}</span>
      <span className="n">{n}</span>
      {sub && <span className="sub">{sub}</span>}
      <span className="go">Open →</span>
    </a>
  );
}

export default async function Home() {
  const d = await db();
  const [status, byStage, out, bids, posts, byPlat, top] = await Promise.all([
    lastSync(),
    d.collection("leads").aggregate([{ $group: { _id: { $ifNull: ["$stage", "not_researched"] }, n: { $sum: 1 } } }]).toArray(),
    d.collection("outreach").find({}, { projection: { outbound: 1, events: 1, company: 1, label: 1, email_status: 1, "followups.status": 1 } }).toArray(),
    d.collection("bids").countDocuments({}),
    d.collection("posts").countDocuments({}),
    d.collection("posts").aggregate([{ $group: { _id: "$platform", n: { $sum: 1 } } }, { $sort: { n: -1 } }]).toArray(),
    d.collection("posts").find({ v2_score: { $ne: null } }, { projection: { detail: 0 } }).sort({ v2_score: -1 }).limit(5).toArray(),
  ]);
  // Real leads per platform = the same count as the Leads page (Real lead + Contacted + Replied), not "posts marked lead".
  const leadPlat = await d.collection("leads").aggregate([{ $match: { stage: { $in: ACTIVE } } }, { $unwind: "$platforms" },
    { $group: { _id: "$platforms", n: { $sum: 1 } } }]).toArray();
  const leadsOf = (p) => leadPlat.find((x) => x._id === p)?.n || 0;
  const autoNames = [...new Set(out.filter((o) => (o.events || []).some((e) => e.kind === "auto_reply")).map((o) => o.company))];
  const count = Object.fromEntries(STAGES.map(([c]) => [c, byStage.find((x) => x._id === c)?.n || 0]));
  const rows = byStage.reduce((a, x) => a + x.n, 0);
  const active = ACTIVE.reduce((a, c) => a + count[c], 0);
  const maxStage = Math.max(1, ...STAGES.map(([c]) => count[c]));
  const msgs = out.flatMap((o) => (o.outbound || []).map((r) => ({ ...r, company: o.company, key: o._id })));
  const sched = msgs.filter((r) => r.status === "scheduled").sort((a, b) => Date.parse(a.time) - Date.parse(b.time));
  const ev = (k) => out.reduce((a, o) => a + (o.events || []).filter((e) => e.kind === k).length, 0);
  const due = out.filter((o) => o.label?.code === "followup_due").length;
  const fuWait = out.reduce((a, o) => a + (o.followups || []).filter((f) => fuGroup(f.status) === "wait").length, 0);
  const emailsSent = msgs.filter((r) => r.channel === "email" && r.kind !== "scheduled").length;
  // Replies and bounces from contacts that are not rows in "leads" (for example a contact added by hand):
  // the cards count them, the stage bars cannot. Say so under the bars instead of showing two different numbers.
  const outside = [["reply_in", "replied", "reply", "replies"], ["bounce", "bounced", "bounce", "bounces"]]
    .map(([k, c, one, many]) => [out.filter((o) => (o.events || []).some((e) => e.kind === k)).length - count[c], one, many]).filter(([n]) => n > 0)
    .map(([n, one, many]) => `${n} ${n === 1 ? "company with a " + one : "companies with " + many}`);
  const paused = Object.entries(status.paused || {});
  const lp = status.loop || {};
  const loopText = lp.running ? `running · cycle ${lp.cycle ?? "?"} · last sign of life ${lp.heartbeat_min} min ago`
    : lp.flag_running ? `stopped · no sign of life since ${when(lp.heartbeat) || "unknown"}`
    : `stopped${lp.stopped ? " " + when(lp.stopped) : ""}${lp.stop_reason ? " · " + lp.stop_reason : ""}`;
  return (
    <>
      <div className="pagehead">
        <div>
          <h1>Today</h1>
          <div className="status-line">
            <Ago iso={status.at} warn={STALE_MIN} />
            <span className="row" style={{ gap: 6 }}><span className={`dot ${lp.running ? "real" : "dropped"}`} />Night loop {loopText}
              {lp.running && lp.next_cycle ? <> · next cycle {when(lp.next_cycle)}</> : null}</span>
          </div>
        </div>
      </div>

      <div className="stats">
        <Stat href="/leads?stage=real" label="New real leads" n={count.real} dot="real" sub="not contacted yet" attn />
        <Stat href="/outreach?show=fu" label="Needs owner yes" n={fuWait} dot="hold" sub="follow-up drafts" attn />
        <Stat href="/outreach?show=scheduled" label="Scheduled sends" n={sched.length} dot="scheduled" sub={sched[0] ? `next ${when(sched[0].time)}` : "nothing waiting"} />
        <Stat href="/outreach?show=replied" label="Replies" n={ev("reply_in")} dot="replied" sub={`${emailsSent} emails sent`} attn />
        <Stat href="/outreach?show=auto" label="Auto-replies" n={ev("auto_reply")} dot="dropped" sub={autoNames.join(", ") || "none"} />
        <Stat href="/outreach?show=bounced" label="Bounces" n={ev("bounce")} dot="bounced" sub="mail did not arrive" />
        <Stat href="/outreach?show=followup" label="Follow-ups due" n={due} dot="followup" sub="leads to follow up" attn />
      </div>

      {paused.length > 0 && (
        <div className="note warn"><b>Paused sources (a person must check):</b>
          <ul style={{ margin: "6px 0 0", paddingLeft: 18 }}>{paused.map(([k, v]) => <li key={k}><b>{plat(k)}</b> since {when(v.since) || v.since}: {v.why}{v.retry_after && <> · automatic test after {when(v.retry_after) || v.retry_after}</>}</li>)}</ul></div>)}

      {sched.length > 0 && <>
        <h2>Scheduled sends <a className="more" href="/outreach?show=scheduled">Open Outreach →</a></h2>
        <div className="panel"><ul className="mini">{sched.map((r, i) => (
          <li key={i}><span className="l"><a href={`/outreach/${enc(r.key)}`}>{r.company}</a><div className="muted small clamp1">{r.subject}</div></span>
            <span className="r">{when(r.time)}{r.time_local && <div className="tiny-text">Their time: {r.time_local}</div>}</span></li>))}</ul></div>
      </>}

      <div className="split" style={{ marginTop: 8 }}>
        <section>
          <h2>Leads by stage <a className="more" href="/leads">{active} real leads · open Leads →</a></h2>
          <div className="panel"><ul className="bars">{STAGES.map(([c, t, help]) => (
            <li key={c}><a href={`/leads?stage=${c}`} title={help}>
              <span className="lbl"><span className={`dot ${c}`} />{t}</span>
              <span className="track"><span className={`fill`} style={{ width: `${(count[c] / maxStage) * 100}%`, background: `var(--${DOT[c]})` }} /></span>
              <span className="v">{count[c]}</span></a></li>))}</ul>
            <p className="muted tiny-text" style={{ margin: "6px 16px 8px" }}>{rows} rows in total. Only Real lead, Contacted and Replied count as leads.
              {outside.length > 0 && <> Not in this list: {outside.join(" · ")} (contacts from outside the lead finder, counted in the cards above).</>}</p></div>
        </section>
        <section>
          <h2>Sources</h2>
          <div className="panel"><ul className="mini">
            {byPlat.map((p) => { const n = leadsOf(p._id); return <li key={p._id ?? "none"} className="src-l"><span className="l">{plat(p._id) || "Other"}</span>
              <span className="r">{n ? <a href={`/leads?platform=${enc(p._id)}`}><b>{n} lead{n === 1 ? "" : "s"}</b></a> : <b className="muted">0 leads</b>}
                <a className="dim" href={`/posts?platform=${enc(p._id)}`} style={{ marginLeft: 10 }}>{p.n} posts</a></span></li>; })}
            <li><a href="/bids">Bid picks</a><span className="r num">{bids}</span></li>
            <li><a href="/posts">All posts kept</a><span className="r num">{posts}</span></li>
          </ul></div>
          {paused.length === 0 && <p className="muted tiny-text" style={{ margin: "8px 2px 0" }}>No paused sources.</p>}
        </section>
      </div>

      <h2>Top 5 by the new score <span className="pill">test mode</span></h2>
      {top.length === 0 ? <p className="muted">No scored post yet.</p> : (
        <div className="panel"><ul className="mini">{top.map((p) => (
          <li key={p._id}><span className="l"><a href={`/posts/${enc(p._id)}`}>{p.title}</a>
            <div className="muted small clamp1" title={p.v2_parts}>{[plat(p.platform), p.budget].filter(Boolean).join(" · ")}{p.summary ? ` · ${p.summary}` : ""}</div></span>
            <span className="r"><b className="num" style={{ fontSize: 16, color: "var(--text)" }}>{p.v2_score}</b></span></li>))}</ul></div>)}
    </>
  );
}

// Bar colour per stage (same colours as the stage pills).
const DOT = { real: "okdot", contacted: "bluedot", replied: "vdot", bounced: "baddot", bid_only: "tealdot", hold: "middot", dropped: "lowdot", not_researched: "lowdot" };
