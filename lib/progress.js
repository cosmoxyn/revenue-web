// Owner 7 Dec: simple tracker: ONE line, 6 steps. Under "Reached out" a bold note says which channel(s) we used
// (and when there was no email). Endings: not checked yet, not a fit, needs a check, bid on the site, no reply,
// not interested, lost, client. Built only from stored facts; call / client / lost are marked in chat (events log).
export const STEPS = ["Found", "Checked", "Reached out", "Replied", "Call", "Client"];

function channelNote(ev, out, replied) {
  const has = (k) => ev.some((e) => e.kind === k);
  const parts = [];
  const mailSent = has("email_sent") || out.some((m) => m.channel === "email" && ["sent", "replied", "bounced", "auto-reply"].includes(m.status));
  const mailSched = out.some((m) => m.channel === "email" && m.status === "scheduled");
  const bounced = has("bounce");
  const resent = bounced && ev.filter((e) => e.kind === "email_sent").length > ev.filter((e) => e.kind === "bounce").length;
  if (mailSent || mailSched) parts.push(bounced && !resent ? (mailSched ? "email (bounced, resend scheduled)" : "email (bounced)") : mailSent ? "email" : "email (scheduled)");
  if (has("li_message")) parts.push("LinkedIn message");
  else if (has("li_accepted")) parts.push("LinkedIn (accepted)");
  else if (has("li_invite")) parts.push("LinkedIn (invite pending)");
  if (ev.some((e) => e.kind === "wa_message" || (e.channel === "whatsapp" && /sent|message/.test(e.kind || "")))) parts.push("WhatsApp");
  if (!parts.length) return "";
  const noMail = !(mailSent || mailSched);
  const fus = ev.filter((e) => e.kind === "follow_up").length;
  const fuText = replied ? (fus ? ` · ${fus} follow-up${fus > 1 ? "s" : ""}` : " · no follow-up needed") : fus ? ` · ${fus} follow-up${fus > 1 ? "s" : ""}` : "";
  return `Via ${parts.join(" + ")}${noMail ? " (no email found)" : ""}${fuText}`;
}

export function progressOf({ lead, outreach }) {
  const l = lead || {}, o = outreach || {}, s = l.stage || "not_researched";
  const ev = o.events || [], out = l.outbound || o.outbound || [];
  const has = (k) => ev.some((e) => e.kind === k);
  const replied = has("reply_in") || s === "replied";
  const note = channelNote(ev, out, replied);
  const reached = Boolean(note);
  const done = [true, s !== "not_researched", reached, replied, has("meeting"), has("won")];
  let at = done.indexOf(false); if (at < 0) at = 5;
  const notes = { 2: note };
  // Owner 7 Dec: what is coming for follow-ups, as a second bold line under "Reached out".
  const dd = (v) => { const x = new Date(/T/.test(String(v)) ? v : String(v || "") + "T12:00:00+05:30");
    return isNaN(x) ? "" : x.toLocaleDateString("en-GB", { weekday: "short", day: "2-digit", month: "short", timeZone: "Asia/Kolkata" }); };
  const fu = (o.followups || []).filter((f) => !["sent"].includes(f.status)).sort((a, b) => (a.n || 0) - (b.n || 0))[0];
  let fuNext = "";
  if (replied && (o.followups || []).length) fuNext = "Follow-ups stopped: they replied";
  else if (fu?.status === "draft" || fu?.status === "error") fuNext = `Follow-up ${fu.n} waiting for your yes`;
  else if (fu?.status === "approved" || fu?.status === "scheduled") fuNext = `Follow-up ${fu.n} scheduled ${dd(fu.send_at || fu.due_date)}`;
  else if (fu?.status === "upcoming") fuNext = `Follow-up ${fu.n} due ${dd(fu.due_date)}`;
  else if (fu?.status === "stopped") fuNext = "Follow-ups stopped";
  if (reached && fuNext) notes.fu = fuNext;
  let end = null;
  if (has("won")) end = { at: 5, tone: "good", text: "Client ✓" };
  else if (has("lost")) end = { at: Math.max(at, 3), tone: "grey", text: "Lost" };
  else if (has("not_interested")) end = { at: 3, tone: "grey", text: "Not interested" };
  else if (s === "not_researched") end = { at: 1, tone: "here", text: "Not checked yet" };
  else if (s === "dropped") { end = { at: 1, tone: "bad", text: "Not a fit" }; notes[1] = String(l.stage_reason || "").slice(0, 70); }
  else if (s === "hold") end = { at: 1, tone: "warn", text: "Needs a check" };
  else if (s === "bid_only") { end = { at: 1, tone: "info", text: "Bid on the site" }; notes[1] = "No direct contact"; }
  else if (reached && !replied && o.label?.code === "no_reply") end = { at: 3, tone: "grey", text: "No reply" };
  return { done, at: end ? end.at : at, end, notes };
}

export function Progress({ p, next, mini }) {
  const { done, at, end, notes } = p;
  const cls = (i) => (end && i === end.at ? end.tone : done[i] && (!end || i < end.at) ? "done" : !end && i === at ? "here" : "");
  if (mini) return (
    <span className="pdots" title={end ? end.text : `Next: ${STEPS[at]}`}>{STEPS.map((_, i) => <span key={i} className={`pd ${cls(i)}`} />)}</span>);
  return (
    <div className="ptrack">
      <ol>{STEPS.map((t, i) => { const c = cls(i);
        return <li key={t} className={c}><span className="pdot">{c === "done" || c === "good" ? "✓" : i + 1}</span>
          <span className="pl">{end && i === end.at ? end.text : t}</span>{notes[i] && <span className="pn">{notes[i]}</span>}
          {i === 2 && notes.fu && <span className="pn fu">{notes.fu}</span>}</li>; })}</ol>
      {next && <div className="pnext"><b>Next step:</b> {next}</div>}
    </div>
  );
}
