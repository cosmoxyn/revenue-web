import { when } from "./fmt";
import { detailParts } from "./outreach";

// One STAGE per lead (made on the Mac by pipeline1/mongo_sync.py from the research verdicts + outreach events).
export const STAGES = [
  ["real", "Ready to contact", "Checked by the research, has a working contact, not contacted yet"],
  ["contacted", "Contacted", "We sent an email, LinkedIn or WhatsApp message"],
  ["replied", "Replied", "They wrote back"],
  ["bounced", "Email bounced", "Our email did not arrive; we look for another contact"],
  ["bid_only", "Bid on the platform", "Good project, but no way to contact them outside the platform"],
  ["hold", "Needs a check", "One point must be checked by a person"],
  ["dropped", "Not a fit", "Not our kind of work, budget too low, or another hard stop"],
  ["not_researched", "Not checked yet", "Found, but the research has not run yet"],
];
export const STAGE_TEXT = Object.fromEntries(STAGES.map(([c, t]) => [c, t]));
export const ACTIVE = ["real", "contacted", "replied"];
export const stageOf = (l) => l?.stage || "not_researched";

export function StageBadge({ s }) {
  const c = s || "not_researched";
  return <span className={`stg ${c}`}>{STAGE_TEXT[c] || c}</span>;
}

const CH = { email: "Email", linkedin: "LinkedIn", whatsapp: "WhatsApp" };
export const chText = (c) => CH[c] || c || "";
const MS = { sent: "Sent", replied: "Replied", bounced: "Bounced", "auto-reply": "Auto-reply", scheduled: "Scheduled",
  "invite pending": "Invite pending", accepted: "Accepted", "not sent (time passed)": "Not sent (time passed)" };
export function MsgStatus({ s }) {
  return <span className={`ms ${String(s || "").replace(/[^a-z]+/g, "-").replace(/-$/, "")}`}>{MS[s] || s}</span>;
}

// "2 Dec, 19:43 IST" + "their time" (from the research time zone or a one-zone country ending).
export function When({ r }) {
  if (!r?.time) return <span className="muted">–</span>;
  return (
    <>
      <span className="nowrap">{when(r.time)}</span>
      {r.time_local && <div className="muted tiny-text">Their time: {r.time_local}</div>}
    </>
  );
}

export function ToWho({ r }) {
  if (!r?.to) return <span className="muted">–</span>;
  const mail = r.channel === "email" && r.to.includes("@");
  return (
    <>
      {mail ? <a href={`mailto:${r.to}`}>{r.to}</a> : r.to}
      {r.to_type && <div className="muted tiny-text">{r.to_type === "person" ? "Person" : "Company address"}</div>}
    </>
  );
}

// Short note of a reply / bounce (events_log detail) with its interest tags.
function ReplyNote({ r }) {
  // Full text they wrote (kept by the inbox check). A real reply is shown open; an auto-reply behind a toggle.
  if (r.body_text) {
    if (r.kind === "reply_in") return <div><div className="muted tiny-text">What they wrote:</div><div className="mailtext">{r.body_text}</div></div>;
    return <MailText text={r.body_text} label="Show their automatic answer" />;
  }
  const [text, tags] = detailParts(r.detail);
  if (!text && !tags.length) return <span className="muted tiny-text">No note saved for this {r.kind === "bounce" ? "bounce" : "reply"}.</span>;
  return <div className="small"><span className="muted">{r.kind === "reply_in" ? "Their reply (short note): " : "Note: "}</span>{text}
    {tags.map(([c, t], j) => <span key={j}> <span className={`tag ${c}`}>{t}</span></span>)}</div>;
}

// Exact email text (sent or scheduled) behind a "Show email" toggle. No client JS.
export function MailText({ text, subject, label = "Show email" }) {
  return (
    <details className="mailbox"><summary className="small">{label}</summary>
      <div className="mailtext">{subject ? `Subject: ${subject}\n\n` : ""}{text}</div></details>
  );
}

