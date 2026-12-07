import { notFound } from "next/navigation";
import { db } from "../../../lib/db";
import { plat, day, when, Tier, txt } from "../../../lib/fmt";
import { Facts, Points, Val, Back, enc, dec } from "../../../lib/ui";
import { buildSummary, Summary } from "../../../lib/summary";

export const dynamic = "force-dynamic";

// Owner 7 Dec: the post first and complete, the link to the original, our decision in one line, the rest folded.
export default async function Post({ params }) {
  const id = dec((await params).id);
  const d = await db();
  const p = await d.collection("posts").findOne({ _id: id });
  if (!p) notFound();
  const x = p.detail || {};
  const c = x.client || {};
  const lead = p.company_key ? await d.collection("leads").findOne({ _id: p.company_key }) : null;
  const out = lead ? await d.collection("outreach").findOne({ $or: [{ _id: lead._id }, { lead_key: lead._id }] }, { projection: { events: 1 } }) : null;
  const url = x.url || p.url;
  const known = (v) => v && !/^(unknown|none|n\/a|null)$/i.test(String(v).trim());
  const client = [c.name, c.country?.split(",")[0], c.spend && `spent ${c.spend}`, c.hire_rate && `${c.hire_rate}% hire rate`,
    c.payment_verified && `payment verified: ${c.payment_verified}`].filter(Boolean).join(" · ");
  const inPost = Object.entries(x.leads || {}).concat(Object.entries(x.post_contact || {}).filter(([, v]) => v && typeof v !== "object"));
  const decision = p.is_lead && p.company_key ? { cls: "info", t: "Lead", why: lead?.stage_text || p.stage_text }
    : p.bid_pick ? { cls: "info", t: "Bid", why: "Good project without a contact: the team bids on the platform." }
    : x.reject_reason ? { cls: "warn", t: "Dropped", why: x.reject_reason }
    : { cls: "", t: p.stage_text || "Not a lead", why: "" };
  return (
    <div className="detail">
      <Back to="/posts" label="Posts" />
      <div className="eyebrow">
        <span className={`pl ${p.platform}`}>{plat(p.platform).toUpperCase()}</span>
        {p.posted && <span>· Posted {day(p.posted)}</span>}
        {p.found && <span>· Found {when(p.found)}</span>}
      </div>
      <h1>{p.title}</h1>
      <ul className="facts-row">
        <li><span className="k">Budget</span><span className="v">{p.budget || <span className="muted">Not given</span>}</span></li>
        <li><span className="k">Client</span><span className="v">{client || <span className="muted">Not shown</span>}</span></li>
        {x.competition && <li><span className="k">Applied</span><span className="v">{String(x.competition).replace(/\s*quotes?$/, "")}</span></li>}
      </ul>

      <div className="actions">
        {url ? <a className="btn primary" href={url} target="_blank" rel="noreferrer">Open the original post on {plat(p.platform)} ↗</a>
          : <span className="btn" aria-disabled="true" style={{ opacity: 0.6 }}>No link to the original post</span>}
        {p.is_lead && p.company_key && <a className="btn" href={`/leads/${enc(p.company_key)}`}>Open the lead →</a>}
      </div>

      <p className={`note ${decision.cls}`} style={{ marginTop: 16 }}><b>{decision.t}.</b> {decision.why}
        {lead && <> <Tier t={lead.tier_override || lead.tier} /></>}</p>

      {lead && <><h2>Summary</h2><Summary s={buildSummary({ lead, outreach: out, platform: plat(p.platform) })} /></>}

      <h2>The post</h2>
      <section className="card">
        {x.description ? <div className="desc">{x.description}</div>
          : <><p className="muted" style={{ marginTop: 0 }}>The full text of this post is no longer stored (Upwork posts are kept 30 days). Our summary:</p>
            <div className="desc">{p.summary || "—"}</div></>}
      </section>
      {x.description && p.summary && <p className="muted small">Our one-line summary: {p.summary}</p>}

      {inPost.length > 0 && <>
        <h2>Contact details in the post</h2>
        <section className="card">{inPost.map(([k, v]) => <div key={k}><b>{k}</b>: <Val field={k} value={txt(v)} /></div>)}</section>
      </>}

      <details className="sec">
        <summary>Details: kind of work, scores, who posted it, facts</summary>
        <table className="kv"><tbody>
          {[x.service, x.industry, x.problem_types].some(known) && <tr><td>Kind of work</td><td>{[x.service, x.industry, x.problem_types].filter(known).map((v) => txt(v).replace(/_/g, " ")).join(" · ")}</td></tr>}
          {x.skills && <tr><td>Skills</td><td className="small">{txt(x.skills)}</td></tr>}
          <tr><td>Fit with our work</td><td>{x.rel || p.fit || "0"}/10 <span className="muted small">(needs 6+)</span><Points lines={x.rel_points} empty="" /></td></tr>
          <tr><td>Matching case studies</td><td className="small">{txt(x.case_studies) || "none"}{x.why && <div><b>Why:</b> {x.why}</div>}</td></tr>
          {x.flags?.length > 0 && <tr><td>Red flags</td><td className="small warn">{x.flags.map(txt).join("; ")}</td></tr>}
          {x.identify_notes && <tr><td>Who posted it</td><td className="small"><div className="desc">{x.identify_notes}</div><span className="muted">Checked {when(x.identified_at)}</span></td></tr>}
        </tbody></table>
        {x.evidence?.length > 0 && <><h3 className="small-h" style={{ marginTop: 12 }}>Facts and proof ({x.evidence.length})</h3><Facts ev={x.evidence} /></>}
      </details>
    </div>
  );
}
