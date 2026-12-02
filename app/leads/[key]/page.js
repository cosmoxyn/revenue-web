import { notFound } from "next/navigation";
import { db } from "../../../lib/db";
import { plat, day, when, Tier } from "../../../lib/fmt";
import { Contacts, Facts, Back, enc, dec } from "../../../lib/ui";
import { Label, Timeline } from "../../../lib/outreach";

export const dynamic = "force-dynamic";
const TIER = { A: "Strong lead — contact it first", B: "Good lead", C: "Possible lead — we have a clue, find the contact person" };

export default async function Lead({ params }) {
  const key = dec((await params).key);
  const d = await db();
  const [l, o] = await Promise.all([d.collection("leads").findOne({ _id: key }),
    d.collection("outreach").findOne({ _id: key }, { projection: { label: 1, events: 1 } })]);
  if (!l) notFound();
  const found = { time: l.detail?.first_seen || l.found, kind: "found", detail: "" };
  const x = l.detail || {};
  const tier = l.tier_override || l.tier;
  const who = [l.industry, l.size, l.location].filter(Boolean).join(" · ");
  const posts = x.post_list || [];
  return (
    <div className="detail">
      <Back to="/leads" label="Leads" />
      <div className="eyebrow">
        <Tier t={tier} /><span>{TIER[tier] || "Not a lead"}</span>
        {l.tier_override && <span>· tier changed by a person</span>}
        <span>· Quality <b>{l.quality ?? "–"}</b>/100</span>
        <span>· Status: {x.status || l.status || "new"}</span>
      </div>
      <h1>{l.name}</h1>
      {l.domain && <div className="muted">{l.domain}</div>}
      <p style={{ margin: "6px 0 0" }}><Label l={o?.label} why /></p>
      {l.needs_human ? <p className="note warn"><b>⚠️ Human check needed.</b> {l.needs_human}</p>
        : l.match_state === "not_sure" ? <p className="note">🔎 Research next: we are not sure this contact is the same company as the poster.</p> : null}

      <section className="card"><table className="kv"><tbody>
        <tr><td>Who</td><td><b>{l.name}</b>{who && <div className="muted small">{who}</div>}</td></tr>
        <tr><td>What they need</td><td>{l.need || "—"}</td></tr>
        <tr><td>Why it fits us</td><td>{(x.why || []).length ? [].concat(x.why).map((w, i) => <div key={i}><span className="pos">+</span> {typeof w === "object" ? JSON.stringify(w) : w}</div>) : "—"}</td></tr>
        <tr><td>How to reach them</td><td><Contacts list={l.contact} /></td></tr>
        <tr><td>Quality and why</td><td><b>{l.quality ?? "–"}/100</b> <span className="muted small">· fit {l.fit ?? "–"}/10 · reach {l.reach ?? "–"}/10</span>
          {x.quality_notes && <div className="muted small">{x.quality_notes}</div>}
          {x.reach_points && <div className="muted small desc">{x.reach_points}</div>}</td></tr>
        <tr><td>Discord / sent</td><td>{l.needs_human ? <span className="tag mid">Held for a check (not sent)</span> : l.sent ? <span className="tag ok">Sent to Discord {when(l.sent)}</span> : <span className="tag low">Not sent to Discord</span>}</td></tr>
        <tr><td>Platforms</td><td>{(l.platforms || []).map(plat).join(", ")} · {l.posts} post{l.posts === 1 ? "" : "s"} · first found {day(l.found)}</td></tr>
      </tbody></table></section>

      <h2>Timeline {o && <a className="small" href={`/outreach/${enc(key)}`}>open in Outreach →</a>}</h2>
      <section className="card"><Timeline events={o?.events?.length ? o.events : [found]} label={o?.label} /></section>

      {(x.research_checklist || []).length > 0 && <>
        <h2>Research checklist — {x.research_status === "complete" ? "all steps done" : x.research_status}</h2>
        <section className="card"><table className="pts"><tbody>{x.research_checklist.map((r, i) => (
          <tr key={i}><td>{r.status === "done" ? "✅" : r.status === "not_possible" ? "➖" : "❌"}</td>
            <td style={{ minWidth: 180 }}><b>{r.step}. {r.name}</b></td><td className="muted">{r.result || "Not done"}</td></tr>))}</tbody></table>
          <p className="muted small">✅ done · ➖ not possible (reason shown) · ❌ missing.</p></section>
      </>}

      <h2>Facts and proof ({x.evidence?.length || 0})</h2>
      <section className="card">
        <p className="muted small">Confidence: <span className="cf high">high</span> <span className="cf medium">medium</span> <span className="cf low">low</span>. Only high and medium facts that pass the code check count for reach. To confirm or fix a fact, use the app on the Mac.</p>
        <Facts ev={x.evidence} />
      </section>

      <h2>Posts from this company ({posts.length})</h2>
      <section className="card">{posts.map((p) => (
        <div className="fgroup" key={p.job_id}>
          <a className="t" style={{ color: "var(--text)", fontWeight: 600 }} href={`/posts/${enc(p.job_id)}`}>{p.title || "(no title)"}</a>{" "}
          <span className="small"><span className={`pl ${p.platform}`}>{p.platform_text || plat(p.platform)}</span> <span className="muted">· {day(p.posted)}</span></span>{" "}
          {p.url && <a className="small" href={p.url} target="_blank" rel="noreferrer">open the post ↗</a>}
          {p.summary && <div className="small">{p.summary}</div>}
        </div>))}</section>
    </div>
  );
}
