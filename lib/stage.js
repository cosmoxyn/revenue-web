import { when } from "./fmt";

// One STAGE per lead (made on the Mac by pipeline1/mongo_sync.py from the research verdicts + outreach events).
export const STAGES = [
  ["real", "Real lead", "Passed research, contact proven, not contacted yet"],
  ["contacted", "Contacted", "Email, LinkedIn or WhatsApp sent"],
  ["replied", "Replied", "They wrote back"],
  ["bounced", "Bounced", "Our mail did not arrive"],
  ["bid_only", "Bid only", "Good project, no proven contact"],
  ["hold", "On hold", "A person must check one point"],
  ["dropped", "Dropped", "Research found a hard stop"],
  ["not_researched", "Not researched yet", "Pipeline lead, research not done"],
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

// One row per message: channel, to whom, when, subject, status.
export function ReachTable({ rows, next, nextAt }) {
  const list = rows || [];
  return (
    <>
      {list.length === 0 ? <p className="muted" style={{ margin: 0 }}>No message sent or scheduled yet.</p> : (
        <div className="tbl short"><table className="list fit"><thead><tr><th>Channel</th><th>To</th><th>When</th><th>Subject</th><th>Status</th></tr></thead>
          <tbody>{list.map((r, i) => (
            <tr key={i}>
              <td className="tiny"><span className="ch">{chText(r.channel)}</span><div className="muted tiny-text">{r.what}</div></td>
              <td className="wide"><ToWho r={r} /></td>
              <td className="tiny"><When r={r} /></td>
              <td className="small">{r.subject || <span className="muted">–</span>}</td>
              <td className="tiny"><MsgStatus s={r.status} /></td>
            </tr>))}</tbody></table></div>)}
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
