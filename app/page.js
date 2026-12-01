import { db, meta } from "../lib/db";
import { plat, when } from "../lib/fmt";

export const dynamic = "force-dynamic";

export default async function Overview() {
  const d = await db();
  const [status, leads, sent, held, bids, posts, byPlat, top] = await Promise.all([
    meta("status"),
    d.collection("leads").countDocuments({}),
    d.collection("leads").countDocuments({ sent: { $nin: [null, "", false] } }),
    d.collection("leads").countDocuments({ needs_human: { $nin: [null, ""] } }),
    d.collection("bids").countDocuments({}),
    d.collection("posts").countDocuments({}),
    d.collection("posts").aggregate([{ $group: { _id: "$platform", n: { $sum: 1 }, leads: { $sum: { $cond: ["$is_lead", 1, 0] } } } }, { $sort: { n: -1 } }]).toArray(),
    d.collection("posts").find({ v2_score: { $ne: null } }).sort({ v2_score: -1 }).limit(5).toArray(),
  ]);
  const paused = Object.entries(status.paused_sources || {});
  return (
    <>
      <h1>Overview</h1>
      <p className="muted small">Last update from the lead agent: {when(status.synced_at)} · loop {status.loop_running ? "running" : "stopped"}</p>
      <div className="tiles">
        <div className="tile"><div className="muted small">Leads</div><div className="n">{leads}</div></div>
        <div className="tile"><div className="muted small">Sent to Discord</div><div className="n">{sent}</div></div>
        <div className="tile"><div className="muted small">Held for a check</div><div className="n">{held}</div></div>
        <div className="tile"><div className="muted small">Bid picks</div><div className="n">{bids}</div></div>
        <div className="tile"><div className="muted small">Posts kept</div><div className="n">{posts}</div></div>
      </div>
      {paused.length > 0 && (
        <>
          <h2 className="warn">Paused sources (a person must check)</h2>
          <ul>{paused.map(([k, v]) => <li key={k}><b>{k}</b> since {v.since}: {v.why}</li>)}</ul>
        </>
      )}
      <h2>Per platform</h2>
      <div className="wrap"><table style={{ minWidth: 360 }}><thead><tr><th>Platform</th><th>Posts kept</th><th>Became leads</th></tr></thead>
        <tbody>{byPlat.map((p) => <tr key={p._id}><td>{plat(p._id)}</td><td>{p.n}</td><td>{p.leads}</td></tr>)}</tbody></table></div>
      <h2>Top 5 by the new score <span className="pill">test mode</span></h2>
      <div className="wrap"><table><thead><tr><th>Score</th><th>Post</th><th>Budget</th><th>Platform</th><th>Score parts</th></tr></thead>
        <tbody>{top.map((p) => <tr key={p._id}><td><b>{p.v2_score}</b></td><td>{p.title}<div className="muted small">{p.summary}</div></td>
          <td>{p.budget}</td><td>{plat(p.platform)}</td><td className="small muted">{p.v2_parts}</td></tr>)}</tbody></table></div>
    </>
  );
}
