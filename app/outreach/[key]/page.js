import { notFound } from "next/navigation";
import { db } from "../../../lib/db";
import { Tier, txt } from "../../../lib/fmt";
import MailFrame from "../../../lib/MailFrame";
import { Back, Val, Linky, dec, href, short } from "../../../lib/ui";
import { outreachLocked, Locked, channels, route, personText, EmailStatus, mailHtml, LiTag, istTime, CaseStudy, Label, Timeline } from "../../../lib/outreach";

export const dynamic = "force-dynamic";
const ist = istTime;

export default async function OutreachLead({ params }) {
  if (outreachLocked()) return <Locked />;
  const key = dec((await params).key);
  const o = await (await db()).collection("outreach").findOne({ _id: key });
  if (!o) notFound();
  const p = o.person && typeof o.person === "object" ? o.person : null;
  return (
    <div className="detail">
      <Back to="/outreach" label="Outreach" />
      <div className="eyebrow"><Tier t={o.tier} /><span>{channels(o).join(" · ")}</span><span>· Email: <EmailStatus o={o} /></span>{o.linkedin?.length > 0 && <span>· LinkedIn: <LiTag state={o.linkedin_state} /></span>}</div>
      <h1>{o.company}</h1>
      <p style={{ margin: "4px 0 0" }}><Label l={o.label} why /></p>
      {o.hold && <p className="note warn"><b>Held:</b> {o.hold}</p>}

      <h2>Timeline ({(o.events || []).length})</h2>
      <section className="card"><Timeline events={o.events} label={o.label} /></section>

      <section className="card"><table className="kv"><tbody>
        <tr><td>Person</td><td>{personText(o.person) || <span className="muted">No person found</span>}
          {p?.source_url && <div className="muted small">Source: <a href={href(p.source_url) || p.source_url} target="_blank" rel="noreferrer">{short(p.source_url)}</a></div>}</td></tr>
        {o.to && <tr><td>Email to</td><td><Val field="email" value={o.to} /> <span className="muted small">({route(o.route)})</span>
          {o.to_source && <div className="muted small">Where we found it: {href(o.to_source) ? <a href={href(o.to_source)} target="_blank" rel="noreferrer">{short(o.to_source)}</a> : o.to_source}</div>}</td></tr>}
        {o.confidence && <tr><td>Confidence</td><td>{txt(o.confidence)}{o.check && <span className="muted"> · check: {txt(o.check)}</span>}</td></tr>}
        {o.case_study && <tr><td>Case study used</td><td className="small"><CaseStudy cs={o.case_study} /></td></tr>}
        {o.flags?.length > 0 && <tr><td>Notes and flags</td><td className="small">{o.flags.map((f, i) => <div key={i}>• <Linky text={txt(f)} /></div>)}</td></tr>}
      </tbody></table></section>

      <h2>Mail history ({o.sent?.length || 0})</h2>
      <div className="wrap">{o.sent?.length ? <table style={{ minWidth: 520 }}><thead><tr><th>When</th><th>Type</th><th>To</th><th>Subject</th><th>Result</th></tr></thead>
        <tbody>{o.sent.map((s, i) => <tr key={i}><td className="small nowrap">{ist(s.time)}</td><td className="small">{s.kind === "reply" ? "Reply" : "First mail"}</td><td className="small">{s.to}{s.to_type && <span className="muted"> ({s.to_type})</span>}</td><td className="small">{s.subject}</td>
          <td className="small">{s.result === "sent" ? <span className="tag ok">sent</span> : <span className="tag bad" title={s.result}>{String(s.result).slice(0, 60)}</span>}</td></tr>)}</tbody></table>
        : <p className="muted" style={{ padding: "8px 12px", margin: 0 }}>No mail sent to this lead yet.</p>}</div>

      {o.subject && <>
        <h2>{o.emailed || o.email_status === "sent" ? "Email as sent" : "Email draft"}</h2>
        <section className="card">
          <div className="small"><b>Subject:</b> {o.subject}</div>
          {o.to && <div className="small muted">To: {o.to}</div>}
          <MailFrame html={mailHtml(o.body_html)} title="Email draft" />
          {o.body_text && <details><summary className="small">Plain-text version</summary><div className="desc small">{o.body_text}</div></details>}
        </section>
      </>}

      <h2>LinkedIn history ({o.linkedin?.length || 0})</h2>
      <div className="wrap">{o.linkedin?.length ? <table style={{ minWidth: 520 }}><thead><tr><th>When</th><th>Person</th><th>Status</th><th>Note</th><th>Account</th></tr></thead>
        <tbody>{o.linkedin.map((r, i) => <tr key={i}><td className="small nowrap">{ist(r.time)}</td><td className="small">{r.person}</td>
          <td><LiTag state={r.state} /></td><td className="small muted">{r.result}</td><td className="small muted">{r.account}</td></tr>)}</tbody></table>
        : <p className="muted" style={{ padding: "8px 12px", margin: 0 }}>No LinkedIn action logged for this lead yet.</p>}</div>

      {o.linkedin_note && <>
        <h2>LinkedIn connection note <span className="pill">draft</span></h2>
        <section className="card"><div className="desc">{o.linkedin_note}</div><div className="muted small">{o.linkedin_note.length} characters</div></section>
      </>}

      {(o.messages || []).map((m, i) => (
        <div key={i}>
          <h2>{m.channel === "whatsapp" ? "WhatsApp" : "LinkedIn"} message <span className="pill">draft</span></h2>
          <section className="card">
            {m.person && <div className="small"><b>Person:</b> {m.person}</div>}
            {m.to && <div className="small"><b>To:</b> {m.to}</div>}
            {m.link && <div className="small"><a href={m.link} target="_blank" rel="noreferrer">Open the profile ↗</a></div>}
            <div className="desc" style={{ marginTop: 8 }}>{m.message}</div>
            <div className="muted small">{[m.chars && `${m.chars} characters`, m.words && `${m.words} words`, m.check && `check: ${m.check}`].filter(Boolean).join(" · ")}</div>
            {m.facts_used?.length > 0 && <div className="small" style={{ marginTop: 6 }}><b>Facts used:</b>{m.facts_used.map((f, j) => <div key={j}>• {f}</div>)}</div>}
          </section>
        </div>))}
    </div>
  );
}
