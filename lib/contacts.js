import { Val, href, short } from "./ui";

// Owner 7 Dec: every contact we have for a lead, shown clearly: what it is, who, where we found it, what happened.
const SHARED = /^(info|sales|contact|support|hello|admin|business|office|team|help|enquiries|inquiries|mail|hi|service|careers|jobs|marketing|general|customerservice|print|privacy|hr|questions|media|rides|app|procurement)@/i;
const KIND = { email: "Email", phone: "Phone", linkedin: "LinkedIn", contact_form: "Contact form", website: "Website" };

function typeOf(field, v) {
  if (field === "email" || /@/.test(v)) return SHARED.test(v) ? "Shared inbox" : "Person's email";
  return KIND[field] || field;
}

export function contactRows({ evidence, research, outbound, events }) {
  const rows = new Map();
  const add = (value, o) => { const k = String(value || "").trim().toLowerCase(); if (!k) return;
    const cur = rows.get(k) || { value: String(value).trim(), field: o.field, who: "", source: "", quote: "", tags: new Set() };
    cur.field = cur.field || o.field; cur.who = cur.who || o.who || ""; cur.source = cur.source || o.source || "";
    cur.quote = cur.quote || o.quote || ""; (o.tags || []).forEach((t) => cur.tags.add(t)); rows.set(k, cur); };
  for (const e of evidence || []) if (["email", "phone", "linkedin", "contact_form"].includes(e.field))
    add(e.value, { field: e.field, source: e.source_url, quote: e.quote, tags: e.verified === "no" ? ["Failed check"] : [] });
  const person = research?.person ? String(research.person) : "";
  if (research?.to) add(research.to, { field: research.to.includes("@") ? "email" : "linkedin", who: person, tags: ["Chosen by research"] });
  for (const m of outbound || []) if (m.to) add(m.to, { field: m.channel === "email" ? "email" : m.channel, tags: [m.status === "bounced" ? "Bounced" : /scheduled|not sent/.test(m.status || "") ? "Scheduled" : m.channel === "email" ? "Emailed" : "Messaged"] });
  for (const e of events || []) if (e.kind === "bounce" && e.to) add(e.to, { field: "email", tags: ["Bounced"] });
  const order = (r) => (r.tags.has("Bounced") ? 3 : r.tags.has("Emailed") || r.tags.has("Messaged") || r.tags.has("Scheduled") ? 0 : r.tags.has("Chosen by research") ? 1 : 2);
  return [...rows.values()].sort((a, b) => order(a) - order(b));
}

const TAG = { "Scheduled": "info", "Emailed": "ok", "Messaged": "ok", "Chosen by research": "info", "Bounced": "bad", "Failed check": "bad" };

export function ContactList({ rows }) {
  if (!rows.length) return <p className="muted" style={{ margin: 0 }}>No contact found yet. The research looks for a named person first, then a company address.</p>;
  return (
    <table className="list contacts"><thead><tr><th>Contact</th><th>What it is</th><th>Who</th><th>Where we found it</th><th>What happened</th></tr></thead>
      <tbody>{rows.map((r, i) => (
        <tr key={i}>
          <td className="small"><b><Val field={r.field} value={r.value} /></b></td>
          <td className="small">{typeOf(r.field, r.value)}</td>
          <td className="small">{r.who || <span className="muted">–</span>}</td>
          <td className="small">{r.source ? <a href={href(r.source) || r.source} target="_blank" rel="noreferrer">{short(r.source)}</a> : <span className="muted">–</span>}
            {r.quote && <div className="muted tiny-text clamp1" title={r.quote}>“{r.quote}”</div>}</td>
          <td className="small">{r.tags.size ? [...r.tags].map((t) => <span key={t} className={`tag ${TAG[t] || ""}`} style={{ marginRight: 4 }}>{t === "Bounced" ? "Bounced ✗" : t === "Emailed" ? "Emailed ✓" : t}</span>)
            : <span className="muted">Not used yet</span>}</td>
        </tr>))}</tbody></table>
  );
}
