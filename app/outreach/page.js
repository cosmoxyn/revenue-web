import { db } from "../../lib/db";
import { when, Filters } from "../../lib/fmt";
import RowLink from "../../lib/RowLink";
import { enc } from "../../lib/ui";
import { lastSync } from "../../lib/fresh";
import { outreachLocked, Locked, EmailStatus, Label } from "../../lib/outreach";
import { StageBadge, MsgStatus, chText, When, ToWho } from "../../lib/stage";

export const dynamic = "force-dynamic";

// Old docs (before 2 Dec) have no outbound[]: make the rows from the mail log.
const rowsOf = (o) => (o.outbound?.length ? o.outbound : (o.sent || []).filter((s) => s.result === "sent").map((s) => ({
  channel: "email", kind: s.kind === "reply" ? "reply_out" : "email_sent", what: s.kind === "reply" ? "Our reply sent" : "Email sent",
  to: s.to, to_type: s.to_type, subject: s.subject, status: o.email_status === "bounced" ? "bounced" : "sent",
  time: String(s.time).slice(0, 19) + "+05:30" })));

const SHOW = [["all", "All messages"], ["scheduled", "Scheduled"], ["email", "Email"], ["linkedin", "LinkedIn"],
  ["replied", "Replied"], ["bounced", "Bounced"], ["followup", "Follow-up due"]];

