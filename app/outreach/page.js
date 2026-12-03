import { db } from "../../lib/db";
import { when, Filters } from "../../lib/fmt";
import RowLink from "../../lib/RowLink";
import { enc } from "../../lib/ui";
import { lastSync } from "../../lib/fresh";
import { outreachLocked, Locked, EmailStatus, Label } from "../../lib/outreach";
import { StageBadge, MsgStatus, chText, When, ToWho } from "../../lib/stage";
import { FuStatus, fuGroup, fuWhen } from "../../lib/followups";

export const dynamic = "force-dynamic";

// Old docs (before 2 Dec) have no outbound[]: make the rows from the mail log.
const rowsOf = (o) => (o.outbound?.length ? o.outbound : (o.sent || []).filter((s) => s.result === "sent").map((s) => ({
  channel: "email", kind: s.kind === "reply" ? "reply_out" : "email_sent", what: s.kind === "reply" ? "Our reply sent" : "Email sent",
  to: s.to, to_type: s.to_type, subject: s.subject, status: o.email_status === "bounced" ? "bounced" : "sent",
  time: String(s.time).slice(0, 19) + "+05:30" })));

const SHOW = [["all", "All messages"], ["scheduled", "Scheduled"], ["email", "Email"], ["linkedin", "LinkedIn"],
  ["replied", "Replied"], ["bounced", "Bounced"], ["auto", "Auto-replies"], ["followup", "Follow-up due"], ["fu", "Follow-ups"]];
// Follow-up order: needs a yes first, then approved by send time, then not due yet, sent, stopped.
const FU_ORDER = { draft: 0, error: 1, approved: 2, scheduled: 3, upcoming: 4, sent: 5, stopped: 6 };
const fuTime = (f) => f.status === "scheduled" ? f.send_at : f.status === "sent" ? f.sent_at : f.due_date || "";

