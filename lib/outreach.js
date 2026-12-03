import { when } from "./fmt";
import { Linky } from "./ui";
import { authConfigured } from "./auth";
// Outreach shows client names, emails and our drafts. Second lock behind proxy.js: no login set up -> locked.
export const outreachLocked = () => !authConfigured();

export function Locked() {
  return (
    <>
      <h1>Outreach</h1>
      <p className="note warn">This page is locked. It shows client names and emails, so it opens only when the team password
        (SITE_PASSWORD and SESSION_SECRET) is set for this site.</p>
    </>
  );
}

const ROUTE = { person_email: "Email person", company_email_only: "Email company", email: "Email",
  linkedin_plus_company_email: "LinkedIn + email company", linkedin: "LinkedIn", whatsapp: "WhatsApp" };
export const route = (r) => ROUTE[r] || r || "";

export function channels(o) {
  const out = [];
  if (o.to) out.push(o.route === "person_email" ? "Email person" : o.route === "email" ? "Email" : "Email company");
  if (o.linkedin_note || (o.messages || []).some((m) => m.channel === "linkedin")) out.push("LinkedIn");
  if ((o.messages || []).some((m) => m.channel === "whatsapp")) out.push("WhatsApp");
  return out;
}

export function personText(p) {
  if (!p) return "";
  if (typeof p === "string") return p;
  return [p.name, p.role].filter(Boolean).join(", ");
}

export function EmailStatus({ o }) {
  const last = (o.sent || [])[(o.sent || []).length - 1];
  if (o.email_status === "sent") return <span className="tag ok">✓ Sent</span>;
  if (o.email_status === "replied") return <span className="tag ok">✓ Sent · replied</span>;
  if (o.email_status === "bounced") return <span className="tag bad">Bounced</span>;
  if (o.email_status === "scheduled") return <span className="ms scheduled">Scheduled{o.scheduled_at ? " " + when(o.scheduled_at) : ""}</span>;
  if (o.email_status === "held") return <span className="tag mid">Held</span>;
  if (o.email_status === "error") return <span className="tag bad" title={String(last?.result || "")}>Error</span>;
  if (o.email_status === "none") return <span className="muted">No email</span>;
  return <span className="tag low">Draft (not sent)</span>;
}

// LinkedIn actions come from pipeline2/outreach/linkedin_log.csv (a person writes one row per action).
const LI = { "invite sent": ["blue", "Invite sent"], accepted: ["ok", "Accepted"], "message sent": ["ok", "Message sent"],
  skipped: ["low", "Skipped"], other: ["v", "Other"] };
export const LiTag = ({ state }) => { const [c, t] = LI[state] || LI.other; return <span className={`tag ${c}`}>{t}</span>; };
export const istTime = (t) => (t ? when(String(t).slice(0, 19) + "+05:30") : ""); // log times are this Mac's time (IST)

export function CaseStudy({ cs }) {
  if (!cs) return null;
  if (typeof cs === "string") return <Linky text={cs} />;
  return (
    <>
      <b>{cs.name || "Case study"}</b>
      {cs.page && <> · <a href={cs.page} target="_blank" rel="noreferrer">page ↗</a></>}
      {cs.video && <> · <a href={cs.video} target="_blank" rel="noreferrer">video ↗</a></>}
    </>
  );
}

// The mail as send_mail.py builds it (same wrapper and logo after the cosmoxyn.com link).
export function mailHtml(html) {
  const LOGO = "https://www.cosmoxyn.com/brand/logo.png";
  const withLogo = String(html || "").replace(/(<a[^>]*href="https?:\/\/(?:www\.)?cosmoxyn\.com\/?"[^>]*>[^<]*<\/a>)/,
    `$1<br><br><a href="https://www.cosmoxyn.com"><img src="${LOGO}" alt="Cosmoxyn" width="140" height="42" style="display:block;border:0;width:140px;height:auto;"></a>`);
  return `<!doctype html><html><head><meta charset="utf-8"><base target="_blank"></head><body style="margin:0;padding:16px;background:#fff">`
    + `<div style="font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:1.6;color:#222222;">${withLogo}</div></body></html>`;
}

// Smart label (made on the Mac by pipeline2/outreach/events.py label(); one place, with tests).
export const LABEL_ORDER = ["hot", "potential", "followup_due", "bounced", "waiting", "not_interested", "none"];
export function Label({ l, why = false }) {
  if (!l?.code) return <span className="lb none">Not contacted</span>;
  return <><span className={`lb ${l.code}`} title={l.why || ""}>{l.text}</span>{why && l.why && <span className="muted small"> · {l.why}</span>}</>;
}

const KIND = { found: "Found", email_sent: "Email sent", reply_out: "Our reply sent", reply_in: "Reply received",
  bounce: "Bounced", auto_reply: "Auto-reply received", follow_up: "Follow-up sent", li_invite: "LinkedIn invite sent",
  li_accepted: "LinkedIn invite accepted", li_message: "LinkedIn message sent", note: "Note" };
const ICON = { found: "🔎", email_sent: "📧", reply_out: "↩️", reply_in: "💬", bounce: "⛔", auto_reply: "🤖", follow_up: "📧",
  li_invite: "in", li_accepted: "in", li_message: "in", note: "•" };
const TAGS = { "[not_interested]": ["bad", "not interested"], "[interested]": ["ok", "interested"], "[hot]": ["ok", "interested"],
  "[positive]": ["ok", "positive"], "[stop]": ["bad", "stop"] };

export function detailParts(d) {
  let text = String(d || ""); const tags = [];
  for (const [k, v] of Object.entries(TAGS)) if (text.includes(k)) { tags.push(v); text = text.replace(k, "").trim(); }
  return [text, tags];
}

// Timeline: what happened, when, to whom (person / company address). Message type only, never bodies.
export function Timeline({ events, label }) {
  const ev = events || [];
  if (!ev.length) return <p className="muted" style={{ margin: 0 }}>Nothing logged for this lead yet.</p>;
  return (
    <ul className="timeline">
      {ev.map((e, i) => {
        const [text, tags] = detailParts(e.detail);
        return (
          <li key={i}>
            <span className="w nowrap">{when(e.time)}</span>
            <span className="k">{ICON[e.kind] || "•"} {KIND[e.kind] || e.kind}</span>
            <span className="d">
              {e.to && <>{e.kind === "reply_in" || e.kind === "bounce" || e.kind === "auto_reply" ? "from/to " : e.channel === "linkedin" ? "" : "to "}<b>{e.to}</b>{e.to_type && <> ({e.to_type})</>}</>}
              {e.subject && <> · “{e.subject}”</>}
              {tags.map(([c, t], j) => <span key={j}> <span className={`tag ${c}`}>{t}</span></span>)}
              {text && e.kind !== "found" && <> · {text}</>}
            </span>
          </li>
        );
      })}
      {label?.next && <li className="next"><span className="w">Next</span><span className="k">➡️ Next step</span><span className="d">{label.next}</span></li>}
    </ul>
  );
}
