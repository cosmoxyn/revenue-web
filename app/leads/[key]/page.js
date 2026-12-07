import { notFound } from "next/navigation";
import { db } from "../../../lib/db";
import { plat, day, when, Tier } from "../../../lib/fmt";
import { Facts, Back, Val, enc, dec } from "../../../lib/ui";
import { Timeline } from "../../../lib/outreach";
import { StageBadge, stageOf, ReachTable } from "../../../lib/stage";
import { FollowUps } from "../../../lib/followups";
import { buildSummary, Summary } from "../../../lib/summary";
import { contactRows, ContactList } from "../../../lib/contacts";
import { progressOf, Progress } from "../../../lib/progress";

export const dynamic = "force-dynamic";
const CONTACT = ["email", "phone", "linkedin", "contact_form", "person", "role", "website"];
const VERDICT = { email: "Email them", bid_only: "Bid on the platform", linkedin_only: "Contact on LinkedIn", whatsapp_only: "Contact on WhatsApp",
  hold: "Needs a check", drop: "Not a fit" };
// Some saved quotes already carry their own quote marks.
// '"text" (post, screening question 1)' -> ["text", "post, screening question 1"].
function splitQ(q, src) {
  const t = String(q || "").trim();
  const m = t.match(/^["“](.*)["”]\s*\(([^)]*)\)$/s);
  return m ? [m[1], src || m[2]] : [t.replace(/^["“”']+|["“”']+$/g, ""), src];
}
const offerText = (o) => (!o ? "" : /contract_engineer/.test(o) ? "Contract engineer" + (o.includes("(") ? " " + o.slice(o.indexOf("(")) : "")
  : o === "project" ? "Project" : o);

export default async function Lead({ params }) {
  const key = dec((await params).key);
  const d = await db();
  const [l, o] = await Promise.all([d.collection("leads").findOne({ _id: key }),
    d.collection("outreach").findOne({ $or: [{ _id: key }, { lead_key: key }] }, { projection: { label: 1, events: 1, followups: 1, inbound: 1, subject: 1, outbound: 1 } })]);
  if (!l) notFound();
  const x = l.detail || {};
  const r = l.research || null;
  const s = stageOf(l);
  const posts = x.post_list || [];
  const postUrl = r?.post_url || posts.find((p) => p.url)?.url || "";
  const contactEv = (x.evidence || []).filter((e) => CONTACT.includes(e.field));
  const otherEv = (x.evidence || []).filter((e) => !CONTACT.includes(e.field));
  const found = { time: x.first_seen ? x.first_seen.replace(" ", "T") + "Z" : l.found, kind: "found", detail: "" };
  const events = o?.events?.length ? o.events : [found];
  const wants = r?.wants || [];
  // Budget lives on the posts: first post with a budget.
  const ids = posts.map((p) => p.job_id).filter(Boolean);
  const budgets = ids.length ? await d.collection("posts").find({ _id: { $in: ids } }, { projection: { budget: 1, url: 1, "detail.description": 1, "detail.url": 1 } }).toArray() : [];
  const mainPost = ids.map((id) => budgets.find((b) => b._id === id)).find((b) => b?.detail?.description) || null;
  const mainMeta = mainPost ? posts.find((q) => q.job_id === mainPost._id) : null;
  const budget = ids.map((id) => budgets.find((b) => b._id === id)?.budget).find(Boolean) || "";
  const platforms = (l.platforms || []).map(plat).join(", ");
  return (
    <div className="detail">
      <Back to="/leads" label="Leads" />
      <div className="eyebrow"><StageBadge s={s} />{l.domain && <span>{l.domain}</span>}</div>
      <h1>{l.name}</h1>
      <ul className="facts-row">
        <li><span className="k">Budget</span><span className="v">{budget || <span className="muted">Not given</span>}</span></li>
        <li><span className="k">Platform</span><span className="v">{platforms || "–"}</span></li>
        {l.location && <li><span className="k">Location</span><span className="v">{l.location}</span></li>}
        <li><span className="k">Found</span><span className="v">{day(x.first_seen || l.found) || "–"}</span></li>
        {r?.timezone && <li><span className="k">Their time zone</span><span className="v">{r.timezone}</span></li>}
      </ul>

      <Progress p={progressOf({ lead: l, outreach: o })} next={s === "dropped" ? (l.stage_reason ? "Why: " + l.stage_reason : "") : (l.next_step || (s === "real" ? "Write and approve the first email." : ""))} />

      <div className="actions">
        {postUrl ? <a className="btn primary" href={postUrl} target="_blank" rel="noreferrer">View post ↗</a>
          : <span className="btn" aria-disabled="true" style={{ opacity: 0.6 }}>No post link</span>}
        {l.domain && <a className="btn" href={`https://${l.domain}`} target="_blank" rel="noreferrer">Website ↗</a>}
        {o && <a className="btn" href={`/outreach/${enc(o._id)}`}>Open in Outreach</a>}
      </div>

      {s === "hold" && <p className="note"><b>On hold — a person must check.</b> {l.stage_reason}</p>}
      {s === "bid_only" && <p className="note info"><b>Bid only.</b> {l.stage_reason}</p>}
      {s === "not_researched" && <p className="note info"><b>Not checked yet.</b> The research runs every morning at 07:20.</p>}

      <section className="card" style={{ marginTop: 16 }}><table className="kv"><tbody>
        <tr><td>What they need</td><td>{l.need || "—"}</td></tr>
        {["real", "contacted", "replied", "bounced"].includes(s) && l.stage_reason && <tr><td>Stage note</td><td className="small">{l.stage_reason}</td></tr>}
      </tbody></table></section>

      <h2>Summary</h2>
      <Summary s={buildSummary({ lead: l, outreach: o, platform: platforms })} />

      <h2>Their post</h2>
      <section className="card">
        {mainPost ? <>
          <div className="sec-h" style={{ marginTop: 0 }}>{mainMeta?.title || "Post"}</div>
          <div className="desc">{mainPost.detail.description}</div>
          <p style={{ marginBottom: 0 }}>{(mainPost.detail.url || mainPost.url) && <a className="btn" href={mainPost.detail.url || mainPost.url} target="_blank" rel="noreferrer">Open the original post ↗</a>}{" "}
            <a className="btn" href={`/posts/${enc(mainPost._id)}`}>Post page →</a></p>
        </> : <p className="muted" style={{ margin: 0 }}>The full post text is no longer stored (Upwork posts are kept 30 days). Summary: {l.need || "—"}</p>}
      </section>

      <h2>Messages we sent</h2>
      <section className="card"><ReachTable rows={l.outbound} replies={l.inbound || o?.inbound} next={l.next_step} nextAt={l.next_at} /></section>
      {o && <>
        <h2>Follow-ups <span className="muted small">({(o.followups || []).length})</span></h2>
        <section className="card"><FollowUps items={o.followups} /></section>
      </>}

      <h2>What our research found</h2>
      <section className="card">
        <div className="sec-h">What they asked (their own words)</div>
        {wants.length ? wants.map((w, i) => { const [q, src] = splitQ(w.quote, w.source);
          return <blockquote className="q" key={i}>“{q}”{src && <span className="src">Source: {src}</span>}</blockquote>; })
          : <p className="muted" style={{ margin: 0 }}>{r ? "The research did not save quotes." : "No quotes saved for this lead."} Summary: {l.need || "—"}</p>}
        <div className="sec-h">Decision</div>
        {r ? <table className="kv"><tbody>
          <tr><td>Decision</td><td><b>{VERDICT[r.verdict] || r.verdict || "—"}</b>{r.approved && <span className="tag ok" style={{ marginLeft: 8 }}>Email approved by the owner</span>}</td></tr>
          <tr><td>Reason</td><td>{r.reason || "—"}</td></tr>
          <tr><td>Offer type</td><td>{offerText(r.offer) || <span className="muted">Not set</span>}</td></tr>
          {r.dead_quote && <tr><td>Their words (stop)</td><td><blockquote className="q">“{r.dead_quote}”</blockquote></td></tr>}
          {r.same_company && <tr><td>Same company proof</td><td className="small">{r.same_company}</td></tr>}
          {(r.person || r.to) && <tr><td>Contact chosen</td><td>{r.person && <div>{r.person}</div>}{r.to && <div><Val field={r.to.includes("@") ? "email" : ""} value={r.to} /> {r.to_type && <span className="muted small">({r.to_type})</span>}</div>}</td></tr>}
          <tr><td>Checked</td><td className="muted small">{r.file ? `Research file ${r.file}` : ""}{r.applied_at ? ` · copied ${r.applied_at} UTC` : ""}</td></tr>
        </tbody></table> : <p className="muted" style={{ margin: 0 }}>{o ? "No research file from 2 Dec. This lead came from the 1 Dec outreach list (checked by hand before sending)."
          : "Not checked yet."}</p>}
      </section>

      <h2>Contacts we found</h2>
      <section className="card" style={{ padding: 0, overflowX: "auto" }}>
        <ContactList rows={contactRows({ evidence: x.evidence, research: r, outbound: l.outbound, events: o?.events })} />
      </section>

      <h2>Timeline</h2>
      <section className="card"><Timeline events={events} label={o?.label} /></section>

      <h2>Posts <span className="muted small">({posts.length} from this company)</span></h2>
      <section className="card">{posts.length ? posts.map((p) => (
        <div className="fgroup" key={p.job_id}>
          <a className="t" href={`/posts/${enc(p.job_id)}`}>{p.title || "(no title)"}</a>
          <div className="small row"><span className={`pl ${p.platform}`}>{p.platform_text || plat(p.platform)}</span><span className="muted">Posted {day(p.posted) || "–"}</span>
            {p.url && <a href={p.url} target="_blank" rel="noreferrer">View post ↗</a>}</div>
          {p.summary && <div className="small muted">{p.summary}</div>}
        </div>)) : <p className="muted" style={{ margin: 0 }}>No post saved.</p>}</section>

      <details className="sec">
        <summary>More details (scores and the research checklist)</summary>
        <table className="kv"><tbody>
          <tr><td>Priority</td><td><Tier t={l.tier_override || l.tier} />{l.tier_override && <span className="muted small"> (changed by a person)</span>}</td></tr>
          <tr><td>Quality</td><td>{l.quality ?? "–"}/100 <span className="muted small">· fit {l.fit ?? "–"}/10 · reach {l.reach ?? "–"}/10</span>
            {x.quality_notes && <div className="muted small">{x.quality_notes}</div>}</td></tr>
          <tr><td>Why it fits us</td><td className="small">{[].concat(x.why || []).map((w, i) => <div key={i}><span className="pos">+</span> {typeof w === "object" ? JSON.stringify(w) : w}</div>)}</td></tr>
          <tr><td>Pipeline state</td><td className="small">{l.pipeline_state || "—"}</td></tr>
        </tbody></table>
        {(x.research_checklist || []).length > 0 && <>
          <h3 className="small-h" style={{ marginTop: 12 }}>Research checklist — {x.research_status === "complete" ? "all steps done" : x.research_status}</h3>
          <table className="pts"><tbody>{x.research_checklist.map((c, i) => (
            <tr key={i}><td>{c.status === "done" ? "✅" : c.status === "not_possible" ? "➖" : "❌"}</td>
              <td><b>{c.step}. {c.name}</b><div className="muted small">{c.result || "Not done"}</div></td></tr>))}</tbody></table></>}
        {otherEv.length > 0 && <><h3 className="small-h" style={{ marginTop: 12 }}>Other facts ({otherEv.length})</h3><Facts ev={otherEv} /></>}
      </details>
    </div>
  );
}
