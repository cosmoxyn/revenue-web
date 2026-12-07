import { when } from "./fmt";
import { MailText } from "./stage";

// Follow-ups per lead (made on the Mac by pipeline1/mongo_sync.py from followups_pending.json, send_queue.json and
// events_log). Nothing here sends or approves: the owner says "yes" in chat, the Mac does the rest.
const FS = {
  draft: ["mid", "Waiting for yes"], approved: ["blue", "Approved"], scheduled: ["blue", "Scheduled"], sent: ["ok", "Sent"],
  stopped: ["low", "Stopped"], upcoming: ["low", "Not due yet"], error: ["bad", "Send failed"],
};
export function FuStatus({ f }) {
  const [c, t] = FS[f?.status] || ["low", f?.status || "–"];
  return <span className={`tag ${c}`}>{t}</span>;
}

// Group for the counts: wait = needs the owner's yes, sched = approved (with or without a time), sent, other.
export const fuGroup = (s) => (s === "draft" ? "wait" : s === "approved" || s === "scheduled" ? "sched" : s === "sent" ? "sent" : "other");

// "2026-12-04" -> "Fri 4 Dec"
export function fuDay(d) {
  if (!d) return "";
  const x = new Date(`${String(d).slice(0, 10)}T12:00:00Z`);
  return isNaN(x) ? String(d) : x.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });
}

// The one time that matters for this follow-up now.
export function fuWhen(f) {
  if (f.status === "sent") return `Sent ${when(f.sent_at)}`;
  if (f.status === "scheduled") return f.send_at_local ? `${f.send_at_local} (${when(f.send_at)})` : when(f.send_at);
  if (f.due_date && f.status !== "stopped") return `Due ${fuDay(f.due_date)}`;
  return "";
}

export function FollowUps({ items }) {
  const list = items || [];
  if (!list.length) return <p className="muted" style={{ margin: 0 }}>No follow-up planned for this lead yet.</p>;
  return (
    <>
      {list.map((f) => (
        <div className="fgroup" key={f.n}>
          <div className="row"><b>Follow-up {f.n}</b><FuStatus f={f} /><span className="small">{f.status_text}</span></div>
          <div className="muted tiny-text">
            {[fuWhen(f), f.status !== "stopped" && f.why, f.to && `to ${f.to}`].filter(Boolean).join(" · ")}
          </div>
          {f.subject && <div className="small">Subject: {f.subject}</div>}
          {f.lint?.length > 0 && <div className="small bad-text">Text check failed: {f.lint.join("; ")}</div>}
          {f.approval_note && <div className="muted tiny-text">Owner yes: {f.approval_note}</div>}
          {f.note && f.status !== "scheduled" && <div className="muted tiny-text">Send queue: {f.note}</div>}
          {f.body_text ? <MailText text={f.body_text} label={f.status === "sent" ? "Show the follow-up as sent" : "Show the follow-up text"} />
            : f.status === "upcoming" ? <div className="muted tiny-text">The draft is written on its due date (08:00 IST, Monday to Friday).</div> : null}
        </div>))}
      <p className="muted tiny-text" style={{ margin: "10px 0 0" }}>Follow-up 1: 2 working days (48 h) after the first email. Follow-up 2: 3 working days later.
        Maximum 2. A reply or a bounce stops them. Each one needs the owner&apos;s yes before it goes into the send queue.</p>
    </>
  );
}

// Owner 7 Dec: one follow-up state per company, for the filters (Leads, Outreach).
export const FU_STATES = [["wait", "Waiting for your yes"], ["sched", "Scheduled"], ["due", "Due later"], ["sent", "Sent"], ["stopped", "Stopped (they replied / bounced)"], ["none", "No follow-up"]];
export function fuState(fus) {
  const l = fus || [];
  if (!l.length) return "none";
  if (l.some((f) => ["draft", "error"].includes(f.status))) return "wait";
  if (l.some((f) => ["approved", "scheduled"].includes(f.status))) return "sched";
  if (l.some((f) => f.status === "upcoming")) return "due";
  if (l.some((f) => f.status === "sent")) return "sent";
  return l.some((f) => f.status === "stopped") ? "stopped" : "none";
}
