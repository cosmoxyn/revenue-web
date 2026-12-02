import { db } from "../lib/db";
import { lastSync } from "../lib/fresh";
import { when, PlatTag } from "../lib/fmt";
import RowLink from "../lib/RowLink";
import { enc } from "../lib/ui";
import { STAGES, ACTIVE } from "../lib/stage";

export const dynamic = "force-dynamic";

export default async function Overview() {
  const d = await db();
  const [status, byStage, out, bids, posts, byPlat, top] = await Promise.all([
    lastSync(),
    d.collection("leads").aggregate([{ $group: { _id: { $ifNull: ["$stage", "not_researched"] }, n: { $sum: 1 } } }]).toArray(),
    d.collection("outreach").find({}, { projection: { outbound: 1, events: 1, company: 1, label: 1 } }).toArray(),
    d.collection("bids").countDocuments({}),
    d.collection("posts").countDocuments({}),
    d.collection("posts").aggregate([{ $group: { _id: "$platform", n: { $sum: 1 }, leads: { $sum: { $cond: ["$is_lead", 1, 0] } } } }, { $sort: { n: -1 } }]).toArray(),
    d.collection("posts").find({ v2_score: { $ne: null } }, { projection: { detail: 0 } }).sort({ v2_score: -1 }).limit(5).toArray(),
  ]);
  const count = Object.fromEntries(STAGES.map(([c]) => [c, byStage.find((x) => x._id === c)?.n || 0]));
  const rows = byStage.reduce((a, x) => a + x.n, 0);
  const active = ACTIVE.reduce((a, c) => a + count[c], 0);
  const msgs = out.flatMap((o) => (o.outbound || []).map((r) => ({ ...r, company: o.company, key: o._id })));
  const sched = msgs.filter((r) => r.status === "scheduled").sort((a, b) => Date.parse(a.time) - Date.parse(b.time));
  const ev = (k) => out.reduce((a, o) => a + (o.events || []).filter((e) => e.kind === k).length, 0);
  const due = out.filter((o) => o.label?.code === "followup_due").length;
  const paused = Object.entries(status.paused || {});
  const lp = status.loop || {};
  const loopText = lp.running ? `running (cycle ${lp.cycle ?? "?"}, last sign of life ${lp.heartbeat_min} min ago)`
    : lp.flag_running ? `stopped (no sign of life since ${when(lp.heartbeat) || "unknown"})`
    : `stopped${lp.stopped ? " " + when(lp.stopped) : ""}${lp.stop_reason ? " — " + lp.stop_reason : ""}`;
  return (
    <>
      <h1>Overview</h1>
      <p className="intro">Night loop: <b className={lp.running ? "ok" : ""}>{loopText}</b>{lp.running && lp.next_cycle ? <> · next cycle {when(lp.next_cycle)}</> : null}.
        Leads copied {when(status.full_at) || "unknown"} · outreach copied {when(status.outreach_at) || "unknown"}.</p>

      <h2>Leads by stage <a className="small" href="/leads">open Leads →</a></h2>
      <div className="tiles">
        <a className="tile hero" href="/leads"><div className="lab">Real leads</div><div className="n">{active}</div>
          <div className="sub">{count.real} not contacted · {count.contacted} contacted · {count.replied} replied</div></a>
        {STAGES.map(([c, t, help]) => (
          <a key={c} className="tile" href={`/leads?stage=${c}`} title={help}><div className="lab"><span className={`dot ${c}`} />{t}</div><div className="n">{count[c]}</div></a>))}
      </div>
      <p className="muted small">{rows} rows in total. Only real leads count as leads.</p>

      <h2>Reach-out <a className="small" href="/outreach">open Outreach →</a></h2>
      <div className="tiles">
        <a className="tile" href="/outreach?show=email"><div className="lab">Emails sent</div><div className="n">{msgs.filter((r) => r.channel === "email" && r.kind !== "scheduled").length}</div></a>
        <a className="tile" href="/outreach?show=scheduled"><div className="lab"><span className="dot hold" />Scheduled</div><div className="n">{sched.length}</div></a>
        <a className="tile" href="/outreach?show=replied"><div className="lab"><span className="dot replied" />Replies received</div><div className="n">{ev("reply_in")}</div></a>
        <a className="tile" href="/outreach?show=bounced"><div className="lab"><span className="dot bounced" />Bounced</div><div className="n">{ev("bounce")}</div></a>
        <a className="tile" href="/outreach?show=linkedin"><div className="lab">LinkedIn invites</div><div className="n">{msgs.filter((r) => r.kind === "li_invite").length}</div></a>
        <a className="tile" href="/outreach?show=followup"><div className="lab">Follow-up due</div><div className="n">{due}</div></a>
      </div>
      {sched.length > 0 && <div className="tbl short"><table className="list fit"><thead><tr><th>Scheduled email</th><th>To</th><th>Send time</th></tr></thead>
        <tbody>{sched.map((r, i) => <RowLink key={i} href={`/outreach/${enc(r.key)}`}>
          <td className="title"><a className="t" href={`/outreach/${enc(r.key)}`}>{r.company}</a><div className="muted small">{r.subject}</div></td>
          <td className="small">{r.to}</td>
          <td className="small nowrap">{when(r.time)}{r.time_local && <div className="muted tiny-text">Their time: {r.time_local}</div>}</td></RowLink>)}</tbody></table></div>}

      <h2>Sources</h2>
      {paused.length === 0 ? <p className="small ok">No paused sources.</p> : (
        <div className="note warn"><b>Paused sources (a person must check):</b>
          <ul style={{ margin: "6px 0 0", paddingLeft: 18 }}>{paused.map(([k, v]) => <li key={k}><b>{k}</b> since {when(v.since) || v.since}: {v.why}{v.retry_after && <> · automatic test after {when(v.retry_after) || v.retry_after}</>}</li>)}</ul></div>)}
      <div className="grid2" style={{ marginTop: 10 }}>
        <div className="tbl short"><table className="fit"><thead><tr><th>Platform</th><th className="num">Posts kept</th><th className="num">Became leads</th></tr></thead>
          <tbody>{byPlat.map((p) => <tr key={p._id}><td><PlatTag p={p._id} /></td><td className="num">{p.n}</td><td className="num">{p.leads}</td></tr>)}</tbody></table></div>
        <div className="tiles" style={{ margin: 0, alignContent: "start" }}>
          <a className="tile" href="/bids"><div className="lab">Bid picks</div><div className="n">{bids}</div></a>
          <a className="tile" href="/posts"><div className="lab">Posts kept</div><div className="n">{posts}</div></a>
        </div>
      </div>

      <h2>Top 5 by the new score <span className="pill">test mode</span></h2>
      <div className="tbl short"><table className="list"><thead><tr><th>Score</th><th>Post</th><th>Budget</th><th>Platform</th><th>Score parts</th></tr></thead>
        <tbody>{top.map((p) => <RowLink key={p._id} href={`/posts/${enc(p._id)}`}><td className="tiny"><b>{p.v2_score}</b></td>
          <td className="title"><a className="t" href={`/posts/${enc(p._id)}`}>{p.title}</a><div className="muted small clamp2">{p.summary}</div></td>
          <td className="small tiny">{p.budget || "—"}</td><td className="tiny"><PlatTag p={p.platform} /></td><td className="small muted wide"><div className="clamp2" title={p.v2_parts}>{p.v2_parts}</div></td></RowLink>)}</tbody></table></div>
    </>
  );
}
