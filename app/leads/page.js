import { db } from "../../lib/db";
import { plat, day } from "../../lib/fmt";
import RowLink from "../../lib/RowLink";
import { enc } from "../../lib/ui";
import { STAGES, ACTIVE, REACHED, stageOf, StageBadge, CONTACT_TYPES, contactType, contactOf } from "../../lib/stage";
import { progressOf, Progress } from "../../lib/progress";
import { FU_STATES, fuState } from "../../lib/followups";

export const dynamic = "force-dynamic";

// Owner 7 Dec: ONE list for every lead, with filters (stage, contact type, platform, day found), the next step on
// every row, and the reason for every dropped / held / bid-only lead. Filters are links, so Audit numbers open here.
const GROUPS = [["active", "Active", "Ready to contact + Contacted + Replied", ACTIVE], ["reached", "Contacted", "Contacted + Replied + Email bounced", REACHED]];

export default async function Leads({ searchParams }) {
  const sp = (await searchParams) || {};
  const d = await db();
  const all = (await d.collection("leads").aggregate([
    { $set: { first_seen: { $ifNull: ["$detail.first_seen", "$first_seen"] } } },
    { $project: { detail: 0, contact: 0, facts: 0 } },
    { $sort: { stage_order: 1, first_seen: -1, found: -1 } },
  ]).toArray());
  const outs = await d.collection("outreach").find({}, { projection: { lead_key: 1, followups: 1, events: 1 } }).toArray();
  const outOf = Object.fromEntries(outs.map((o) => [o.lead_key || o._id, o]));
  const allRows = all.map((l) => ({ ...l, s: stageOf(l), ct: contactType(l), fday: String(l.first_seen || l.found || "").slice(0, 10),
    fu: fuState(outOf[l._id]?.followups), o: outOf[l._id] }));
  const stage = sp.stage || "real";
  const allL = allRows;
  const stageOk = (l) => stage === "all" ? true : GROUPS.find((g) => g[0] === stage) ? GROUPS.find((g) => g[0] === stage)[3].includes(l.s) : l.s === stage;
  const f = { contact: sp.contact || "", platform: sp.platform || "", found: sp.found || "", fu: sp.fu || "" };
  const pass = (l, skip) => (skip === "stage" || stageOk(l)) && (skip === "contact" || !f.contact || l.ct === f.contact)
    && (skip === "platform" || !f.platform || (l.platforms || []).includes(f.platform)) && (skip === "found" || !f.found || l.fday === f.found)
    && (skip === "fu" || !f.fu || l.fu === f.fu);
  const rows = allL.filter((l) => pass(l));
  const q = (o) => { const p = { stage, ...f, ...o }; const s = Object.entries(p).filter(([k, v]) => v && !(k === "stage" && v === "real")).map(([k, v]) => `${k}=${enc(v)}`).join("&"); return s ? `?${s}` : "?"; };
  const n = (skip, test) => allL.filter((l) => pass(l, skip) && test(l)).length;
  const plats = [...new Set(allL.flatMap((l) => l.platforms || []))].sort();
  // owner 7 Dec: list only days that have leads in THIS tab + filters (a "0" day was confusing); keep the picked day
  const days = [...new Set(allL.filter((l) => pass(l, "found")).map((l) => l.fday).filter(Boolean).concat(f.found ? [f.found] : []))].sort().reverse().slice(0, 21);
  const stageName = GROUPS.find((g) => g[0] === stage)?.[1] || STAGES.find(([c]) => c === stage)?.[1] || "All leads";
  return (
    <>
      <div className="pagehead"><div><h1>Leads</h1>
        <p className="intro">Every company we found. Pick a tab, filter if you want, then click a row to open it.</p></div></div>

      <nav className="tabs">
        {[["real", "Ready to contact"], ["reached", "Contacted"], ["replied", "Replied"], ["hold", "Needs a check"], ["bid_only", "Bid on the platform"], ["dropped", "Not a fit"], ["all", "All"]].map(([c, t]) => (
          <a key={c} className={stage === c ? "on" : ""} href={q({ stage: c })}>{t} <span className="c">{n("stage", (l) => c === "all" ? true : c === "reached" ? REACHED.includes(l.s) : l.s === c)}</span></a>))}
      </nav>
      <form className="toolbar" method="get">
        <input type="hidden" name="stage" value={stage} />
        <label>Contact <select name="contact" defaultValue={f.contact}><option value="">Any</option>
          {CONTACT_TYPES.map(([c, t]) => <option key={c} value={c}>{t} ({n("contact", (l) => l.ct === c)})</option>)}</select></label>
        <label>Found on <select name="platform" defaultValue={f.platform}><option value="">Any site</option>
          {plats.map((p) => <option key={p} value={p}>{plat(p)} ({n("platform", (l) => (l.platforms || []).includes(p))})</option>)}</select></label>
        <label>Day found <select name="found" defaultValue={f.found}><option value="">Any day</option>
          {days.map((x) => <option key={x} value={x}>{day(x)} ({n("found", (l) => l.fday === x)})</option>)}</select></label>
        <label>Follow-up <select name="fu" defaultValue={f.fu}><option value="">Any</option>
          {FU_STATES.map(([c, t]) => <option key={c} value={c}>{t} ({n("fu", (l) => l.fu === c)})</option>)}</select></label>
        <button className="btn primary" type="submit">Show</button>
        {(f.contact || f.platform || f.found || f.fu) && <a className="btn" href={q({ contact: "", platform: "", found: "", fu: "" })}>Clear</a>}
      </form>

      <h2 style={{ marginTop: 8 }}>{stageName} <span className="muted small">({rows.length})</span>
</h2>
      {rows.length === 0 ? <p className="muted">No lead matches these filters.</p> : (
        <div className="tbl"><table className="list"><thead><tr><th>Status</th><th>Company</th><th>What they need</th><th>Who we contact</th><th>Next step (or why not)</th><th>Found</th><th></th></tr></thead>
          <tbody>{rows.map((l) => (
            <RowLink key={l._id} href={`/leads/${enc(l._id)}`}>
              <td className="tiny"><StageBadge s={l.s} /><div style={{ marginTop: 4 }}><Progress mini p={progressOf({ lead: l, outreach: l.o })} /></div></td>
              <td className="title"><a className="t" href={`/leads/${enc(l._id)}`}>{l.name}</a>
                <div className="muted small">{(l.platforms || []).map(plat).join(", ")}{l.location ? ` · ${l.location}` : ""}</div></td>
              <td className="wide small" title={l.need || ""}><div className="clamp2">{l.need || <span className="muted">–</span>}</div></td>
              <td className="small"><div>{CONTACT_TYPES.find(([c]) => c === l.ct)?.[1]}</div><div className="muted ell" title={contactOf(l)}>{contactOf(l)}</div></td>
              <td className="wide small">{["dropped", "hold", "bid_only"].includes(l.s)
                ? <div className="clamp2" title={l.stage_reason || ""}><b>Why:</b> {l.stage_reason || "no reason saved"}</div>
                : <div className="clamp2" title={l.next_step || ""}><b>{l.next_step || (l.s === "real" ? "Write and approve the first email." : "–")}</b></div>}</td>
              <td className="tiny small nowrap">{day(l.first_seen || l.found)}</td>
              <td className="open"><a className="btn sm" href={`/leads/${enc(l._id)}`}>Open →</a></td>
            </RowLink>))}</tbody></table></div>)}
    </>
  );
}
