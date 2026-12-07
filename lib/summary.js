// Owner 7 Dec: one plain summary of everything about a lead: what happened, what the AI decided and why,
// what is wrong or missing, and the next step. Built only from stored facts (no AI call, nothing invented).
const VERDICT = { email: "email them", bid_only: "bid on the platform only", linkedin_only: "LinkedIn only",
  whatsapp_only: "WhatsApp only", hold: "hold for a person", drop: "drop" };
const d = (s) => { const x = new Date(/T/.test(String(s)) ? s : String(s || "").replace(" ", "T") + "Z");
  return isNaN(x) ? "" : x.toLocaleDateString("en-GB", { day: "2-digit", month: "short" }); };
const cut = (s, n = 220) => { const v = String(s || "").replace(/\s+/g, " ").trim(); return v.length > n ? v.slice(0, n - 1) + "…" : v; };

export function buildSummary({ lead, outreach, platform }) {
  const l = lead || {}, r = l.research || null, ev = outreach?.events || [];
  const done = [], wrong = [];
  done.push(`Found on ${platform || "a platform"}${l.found ? " on " + d(l.found) : ""}${l.need ? ": " + cut(l.need, 160) : "."}`);
  if (r?.verdict) done.push(`Research decided: ${VERDICT[r.verdict] || r.verdict}. Why: ${cut(r.reason)}`);
  else wrong.push("Not researched yet.");
  if (r?.to) done.push(`Contact chosen: ${r.to}${r.to_type ? ` (${String(r.to_type).replace(/_/g, " ")})` : ""}${r.person ? ", " + cut(r.person, 60) : ""}.`);
  const sent = ev.filter((e) => e.kind === "email_sent"), bounces = ev.filter((e) => e.kind === "bounce"),
    replies = ev.filter((e) => e.kind === "reply_in"), autos = ev.filter((e) => e.kind === "auto_reply"),
    li = ev.filter((e) => /^li_/.test(e.kind || ""));
  if (sent.length) done.push(`Emailed ${sent.length} time${sent.length > 1 ? "s" : ""} (${sent.map((e) => `${d(e.time)} to ${e.to}`).join("; ")}).`);
  if (replies.length) done.push(`They replied ${replies.length} time${replies.length > 1 ? "s" : ""} (last ${d(replies[replies.length - 1].time)}).`);
  if (autos.length) done.push(`Auto-reply received ${d(autos[autos.length - 1].time)} (not a real answer).`);
  if (li.length) done.push(`LinkedIn: ${li.map((e) => e.kind.replace("li_", "")).join(", ")}.`);
  if (bounces.length) wrong.push(`Email bounced: ${bounces.map((e) => e.to).join(", ")}${l.stage === "bounced" ? " — looking for another contact." : "."}`);
  if (/post text is missing|description blank/i.test(r?.reason || "")) wrong.push("The post text was missing when the research ran, so the AI judged from the summary only.");
  if (r?.to && /^(info|support|contact|hello|sales|admin|customerservice|print|privacy|hr)@/i.test(r.to)) wrong.push(`The contact is a shared inbox (${r.to}), not a person: replies are less likely.`);
  if (l.stage === "hold") wrong.push(`On hold: ${cut(l.stage_reason)}`);
  if (sent.length && !replies.length && !bounces.length) wrong.push("No reply yet.");
  return { done, wrong, next: l.next_step || "" };
}

export function Summary({ s }) {
  return (
    <section className="card">
      <div className="sec-h" style={{ marginTop: 0 }}>What happened</div>
      <ul style={{ margin: "4px 0 0 18px", padding: 0 }}>{s.done.map((x, i) => <li key={i}>{x}</li>)}</ul>
      {s.wrong.length > 0 && <><div className="sec-h">What is wrong or missing</div>
        <ul style={{ margin: "4px 0 0 18px", padding: 0 }}>{s.wrong.map((x, i) => <li key={i} className="warn">{x}</li>)}</ul></>}
      {s.next && <><div className="sec-h">Next step</div><p style={{ margin: 0 }}><b>{s.next}</b></p></>}
      <p className="muted small" style={{ marginBottom: 0 }}>Built from our stored data (research file, emails, replies, LinkedIn log). Nothing is guessed.</p>
    </section>
  );
}
