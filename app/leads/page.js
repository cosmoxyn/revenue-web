import { db } from "../../lib/db";
import { plat, day, Tier, Filters } from "../../lib/fmt";
import RowLink from "../../lib/RowLink";
import { enc } from "../../lib/ui";
import { Label } from "../../lib/outreach";

export const dynamic = "force-dynamic";
const ICON = { Email: "📧", Phone: "📞", Person: "👤", LinkedIn: "in", "Contact form": "📝", Website: "🌐" };
const link = (k, v) => (/^https?:\/\//.test(v) ? <a href={v} target="_blank" rel="noreferrer">{k === "Website" ? v.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "") : k}</a>
  : k === "Email" ? <a href={`mailto:${v}`}>{v}</a> : v);

export default async function Leads({ searchParams }) {
  const sp = await searchParams;
  const f = sp?.show || "all";
  const q = f === "sent" ? { sent: { $nin: [null, "", false] } } : f === "held" ? { needs_human: { $nin: [null, ""] } }
    : f === "new" ? { sent: { $in: [null, "", false] }, needs_human: { $in: [null, ""] } } : {};
  const d = await db();
  // Newest first by the day the lead agent first saw the company (not the oldest post's date).
  const [rows, out] = await Promise.all([
    d.collection("leads").aggregate([{ $match: q }, { $set: { first_seen: { $ifNull: ["$detail.first_seen", "$first_seen"] } } },
      { $project: { detail: 0 } }, { $sort: { first_seen: -1, found: -1 } }]).toArray(),
    d.collection("outreach").find({}, { projection: { label: 1 } }).toArray(),
  ]);
  const label = Object.fromEntries(out.map((o) => [o._id, o.label]));
  return (
    <>
      <h1>Leads ({rows.length})</h1>
      <p className="muted small">Click a row to see the full lead: facts with proof, posts, scores.</p>
      <Filters cur={`show=${f}`} items={[["show=all", "All"], ["show=sent", "Sent"], ["show=new", "Not sent"], ["show=held", "Held for a check"]]} />
      <div className="wrap"><table className="list"><thead><tr><th>Tier</th><th>Outreach</th><th>Company</th><th>What they need</th><th>Contact</th><th>Place</th><th>Found</th><th>Status</th></tr></thead>
        <tbody>{rows.map((l) => (
          <RowLink key={l._id} href={`/leads/${enc(l._id)}`}>
            <td className="tiny"><Tier t={l.tier_override || l.tier} /></td>
            <td className="small tiny">{label[l._id] ? <Label l={label[l._id]} /> : <span className="muted">–</span>}</td>
            <td className="title"><a className="t" href={`/leads/${enc(l._id)}`}>{l.name}</a><div className="muted small">{(l.platforms || []).map(plat).join(", ")} · quality {l.quality ?? "–"}</div></td>
            <td style={{ maxWidth: 340 }}>{l.need}</td>
            <td className="small">{(l.contact || []).map((c, i) => <div key={i}>{ICON[c.kind] || "•"} {link(c.kind, c.value)}</div>)}</td>
            <td className="small tiny">{l.location}</td>
            <td className="small tiny">{day(l.first_seen || l.found)}</td>
            <td className="small">{l.needs_human ? <><span className="tag mid">Held</span><div className="muted">{String(l.needs_human).slice(0, 120)}</div></> : l.sent ? <span className="tag ok">Sent {day(l.sent)}</span> : <span className="tag low">Not sent</span>}</td>
          </RowLink>))}</tbody></table></div>
    </>
  );
}