const SENT_KINDS = ["email_sent", "reply_out", "follow_up", "scheduled"];
const IN_KINDS = ["reply_in", "bounce", "auto_reply"];

// One row per message: channel, to whom, when, subject, status. replies = inbound[] (replies, bounces, auto-replies).
export function ReachTable({ rows, replies, next, nextAt }) {
  const t = (r) => Date.parse(r.time || "") || 0;
  const list = [...(rows || []), ...(replies || [])].sort((a, b) => (a.kind === "scheduled") - (b.kind === "scheduled") || t(a) - t(b));
  return (
    <>
      {list.length === 0 ? <p className="muted" style={{ margin: 0 }}>No message sent or scheduled yet.</p> : (
        <div className="tbl short"><table className="list fit"><thead><tr><th>Channel</th><th>To</th><th>When</th><th>Subject</th><th>Status</th></tr></thead>
          <tbody>{list.map((r, i) => {
            const mail = r.channel === "email" && SENT_KINDS.includes(r.kind);
            const inb = IN_KINDS.includes(r.kind);
            return [
              <tr key={i} className={mail || inb ? "has-more" : ""}>
                <td className="tiny"><span className="ch">{chText(r.channel)}</span><div className="muted tiny-text">{r.what}</div></td>
                <td className="wide">{inb && r.to && <div className="muted tiny-text">{r.kind === "bounce" ? "Mail to" : "From"}</div>}<ToWho r={r} /></td>
                <td className="tiny"><When r={r} /></td>
                <td className="small">{r.subject || <span className="muted">–</span>}</td>
                <td className="tiny"><MsgStatus s={r.status} /></td>
              </tr>,
              (mail || inb) && <tr key={`${i}m`} className="more"><td colSpan={5}>
                {inb ? <ReplyNote r={r} /> : r.body_text ? <MailText text={r.body_text} subject={r.subject} />
                  : <span className="muted tiny-text">Email text not saved on the Mac{r.kind === "reply_out" ? " (this reply was written in the mailbox)" : ""}.</span>}
              </td></tr>,
            ];
          })}</tbody></table></div>)}
      {next && <p className="small" style={{ margin: "10px 0 0" }}><b>Next step:</b> {next}
        {nextAt && <span className="muted"> · follow-up date {when(nextAt)}</span>}</p>}
    </>
  );
}

// Last message (for list rows).
export function lastMsg(rows) {
  const l = rows || [];
  return l.find((r) => r.kind === "scheduled" && r.status === "scheduled") || l[l.length - 1] || null;
}

// Owner 7 Dec: contact type of a lead, for the Leads filter and the Audit links.
const SHARED = /^(info|sales|contact|support|hello|admin|business|office|team|help|enquiries|inquiries|mail|hi|service|careers|jobs|marketing|general|customerservice|print|privacy|hr|questions|media|rides|app|procurement)@/i;
export const CONTACT_TYPES = [["person", "Person email"], ["company", "Company inbox"], ["linkedin", "LinkedIn"], ["whatsapp", "WhatsApp"], ["none", "No contact"]];
export function contactType(l) {
  const sent = (l?.outbound || []).find((m) => m.channel === "email" && m.to);
  const to = sent?.to || l?.research?.to || "";
  if (sent?.to_type) return sent.to_type === "person" ? "person" : "company";
  if (/@/.test(to)) return SHARED.test(to) ? "company" : "person";
  const v = l?.research?.verdict;
  if (v === "linkedin_only" || (l?.outbound || []).some((m) => m.channel === "linkedin")) return "linkedin";
  if (v === "whatsapp_only") return "whatsapp";
  return "none";
}
export const contactOf = (l) => (l?.outbound || []).find((m) => m.to)?.to || l?.research?.to || "";
export const REACHED = ["contacted", "replied", "bounced"];
