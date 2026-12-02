import { db } from "../../lib/db";
import { when, Tier, Filters } from "../../lib/fmt";
import RowLink from "../../lib/RowLink";
import { enc } from "../../lib/ui";
import { lastSync } from "../../lib/fresh";
import { outreachLocked, Locked, channels, personText, EmailStatus, LiTag, istTime, Label, LABEL_ORDER } from "../../lib/outreach";

export const dynamic = "force-dynamic";

export default async function Outreach({ searchParams }) {
  if (outreachLocked()) return <Locked />;
  const f = (await searchParams)?.show || "all";
  const d = await db();
  const [all, s] = await Promise.all([
    d.collection("outreach").find({}, { projection: { body_html: 0, body_text: 0 } }).sort({ order: 1 }).toArray(),
    lastSync(),
  ]);
  const code = (o) => o.label?.code || "none";
  const rows = all.filter((o) => f === "all" || (f === "sent" ? o.emailed
    : f === "held" ? o.email_status === "held" : f === "draft" ? ["draft", "error"].includes(o.email_status)
    : f === "linkedin" ? (o.linkedin || []).length > 0 : f.startsWith("label-") ? code(o) === f.slice(6) : true))
    .sort((a, b) => LABEL_ORDER.indexOf(code(a)) - LABEL_ORDER.indexOf(code(b)) || a.order - b.order);
  const n = (s) => all.filter((o) => o.email_status === s).length;
  const ev = (k) => all.reduce((a, o) => a + (o.events || []).filter((e) => e.kind === k).length, 0);
  const msgs = all.reduce((a, o) => a + (o.messages?.length || 0), 0);
  const li = (st) => all.filter((o) => (o.linkedin || []).some((r) => r.state === st)).length;
  const byLabel = LABEL_ORDER.map((c) => [c, all.filter((o) => code(o) === c)]).filter(([, l]) => l.length);
  return (
    <>
      <h1>Outreach ({rows.length})</h1>
      <p className="muted small">Each lead we wrote to: smart label, channels, and what happened. Last outreach copy from the Mac: {when(s.outreach_at || s.at)}.
        Click a row to see the timeline and the full draft.</p>
      <div className="tiles">
        <div className="tile"><div className="muted small">Leads in outreach</div><div className="n">{all.length}</div></div>
        <div className="tile"><div className="muted small">Leads emailed</div><div className="n">{all.filter((o) => o.emailed).length}</div></div>
        <div className="tile"><div className="muted small">Our replies sent</div><div className="n">{ev("reply_out")}</div></div>
        <div className="tile"><div className="muted small">Replies received</div><div className="n">{ev("reply_in")}</div></div>
        <div className="tile"><div className="muted small">Bounces</div><div className="n">{ev("bounce")}</div></div>
        <div className="tile"><div className="muted small">Email drafts waiting</div><div className="n">{n("draft") + n("error")}</div></div>
        <div className="tile"><div className="muted small">Held</div><div className="n">{n("held")}</div></div>
        <div className="tile"><div className="muted small">LinkedIn invites sent</div><div className="n">{li("invite sent")}</div></div>
        <div className="tile"><div className="muted small">LinkedIn accepted</div><div className="n">{li("accepted")}</div></div>
        <div className="tile"><div className="muted small">LinkedIn / WhatsApp drafts</div><div className="n">{msgs}</div></div>
      </div>
      {s.li_last_check && <p className="muted small">Last LinkedIn accept check: {when(s.li_last_check.time)} — {String(s.li_last_check.detail).replace(/^LinkedIn: /, "")}</p>}
      <Filters cur={`show=${f}`} items={[["show=all", "All"], ...byLabel.map(([c, l]) => [`show=label-${c}`, `${l[0].label?.text || "Not contacted"} (${l.length})`]),
        ["show=sent", "Email sent"], ["show=draft", "Email not sent"], ["show=held", "Held"], ["show=linkedin", "LinkedIn done"]]} />
      <div className="wrap"><table className="list"><thead><tr><th>Label</th><th>Tier</th><th>Company</th><th>Channels</th><th>Email to</th><th>Email</th><th>When sent</th><th>LinkedIn</th><th>Next step</th></tr></thead>
        <tbody>{rows.map((o) => (
          <RowLink key={o._id} href={`/outreach/${enc(o._id)}`}>
            <td className="small tiny"><Label l={o.label} /></td>
            <td className="tiny"><Tier t={o.tier} /></td>
            <td className="title"><a className="t" href={`/outreach/${enc(o._id)}`}>{o.company}</a><div className="muted small">{personText(o.person).slice(0, 70)}</div></td>
            <td className="small muted">{channels(o).join(" · ")}</td>
            <td className="small">{o.to || <span className="muted">–</span>}</td>
            <td className="small tiny"><EmailStatus o={o} />{o.hold && <div className="muted">{o.hold}</div>}</td>
            <td className="small nowrap tiny">{istTime(o.sent_at)}</td>
            <td className="small tiny">{(o.linkedin || []).length ? (() => { const r = o.linkedin[o.linkedin.length - 1];
              return <><LiTag state={r.state} /><div className="muted nowrap">{istTime(r.time)}</div></>; })() : <span className="muted">–</span>}</td>
            <td className="small muted" style={{ maxWidth: 240 }}>{o.label?.next || ""}</td>
          </RowLink>))}</tbody></table></div>
      <p className="muted small">Times are IST. Labels: Hot = reply with interest · Potential client = replied · Follow-up due = no reply 4 working days after our
        last mail · Bounced = mail did not arrive, try the next channel · Not interested = stop. LinkedIn status comes from the LinkedIn log on the Mac.</p>
    </>
  );
}
