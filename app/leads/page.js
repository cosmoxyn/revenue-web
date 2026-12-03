import { db } from "../../lib/db";
import { plat, day, when } from "../../lib/fmt";
import RowLink from "../../lib/RowLink";
import { enc } from "../../lib/ui";
import { STAGES, ACTIVE, stageOf, StageBadge, MsgStatus, chText, lastMsg } from "../../lib/stage";

export const dynamic = "force-dynamic";

export default async function Leads({ searchParams }) {
  const sp = (await searchParams) || {};
  const pick = STAGES.some(([c]) => c === sp.stage) ? sp.stage : sp.stage === "all" ? "all" : "active";
  const d = await db();
  const all = await d.collection("leads").aggregate([
    { $set: { first_seen: { $ifNull: ["$detail.first_seen", "$first_seen"] } } },
    { $project: { detail: 0, contact: 0, facts: 0 } },
    { $sort: { stage_order: 1, first_seen: -1, found: -1 } },
  ]).toArray();
  const count = Object.fromEntries(STAGES.map(([c]) => [c, all.filter((l) => stageOf(l) === c).length]));
  const active = ACTIVE.reduce((a, c) => a + count[c], 0);
  const pf = sp.platform || "";
  const rows = all.filter((l) => (pick === "all" ? true : pick === "active" ? ACTIVE.includes(stageOf(l)) : stageOf(l) === pick))
    .filter((l) => !pf || (l.platforms || []).includes(pf));
  const title = pick === "all" ? "All rows" : pick === "active" ? "Real + Contacted + Replied" : STAGES.find(([c]) => c === pick)[1];
  return (
    <>
      <div className="pagehead"><div><h1>Leads</h1>
        <p className="intro">One stage per lead. A real lead passed the research and has a proven contact. Click a row to open the lead.</p></div></div>
      <nav className="seg" aria-label="Filter by stage">
        <a className={pick === "active" ? "on" : ""} href="?" title="Real lead + Contacted + Replied"><span className="dot accent" />Real leads <span className="c">{active}</span></a>
        {STAGES.map(([c, t, help]) => (
          <a key={c} className={pick === c ? "on" : ""} href={`?stage=${c}`} title={help}><span className={`dot ${c}`} />{t} <span className="c">{count[c]}</span></a>
        ))}
        <a className={pick === "all" ? "on" : ""} href="?stage=all" title="Every row the pipeline kept">All rows <span className="c">{all.length}</span></a>
      </nav>
      <h2 style={{ marginTop: 0 }}>{title}{pf && <> from {plat(pf)}</>} <span className="muted small">({rows.length})</span>
        {pf && <a className="btn sm" style={{ marginLeft: 10 }} href={pick === "active" ? "?" : `?stage=${pick}`}>Show all platforms</a>}</h2>
      {rows.length === 0 ? <p className="muted">No lead in this stage.</p> : (
        <div className="tbl"><table className="list"><thead><tr><th>Stage</th><th>Company</th><th>What they need</th><th>Reach-out</th><th>Found</th><th className="c-muted">Discord</th><th></th></tr></thead>
          <tbody>{rows.map((l) => {
            const m = lastMsg(l.outbound);
            const s = stageOf(l);
            return (
              <RowLink key={l._id} href={`/leads/${enc(l._id)}`}>
                <td className="tiny"><StageBadge s={s} /></td>
                <td className="title"><a className="t" href={`/leads/${enc(l._id)}`}>{l.name}</a>
                  <div className="muted small">{(l.platforms || []).map(plat).join(", ")}{l.location ? ` · ${l.location}` : ""}</div></td>
                <td className="wide small" title={l.need || ""}><div className="clamp2">{l.need || <span className="muted">–</span>}</div>
                  {["dropped", "hold", "bid_only"].includes(s) && l.stage_reason && <div className="muted tiny-text clamp1" title={l.stage_reason}>Why: {l.stage_reason}</div>}</td>
                <td className="wide small">{m ? <>
                  <div className="row"><span className="ch">{chText(m.channel)}</span><MsgStatus s={m.status} /></div>
                  <div className="ell" title={m.to}>{m.to}</div>
                  <div className="muted tiny-text">{when(m.time)}{(l.outbound || []).length > 1 ? ` · ${l.outbound.length} messages` : ""}</div></>
                  : <span className="muted">{s === "real" ? "Not contacted yet" : "–"}</span>}
                  {l.next_step && s !== "dropped" && <div className="muted tiny-text clamp1" title={l.next_step}>Next: {l.next_step}</div>}</td>
                <td className="tiny small nowrap" data-l="Found">{day(l.first_seen || l.found)}</td>
                <td className="tiny c-muted nowrap m-hide" data-l="Discord">{l.sent ? day(l.sent) : "–"}</td>
                <td className="open"><a className="btn sm" href={`/leads/${enc(l._id)}`}>Open lead →</a></td>
              </RowLink>);
          })}</tbody></table></div>)}
      <p className="scrollhint">The table scrolls inside its box. The header row stays on top.</p>
    </>
  );
}