export default async function Outreach({ searchParams }) {
  if (outreachLocked()) return <Locked />;
  const sp = (await searchParams) || {};
  const f = SHOW.some(([v]) => v === sp.show) ? sp.show : "all";
  const d = await db();
  const [docs, s] = await Promise.all([
    d.collection("outreach").find({}, { projection: { body_html: 0, body_text: 0, messages: 0, "outbound.body_text": 0, "followups.body_text": 0, "followups.lint": 0 } }).sort({ order: 1 }).toArray(),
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
  const fus = docs.flatMap((o) => (o.followups || []).map((x) => ({ ...x, o })))
    .sort((a, b) => (FU_ORDER[a.status] ?? 9) - (FU_ORDER[b.status] ?? 9) || String(fuTime(a)).localeCompare(String(fuTime(b))));
  const fn = (g) => fus.filter((x) => fuGroup(x.status) === g).length;
  const ev = (k) => docs.reduce((a, o) => a + (o.events || []).filter((e) => e.kind === k).length, 0);
  // Auto-replies: one row per robot answer (the full text is on the company page).
  const autos = docs.flatMap((o) => (o.inbound || []).filter((x) => x.kind === "auto_reply").map((x) => ({ ...x, o })))
    .sort((a, b) => t(b) - t(a));
  const autoNames = [...new Set(autos.map((x) => x.o.company))];
  const openHref = (o) => o.lead_key ? `/leads/${enc(o.lead_key)}` : `/outreach/${enc(o._id)}`;
  return (
    <>
      <h1>Outreach</h1>
      <p className="intro">Every message we sent or scheduled: channel, to whom, when, subject and status. Times are IST; “their time” shows the
        client&apos;s local time when we know the time zone. Outreach copied from the Mac: {when(s.outreach_at || s.at) || "unknown"}.</p>
      <div className="tiles">
        <a className="tile" href="?show=email"><div className="lab"><span className="dot contacted" />Emails sent</div><div className="n">{n((r) => r.channel === "email" && r.kind !== "scheduled")}</div>
          <div className="sub">to {docs.filter((o) => o.emailed).length} companies</div></a>
        <a className={`tile ${f === "scheduled" ? "on" : ""}`} href="?show=scheduled"><div className="lab"><span className="dot scheduled" />Scheduled</div><div className="n">{sched.length}</div>
          <div className="sub">approved, not sent yet</div></a>
        <a className={`tile ${f === "replied" ? "on" : ""}`} href="?show=replied"><div className="lab"><span className="dot replied" />Replies received</div><div className="n">{ev("reply_in")}</div></a>
        <a className={`tile ${f === "bounced" ? "on" : ""}`} href="?show=bounced"><div className="lab"><span className="dot bounced" />Bounced</div><div className="n">{ev("bounce")}</div></a>
        <a className={`tile ${f === "auto" ? "on" : ""}`} href="?show=auto"><div className="lab">Auto-replies</div><div className="n">{autos.length}</div>
          <div className="sub clamp2" title={autoNames.join(", ")}>{autoNames.join(", ") || "none"}</div></a>
        <a className={`tile ${f === "linkedin" ? "on" : ""}`} href="?show=linkedin"><div className="lab">LinkedIn invites</div><div className="n">{n((r) => r.kind === "li_invite")}</div>
          <div className="sub">{n((r) => r.status === "accepted")} accepted</div></a>
        <a className={`tile ${f === "followup" ? "on" : ""}`} href="?show=followup"><div className="lab"><span className="dot followup" />Follow-up due</div><div className="n">{docs.filter((o) => o.label?.code === "followup_due").length}</div></a>
        <a className={`tile ${f === "fu" ? "on" : ""}`} href="?show=fu"><div className="lab"><span className="dot hold" />Follow-ups</div><div className="n">{fn("wait")}</div>
          <div className="sub">wait for yes · {fn("sched")} scheduled · {fn("sent")} sent</div></a>
      </div>
      {s.li_last_check && <p className="muted small">Last LinkedIn accept check: {when(s.li_last_check.time)} — {String(s.li_last_check.detail).replace(/^LinkedIn: /, "")}</p>}

      {sched.length > 0 && f === "all" && <p className="note"><b>Scheduled:</b> {sched.map((r, i) => <span key={i}>{i ? " · " : ""}{r.o.company} at {when(r.time)}</span>)}.
        Each shows “Sent” after the send is logged.</p>}

      <Filters cur={f === "all" ? "all" : `show=${f}`} items={SHOW.map(([v, t]) => [v === "all" ? "all" : `show=${v}`, t])} />
      {f === "auto" ? (autos.length === 0 ? <p className="muted">No automatic answer yet.</p> : (
        <div className="tbl"><table className="list"><thead><tr><th>Company</th><th>From</th><th>When</th><th>What it says</th><th></th></tr></thead>
          <tbody>{autos.map((x, i) => (
            <RowLink key={i} href={openHref(x.o)}>
              <td className="title"><a className="t" href={openHref(x.o)}>{x.o.company}</a></td>
              <td className="small">{x.to || "–"}</td>
              <td className="tiny small"><When r={x} /></td>
              <td className="small" style={{ minWidth: 200, maxWidth: 380 }}><div className="clamp2">{x.subject ? <b>{x.subject}. </b> : null}{x.body_text || x.detail || "–"}</div></td>
              <td className="open"><a className="btn sm" href={openHref(x.o)}>Open →</a></td>
            </RowLink>))}</tbody></table></div>))
      : f === "fu" ? (fus.length === 0 ? <p className="muted">No follow-up yet. The Mac writes the drafts at 08:00 IST on working days.</p> : (
        <div className="tbl"><table className="list"><thead><tr><th>Company</th><th>#</th><th>Status</th><th>Due or send time</th><th>Subject</th><th></th></tr></thead>
          <tbody>{fus.map((x, i) => { const href = x.o.lead_key ? `/leads/${enc(x.o.lead_key)}` : `/outreach/${enc(x.o._id)}`;
            return (
              <RowLink key={i} href={href}>
                <td className="title"><a className="t" href={href}>{x.o.company}</a>{x.to && <div className="muted tiny-text ell" title={x.to}>{x.to}</div>}</td>
                <td className="tiny small nowrap" data-l="Follow-up">{x.n}</td>
                <td className="small" style={{ minWidth: 180, maxWidth: 300 }}><FuStatus f={x} /><div className="tiny-text">{x.status_text}</div></td>
                <td className="small" style={{ minWidth: 150 }}>{fuWhen(x) || <span className="muted">–</span>}</td>
                <td className="small" style={{ minWidth: 160, maxWidth: 260 }}><div className="clamp2" title={x.subject}>{x.subject || <span className="muted">–</span>}</div></td>
                <td className="open"><a className="btn sm" href={href}>Open →</a></td>
              </RowLink>); })}</tbody></table></div>))
      : rows.length === 0 ? <p className="muted">No message here.</p> : (
        <div className="tbl"><table className="list"><thead><tr><th>Company</th><th>Channel</th><th>To</th><th>When</th><th>Subject</th><th>Status</th><th>Next step</th><th></th></tr></thead>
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
              <td className="open"><a className="btn sm" href={`/outreach/${enc(r.o._id)}`}>Open →</a></td>
            </RowLink>))}</tbody></table></div>)}

      {drafts.length > 0 && f === "all" && <>
        <h2>Drafts with no message sent <span className="muted small">({drafts.length})</span></h2>
        <div className="tbl short"><table className="list"><thead><tr><th>Company</th><th>Email</th><th>Label</th><th>Note</th><th></th></tr></thead>
          <tbody>{drafts.map((o) => (
            <RowLink key={o._id} href={`/outreach/${enc(o._id)}`}>
              <td className="title"><a className="t" href={`/outreach/${enc(o._id)}`}>{o.company}</a>{o.stage && <div><StageBadge s={o.stage} /></div>}</td>
              <td className="tiny small"><EmailStatus o={o} /></td>
              <td className="tiny small"><Label l={o.label} /></td>
              <td className="small muted wide"><div className="clamp2">{o.hold || o.next_step || ""}</div></td>
              <td className="open"><a className="btn sm" href={`/outreach/${enc(o._id)}`}>Open →</a></td>
            </RowLink>))}</tbody></table></div>
      </>}
      <p className="muted small" style={{ marginTop: 16 }}>Status: Sent · Replied = they wrote back · Bounced = mail did not arrive · Auto-reply = only a robot answered ·
        Scheduled = approved by the owner, waits for its send time. Follow-ups: number 1 is due 2 working days (48 h) after the first email,
        number 2 is due 3 working days later, maximum 2; a reply or a bounce stops them; each one needs the owner&apos;s yes.</p>
    </>
  );
}
