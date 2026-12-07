import { db } from "../../lib/db";
import { when } from "../../lib/fmt";
import RowLink from "../../lib/RowLink";
import { enc } from "../../lib/ui";
import { lastSync } from "../../lib/fresh";
import { outreachLocked, Locked } from "../../lib/outreach";
import { MsgStatus, chText, When, ToWho } from "../../lib/stage";
import { FuStatus, fuGroup, fuWhen } from "../../lib/followups";

export const dynamic = "force-dynamic";

// Owner 7 Dec: clean Outreach page in plain words: 4 big numbers, tabs, one clear table.
const rowsOf = (o) => (o.outbound?.length ? o.outbound : (o.sent || []).filter((s) => s.result === "sent").map((s) => ({
  channel: "email", kind: s.kind === "reply" ? "reply_out" : "email_sent", what: s.kind === "reply" ? "Our reply" : "Email",
  to: s.to, to_type: s.to_type, subject: s.subject, status: o.email_status === "bounced" ? "bounced" : "sent",
  time: String(s.time).slice(0, 19) + "+05:30" })));
const TABS = [["sent", "Sent"], ["scheduled", "Waiting to send"], ["replied", "Replies"], ["bounced", "Bounced"], ["auto", "Automatic answers"],
  ["linkedin", "LinkedIn"], ["fu", "Follow-ups"]];
const FU_ORDER = { draft: 0, error: 1, approved: 2, scheduled: 3, upcoming: 4, sent: 5, stopped: 6 };

function Kpi({ href, label, n, sub, tone }) {
  return <a className={`kpi ${tone || ""}`} href={href}><span className="kl">{label}</span><span className="kn">{n}</span>{sub && <span className="ks">{sub}</span>}</a>;
}

