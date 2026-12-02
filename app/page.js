import { db } from "../lib/db";
import { lastSync } from "../lib/fresh";
import { when, PlatTag } from "../lib/fmt";
import RowLink from "../lib/RowLink";
import { enc } from "../lib/ui";

export const dynamic = "force-dynamic";

export default async function Overview() {
  const d = await db();
  const [status, leads, sent, held, bids, posts, byPlat, top] = await Promise.all([
    lastSync(),
    d.collection("leads").countDocuments({}),
    d.collection("leads").countDocuments({ sent: { $nin: [null, "", false] } }),
    d.collection("leads").countDocuments({ needs_human: { $nin: [null, ""] } }),
    d.collection("bids").countDocuments({}),
    d.collection("posts").countDocuments({}),
    d.collection("posts").aggregate([{ $group: { _id: "$platform", n: { $sum: 1 }, leads: { $sum: { $cond: ["$is_lead", 1, 0] } } } }, { $sort: { n: -1 } }]).toArray(),
    d.collection("posts").find({ v2_score: { $ne: null } }, { projection: { detail: 0 } }).sort({ v2_score: -1 }).limit(5).toArray(),
  ]);
  const paused = Object.entries(status.paused || {});
  const lp = status.loop || {};
  const loopText = lp.running ? `running (cycle ${lp.cycle ?? "?"}, last sign of life ${lp.heartbeat_min} min ago)`
    : lp.flag_running ? `stopped (no sign of life since ${when(lp.heartbeat) || "unknown"})`
    : `stopped${lp.stopped ? " " + when(lp.stopped) : ""}${lp.stop_reason ? " — " + lp.stop_reason : ""}`;
  return (
    <>
      <h1>Overview</h1>
      <p className="muted small">Leads, bids and posts copied: {when(status.full_at) || "unknown"} · outreach copied: {when(status.outreach_at) || "unknown"} ·
        night loop: <b className={lp.running ? "ok" : ""}>{loopText}</b>{lp.running && lp.next_cycle ? <> · next cycle {when(lp.next_cycle)}</> : null}</p>
      <div className="tiles">
        <div className="tile"><div className="muted small">Leads</div><div className="n">{leads}</div></div>
        <div className="tile"><div className="muted small">Sent to Discord</div><div className="n">{sent}</div></div>
        <div className="tile"><div className="muted small">Held for a check</div><div className="n">{held}</div></div>
        <div className="tile"><div className="muted small">Bid picks</div><div className="n">{bids}</div></div>
        <div className="tile"><div className="muted small">Posts kept</div><div className="n">{posts}</div></div>
      </div>
      {paused.length === 0 && <p className="small ok">No paused sources.</p>}
      {paused.length > 0 && (
        <>
          <h2 className="warn">Paused sources (a person must check)</h2>
          <ul>{paused.map(([k, v]) => <li key={k}><b>{k}</b> since {when(v.since) || v.since}: {v.why}{v.retry_after && <> · automatic test after {when(v.retry_after) || v.retry_after}</>}</li>)}</ul>
        </>
      )}
      <h2>Per platform</h2>
      <div className="wrap"><table style={{ minWidth: 360 }}><thead><tr><th>Platform</th><th>Posts kept</th><th>Became leads</th></tr></thead>
        <tbody>{byPlat.map((p) => <tr key={p._id}><td><PlatTag p={p._id} /></td><td className="num">{p.n}</td><td className="num">{p.leads}</td></tr>)}</tbody></table></div>
      <h2>Top 5 by the new score <span className="pill">test mode</span></h2>
      <div className="wrap"><table><thead><tr><th>Score</th><th>Post</th><th>Budget</th><th>Platform</th><th>Score parts</th></tr></thead>
        <tbody>{top.map((p) => <RowLink key={p._id} href={`/posts/${enc(p._id)}`}><td><b>{p.v2_score}</b></td><td className="title"><a className="t" href={`/posts/${enc(p._id)}`}>{p.title}</a><div className="muted small">{p.summary}</div></td>
          <td className="small">{p.budget || "—"}</td><td><PlatTag p={p.platform} /></td><td className="small muted">{p.v2_parts}</td></RowLink>)}</tbody></table></div>
    </>
  );
}