export default async function Outreach({ searchParams }) {
  if (outreachLocked()) return <Locked />;
  const sp = (await searchParams) || {};
  const f = SHOW.some(([v]) => v === sp.show) ? sp.show : "all";
  const d = await db();
  const [docs, s] = await Promise.all([
    d.collection("outreach").find({}, { projection: { body_html: 0, body_text: 0, messages: 0 } }).sort({ order: 1 }).toArray(),
    lastSync(),
  ]);
  const msgs = docs.flatMap((o) => rowsOf(o).map((r) => ({ ...r, o })));
  const t = (r) => Date.parse(r.time || "") || 0;
  msgs.sort((a, b) => (b.status === "scheduled") - (a.status === "scheduled") || (a.status === "scheduled" ? t(a) - t(b) : t(b) - t(a)));
  const pick = (r) => f === "all" || (f === "scheduled" ? r.status === "scheduled" || r.status === "not sent (time passed)"
    : f === "email" ? r.channel === "email" && r.kind !== "scheduled" : f === "linkedin" ? r.channel === "linkedin"
    : f === "replied" ? r.status === "replied" : f === "bounced" ? r.status === "bounced" : f === "followup" ? r.o.label?.code === "followup_due" : true);
  const rows = msgs.filter(pick);
  const n = (fn) => msgs.filter(fn).length;
  const sched = msgs.filter((r) => r.status === "scheduled");
  const drafts = docs.filter((o) => !rowsOf(o).length);
  const ev = (k) => docs.reduce((a, o) => a + (o.events || []).filter((e) => e.kind === k).length, 0);
  return (
    <>
      <h1>Outreach</h1>
      <p className="intro">Every message we sent or scheduled: channel, to whom, when, subject and status. Times are IST; “their time” shows the
        client&apos;s local time when we know the time zone. Outreach copied from the Mac: {when(s.outreach_at || s.at) || "unknown"}.</p>
      <div className="tiles">
        <a className="tile" href="?show=email"><div className="lab"><span className="dot contacted" />Emails sent</div><div className="n">{n((r) => r.channel === "email" && r.kind !== "scheduled")}</div>
          <div className="sub">to {docs.filter((o) => o.emailed).length} leads</div></a>
        <a className={`tile ${f === "scheduled" ? "on" : ""}`} href="?show=scheduled"><div className="lab"><span className="dot hold" />Scheduled</div><div className="n">{sched.length}</div>
          <div className="sub">approved, not sent yet</div></a>
        <a className={`tile ${f === "replied" ? "on" : ""}`} href="?show=replied"><div className="lab"><span className="dot replied" />Replies received</div><div className="n">{ev("reply_in")}</div></a>
        <a className={`tile ${f === "bounced" ? "on" : ""}`} href="?show=bounced"><div className="lab"><span className="dot bounced" />Bounced</div><div className="n">{ev("bounce")}</div></a>
        <div className="tile"><div className="lab">Auto-replies</div><div className="n">{ev("auto_reply")}</div></div>
        <a className={`tile ${f === "linkedin" ? "on" : ""}`} href="?show=linkedin"><div className="lab">LinkedIn invites</div><div className="n">{n((r) => r.kind === "li_invite")}</div>
          <div className="sub">{n((r) => r.status === "accepted")} accepted</div></a>
        <a className={`tile ${f === "followup" ? "on" : ""}`} href="?show=followup"><div className="lab">Follow-up due</div><div className="n">{docs.filter((o) => o.label?.code === "followup_due").length}</div></a>
      </div>
      {s.li_last_check && <p className="muted small">Last LinkedIn accept check: {when(s.li_last_check.time)} — {String(s.li_last_check.detail).replace(/^LinkedIn: /, "")}</p>}

      {sched.length > 0 && f === "all" && <p className="note"><b>Scheduled:</b> {sched.map((r, i) => <span key={i}>{i ? " · " : ""}{r.o.company} at {when(r.time)}</span>)}.
        Each shows “Sent” after the send is logged.</p>}

      <Filters cur={f === "all" ? "all" : `show=${f}`} items={SHOW.map(([v, t]) => [v === "all" ? "all" : `show=${v}`, t])} />
      {rows.length === 0 ? <p className="muted">No message here.</p> : (
        <div className="tbl"><table className="list"><thead><tr><th>Company</th><th>Channel</th><th>To</th><th>When</th><th>Subject</th><th>Status</th><th>Next step</th></tr></thead>
          <tbody>{rows.map((r, i) => (
            <RowLink key={i} href={`/outreach/${enc(r.o._id)}`}>
              <td className="title"><a className="t" href={`/outreach/${enc(r.o._id)}`}>{r.o.company}</a>
                <div className="row" style={{ marginTop: 2 }}>{r.o.stage && <StageBadge s={r.o.stage} />}</div></td>
              <td className="tiny"><span className="ch">{chText(r.channel)}</span><div className="muted tiny-text">{r.what}</div></td>
              <td className="wide small"><ToWho r={r} /></td>
              <td className="tiny small"><When r={r} /></td>
              <td className="small" style={{ minWidth: 160, maxWidth: 260 }}><div className="clamp2" title={r.subject}>{r.subject || <span className="muted">–</span>}</div></td>
              <td className="tiny"><MsgStatus s={r.status} /></td>
              <td className="small muted" style={{ minWidth: 160, maxWidth: 240 }}><div className="clamp2" title={r.o.next_step || r.o.label?.next}>{r.o.next_step || r.o.label?.next || "–"}</div>
                {r.o.next_at && <div className="tiny-text">Follow-up {when(r.o.next_at)}</div>}</td>
            </RowLink>))}</tbody></table></div>)}

      {drafts.length > 0 && f === "all" && <>
        <h2>Drafts with no message sent <span className="muted small">({drafts.length})</span></h2>
        <div className="tbl short"><table className="list"><thead><tr><th>Company</th><th>Email</th><th>Label</th><th>Note</th></tr></thead>
          <tbody>{drafts.map((o) => (
            <RowLink key={o._id} href={`/outreach/${enc(o._id)}`}>
              <td className="title"><a className="t" href={`/outreach/${enc(o._id)}`}>{o.company}</a>{o.stage && <div><StageBadge s={o.stage} /></div>}</td>
              <td className="tiny small"><EmailStatus o={o} /></td>
              <td className="tiny small"><Label l={o.label} /></td>
              <td className="small muted wide"><div className="clamp2">{o.hold || o.next_step || ""}</div></td>
            </RowLink>))}</tbody></table></div>
      </>}
      <p className="muted small" style={{ marginTop: 16 }}>Status: Sent · Replied = they wrote back · Bounced = mail did not arrive · Auto-reply = only a robot answered ·
        Scheduled = approved by the owner, waits for its send time. Follow-up is due 4 working days after our last mail.</p>
    </>
  );
}
