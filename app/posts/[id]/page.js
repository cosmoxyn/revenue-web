import { notFound } from "next/navigation";
import { db } from "../../../lib/db";
import { plat, day, when, Tier, txt } from "../../../lib/fmt";
import { Facts, Points, Val, Back, enc, dec } from "../../../lib/ui";

export const dynamic = "force-dynamic";

export default async function Post({ params }) {
  const id = dec((await params).id);
  const d = await db();
  const p = await d.collection("posts").findOne({ _id: id });
  if (!p) notFound();
  const x = p.detail || {};
  const c = x.client || {};
  const lead = p.company_key ? await d.collection("leads").findOne({ _id: p.company_key }) : null;
  const known = (v) => v && !/^(unknown|none|n\/a|null)$/i.test(String(v).trim());
  const meta = [p.budget, c.country?.split(",")[0], c.spend && `spent ${c.spend}`, c.hire_rate && `${c.hire_rate}% hire rate`,
    x.competition && `${String(x.competition).replace(/\s*quotes?$/, "")} freelancers applied`].filter(Boolean);
  const clientLine = [c.name, c.country, c.jobs_posted && `${c.jobs_posted} posts`, c.rating && `rating ${c.rating}`,
    c.reviews && `${c.reviews} reviews`, c.payment_verified && `payment verified: ${c.payment_verified}`].filter(Boolean).join(" · ");
  const inPost = Object.entries(x.leads || {}).concat(Object.entries(x.post_contact || {}).filter(([, v]) => v && typeof v !== "object"));
  let status = "Not sent to Discord";
  if (lead?.needs_human) status = `Held for a check: ${String(lead.needs_human).slice(0, 160)}`;
  else if (lead?.sent) status = `Lead sent to Discord ${when(lead.sent)}`;
  else if (p.bid_pick) status = p.bid_sent ? "Bid pick · sent to Discord" : "Bid pick · not sent yet";
  return (
    <div className="detail">
      <Back to="/posts" label="All posts" />
      <div className="eyebrow">
        <span className={`pl ${p.platform}`}>{plat(p.platform).toUpperCase()} POST</span>
        <span>· Fit with our work {p.fit || "–"}/10</span>
        {p.posted && <span>· Posted {day(p.posted)}</span>}
        {p.found && <span>· Found {when(p.found)}</span>}
      </div>
      <h1>{p.title}</h1>
      <div className="meta">{meta.map((m, i) => <span key={i}>{i ? "  ·  " : ""}{i === 0 && p.budget ? <b>{m}</b> : m}</span>)}</div>
      <div className="actions">{(x.url || p.url) && <a className="btn primary" href={x.url || p.url} target="_blank" rel="noreferrer">View post on {plat(p.platform)} ↗</a>}
        {p.is_lead && p.company_key && <a className="btn" href={`/leads/${enc(p.company_key)}`}>Open the lead</a>}</div>

      <section className="card"><table className="kv"><tbody>
        <tr><td>Result</td><td><span className={`tag st-${p.stage}`}>{p.stage_text || "—"}</span></td></tr>
        {p.company && <tr><td>Company</td><td>{p.is_lead ? <a href={`/leads/${enc(p.company_key)}`}>{p.company} — open the lead →</a> : p.company}
          {lead && <> <Tier t={lead.tier_override || lead.tier} /></>}</td></tr>}
        
        {p.summary && <tr><td>What they need</td><td>{p.summary}</td></tr>}
        <tr><td>Budget</td><td>{p.budget || "—"}</td></tr>
        <tr><td>Client on {plat(p.platform)}</td><td>{clientLine || "—"}</td></tr>
        {[x.service, x.industry, x.problem_types].some(known) && <tr><td>Kind of work</td><td>{[x.service, x.industry, x.problem_types].filter(known).map((v) => txt(v).replace(/_/g, " ")).join(" · ")}</td></tr>}
        {x.skills && <tr><td>Skills</td><td className="small">{txt(x.skills)}</td></tr>}
        {lead?.stage && <tr><td>Lead stage</td><td><span className={`stg ${lead.stage}`}>{lead.stage_text}</span></td></tr>}
        <tr><td className="c-muted">Discord</td><td className="c-muted">{status}</td></tr>
      </tbody></table></section>

      {x.reject_reason && <p className="note warn">Dropped: {x.reject_reason}</p>}

      <h2>Post text</h2>
      <section className="card">{x.description ? <div className="desc">{x.description}</div>
        : <p className="muted">{p.detail ? "The source gave no full text for this post (only the summary above)." : "Full text not copied yet (next copy from the Mac)."}</p>}</section>

      <h2>Our scores</h2>
      <section className="card two">
        <div><b className="small-h">Fit with our work: {x.rel || p.fit || "0"}/10</b> <span className="muted small">(needs 6+)</span><Points lines={x.rel_points} empty="No points" /></div>
        <div><b className="small-h">Reach (from the post only): {x.info || "0"}/10</b><Points lines={x.info_points} empty="No contact details in the post" /></div>
        <div><b className="small-h">New score: {p.v2_score ?? "–"} <span className="pill">test mode</span></b> {p.v2_gate && <span className="muted">({p.v2_gate})</span>}
          {p.v2_parts && <div className="muted small">{p.v2_parts}</div>}</div>
        <div><b className="small-h">Our matching case studies</b><div className="small">{txt(x.case_studies) || "none"}</div>
          {x.why && <div className="small"><b>Why:</b> {x.why}</div>}
          {x.flags?.length > 0 && <div className="small warn">Red flags: {x.flags.map(txt).join("; ")}</div>}</div>
      </section>

      <h2>Who posted it — identify notes</h2>
      <section className="card">{x.identify_notes ? <><div className="desc">{x.identify_notes}</div><p className="muted small">Checked {when(x.identified_at)}</p></>
        : <p className="muted">{["not_fit", "dropped", "new"].includes(p.stage) ? "The agent does not identify posts that do not fit our work." : "The agent did not check this post yet."}</p>}</section>

      <h2>Facts and proof ({x.evidence?.length || 0})</h2>
      <section className="card"><Facts ev={x.evidence} /></section>

      {inPost.length > 0 && <>
        <h2>Contact details in the post</h2>
        <section className="card">{inPost.map(([k, v]) => <div key={k}><b>{k}</b>: <Val field={k} value={txt(v)} /></div>)}</section>
      </>}
    </div>
  );
}