export default async function Outreach({ searchParams }) {
  if (outreachLocked()) return <Locked />;
  const sp = (await searchParams) || {};
  const f = TABS.some(([v]) => v === sp.show) ? sp.show : "sent";
  const d = await db();
  const [docs, s] = await Promise.all([
    d.collection("outreach").find({}, { projection: { body_html: 0, body_text: 0, messages: 0, "outbound.body_text": 0, "followups.body_text": 0, "followups.lint": 0 } }).sort({ order: 1 }).toArray(),
    lastSync()]);
  const t = (r) => Date.parse(r.time || "") || 0;
  const msgs = docs.flatMap((o) => rowsOf(o).map((r) => ({ ...r, o })));
  const sent = msgs.filter((r) => r.channel === "email" && !["scheduled", "not sent (time passed)"].includes(r.status)).sort((a, b) => t(b) - t(a));
  const sched = msgs.filter((r) => r.status === "scheduled").sort((a, b) => t(a) - t(b));
  const replied = msgs.filter((r) => r.status === "replied");
  const bounced = msgs.filter((r) => r.status === "bounced");
  const li = msgs.filter((r) => r.channel === "linkedin").sort((a, b) => t(b) - t(a));
  const autos = docs.flatMap((o) => (o.inbound || []).filter((x) => x.kind === "auto_reply").map((x) => ({ ...x, o }))).sort((a, b) => t(b) - t(a));
  const fus = docs.flatMap((o) => (o.followups || []).map((x) => ({ ...x, o })))
    .sort((a, b) => (FU_ORDER[a.status] ?? 9) - (FU_ORDER[b.status] ?? 9));
  const rows = { sent, scheduled: sched, replied, bounced, linkedin: li }[f] || [];
  const open = (o) => (o.lead_key ? `/leads/${enc(o.lead_key)}` : `/outreach/${enc(o._id)}`);
  const companies = new Set(sent.map((r) => r.o._id)).size;
  return (
    <>
      <div className="pagehead"><div><h1>Outreach</h1>
        <p className="intro">Every message we sent or will send. Times are India time (IST). Last update {when(s.outreach_at || s.at) || "unknown"}.</p></div></div>

      <div className="kpis">
        <Kpi href="?show=sent" label="Emails sent" n={sent.length} sub={`to ${companies} companies`} />
        <Kpi href="?show=scheduled" label="Waiting to send" n={sched.length} sub={sched[0] ? `next ${when(sched[0].time)}` : "nothing waiting"} />
        <Kpi href="?show=replied" label="Replies" n={replied.length} sub="real answers" tone={replied.length ? "good" : ""} />
        <Kpi href="?show=bounced" label="Bounced" n={bounced.length} sub="email did not arrive" tone={bounced.length ? "attn" : ""} />
      </div>

      <nav className="tabs" style={{ marginTop: 18 }}>{TABS.map(([v, l]) => {
        const c = { sent: sent.length, scheduled: sched.length, replied: replied.length, bounced: bounced.length, auto: autos.length, linkedin: li.length, fu: fus.filter((x) => fuGroup(x.status) === "wait").length }[v];
        return <a key={v} className={f === v ? "on" : ""} href={`?show=${v}`}>{l} <span className="c">{c}</span></a>; })}</nav>

      {f === "auto" ? (autos.length === 0 ? <p className="muted">No automatic answer yet.</p> : (
        <div className="tbl"><table className="list"><thead><tr><th>Company</th><th>From</th><th>When</th><th>What it says</th><th></th></tr></thead>
          <tbody>{autos.map((x, i) => (
            <RowLink key={i} href={open(x.o)}>
              <td className="title"><a className="t" href={open(x.o)}>{x.o.company}</a></td><td className="small">{x.to || "–"}</td>
              <td className="tiny small"><When r={x} /></td>
              <td className="small" style={{ minWidth: 220, maxWidth: 420 }}><div className="clamp2">{x.subject ? <b>{x.subject}. </b> : null}{x.body_text || x.detail || "–"}</div></td>
              <td className="open"><a className="btn sm" href={open(x.o)}>Open →</a></td></RowLink>))}</tbody></table></div>))
      : f === "fu" ? (fus.length === 0 ? <p className="muted">No follow-up yet.</p> : (
        <div className="tbl"><table className="list"><thead><tr><th>Company</th><th>Follow-up</th><th>Status</th><th>When</th><th>Subject</th><th></th></tr></thead>
          <tbody>{fus.map((x, i) => (
            <RowLink key={i} href={open(x.o)}>
              <td className="title"><a className="t" href={open(x.o)}>{x.o.company}</a>{x.to && <div className="muted tiny-text ell">{x.to}</div>}</td>
              <td className="tiny small">No. {x.n}</td><td className="small"><FuStatus f={x} /></td>
              <td className="small">{fuWhen(x) || <span className="muted">–</span>}</td>
              <td className="small" style={{ maxWidth: 260 }}><div className="clamp2">{x.subject || "–"}</div></td>
              <td className="open"><a className="btn sm" href={open(x.o)}>Open →</a></td></RowLink>))}</tbody></table></div>))
      : rows.length === 0 ? <p className="muted">Nothing here yet.</p> : (
        <div className="tbl"><table className="list"><thead><tr><th>Company</th><th>Sent to</th><th>When</th><th>Subject</th><th>Status</th><th>Next step</th><th></th></tr></thead>
          <tbody>{rows.map((r, i) => (
            <RowLink key={i} href={open(r.o)}>
              <td className="title"><a className="t" href={open(r.o)}>{r.o.company}</a><div className="muted tiny-text">{chText(r.channel)}</div></td>
              <td className="small"><ToWho r={r} /></td>
              <td className="tiny small"><When r={r} /></td>
              <td className="small" style={{ minWidth: 160, maxWidth: 280 }}><div className="clamp2" title={r.subject}>{r.subject || <span className="muted">–</span>}</div></td>
              <td className="tiny"><MsgStatus s={r.status} /></td>
              <td className="small" style={{ minWidth: 160, maxWidth: 260 }}><div className="clamp2"><b>{r.o.next_step || r.o.label?.next || "–"}</b></div></td>
              <td className="open"><a className="btn sm" href={open(r.o)}>Open →</a></td></RowLink>))}</tbody></table></div>)}

      <p className="muted small" style={{ marginTop: 14 }}>Sent = delivered to their server · Replied = they wrote back · Bounced = the address does not work ·
        Automatic answer = only a robot answered · Waiting to send = approved, goes out in their morning (7:30–10:00 their time, Monday–Friday).</p>
    </>
  );
}
