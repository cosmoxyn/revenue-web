// Shared pieces for the detail pages (same words as the local app on this Mac).
const ICON = { Email: "📧", Phone: "📞", Person: "👤", LinkedIn: "in", "Contact form": "📝", Website: "🌐" };
const FIELD = { company: "Company", website: "Website", email: "Email", phone: "Phone", linkedin: "LinkedIn",
  person: "Person", role: "Role", contact_form: "Contact form", industry: "Industry", size: "Size", location: "Location" };

export const href = (v) => (/^https?:\/\//.test(v) ? v : /^[\w.-]+\.[a-z]{2,}(\/|$)/i.test(v) ? "https://" + v : null);
export const short = (u) => String(u || "").replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "").slice(0, 70);
export const enc = (s) => encodeURIComponent(String(s));
export const dec = (s) => { try { return decodeURIComponent(s); } catch { return s; } };

export function Val({ field, value }) {
  const v = String(value ?? "");
  if (field === "email" || field === "Email") return <a href={`mailto:${v}`}>{v}</a>;
  if (field === "phone" || field === "Phone") return <a href={`tel:${v.replace(/[^\d+]/g, "")}`}>{v}</a>;
  const h = href(v);
  return h && !/\s/.test(v) ? <a href={h} target="_blank" rel="noreferrer">{short(v)}</a> : v;
}

export function Contacts({ list }) {
  if (!list?.length) return <span className="muted">No proven contact yet.</span>;
  return list.map((c, i) => (
    <div key={i}><span className="muted" style={{ display: "inline-block", width: 110 }}>{ICON[c.kind] || "•"} {c.kind}</span><Val field={c.kind} value={c.value} /></div>
  ));
}

export function Facts({ ev }) {
  if (!ev?.length) return <p className="muted">No facts yet.</p>;
  const groups = {};
  ev.forEach((e) => (groups[e.field] = groups[e.field] || []).push(e));
  return Object.entries(groups).map(([f, list]) => (
    <div className="fgroup" key={f}>
      <div className="fname">{FIELD[f] || f}</div>
      {list.map((e, i) => (
        <div className="fact" key={e.id ?? i}>
          <div className="val">
            <Val field={e.field} value={e.value} />{" "}
            {e.verified === "no" && <span className="cf no">failed check</span>}{" "}
            <span className={`cf ${e.confidence || "low"}`}>{e.confidence || "low"}</span>
          </div>
          <div className="muted small">
            {e.method === "human" && e.verify_note === "Added by you" ? "Added by a person"
              : `${e.verify_note ? "Code check: " + e.verify_note : "Not checked by code yet"} · ${e.method === "human" ? "Confirmed by a person" : "Found: " + (e.method_text || e.method || "unknown")}`}
          </div>
          {e.source_url && <div className="muted small">Source: <a href={href(e.source_url) || e.source_url} target="_blank" rel="noreferrer">{short(e.source_url)}</a></div>}
          {e.quote && <blockquote>“{e.quote}”</blockquote>}
        </div>
      ))}
    </div>
  ));
}

export function Points({ lines, empty }) {
  const l = (lines || []).filter((x) => String(x).trim());
  if (!l.length) return <div className="muted small">{empty}</div>;
  return (
    <table className="pts"><tbody>{l.map((x, i) => {
      const m = String(x).trim().match(/^([+-]\d+)\s+(.*)$/);
      return <tr key={i}><td className={m && m[1].startsWith("-") ? "neg" : "pos"}>{m ? m[1] : "•"}</td><td>{m ? m[2] : x}</td></tr>;
    })}</tbody></table>
  );
}

export const Back = ({ to, label }) => <p className="back"><a className="btn back-btn" href={to}>← Back to {label}</a></p>;

// Plain text with its web addresses made clickable.
export function Linky({ text }) {
  const parts = String(text ?? "").split(/(https?:\/\/[^\s,;)]+)/g);
  return parts.map((x, i) => (i % 2 ? <a key={i} href={x} target="_blank" rel="noreferrer">{short(x)}</a> : x));
}
