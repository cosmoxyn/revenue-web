import { db } from "../../lib/db";
import { plat, day, Tier } from "../../lib/fmt";

export const dynamic = "force-dynamic";
const ICON = { Email: "📧", Phone: "📞", Person: "👤", LinkedIn: "in", "Contact form": "📝", Website: "🌐" };
const link = (k, v) => (/^https?:\/\//.test(v) ? <a href={v} target="_blank" rel="noreferrer">{k === "Website" ? v.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "") : k}</a>
  : k === "Email" ? <a href={`mailto:${v}`}>{v}</a> : v);

export default async function Leads({ searchParams }) {
  const sp = await searchParams;
  const f = sp?.show || "all";
  const q = f === "sent" ? { sent: { $nin: [null, "", false] } } : f === "held" ? { needs_human: { $nin: [null, ""] } }
    : f === "new" ? { sent: { $in: [null, "", false] }, needs_human: { $in: [null, ""] } } : {};
  const rows = await (await db()).collection("leads").find(q).sort({ found: -1 }).toArray();
  return (
    <>
      <h1>Leads ({rows.length})</h1>
      <p className="filters"><a href="?show=all">All</a><a href="?show=sent">Sent</a><a href="?show=new">Not sent</a><a href="?show=held">Held for a check</a></p>
      <div className="wrap"><table><thead><tr><th>Tier</th><th>Company</th><th>What they need</th><th>Contact</th><th>Place</th><th>Posted</th><th>Status</th></tr></thead>
        <tbody>{rows.map((l) => (
          <tr key={l._id}>
            <td><Tier t={l.tier_override || l.tier} /></td>
            <td><b>{l.name}</b><div className="muted small">{(l.platforms || []).map(plat).join(", ")} · quality {l.quality ?? "–"}</div></td>
            <td style={{ maxWidth: 340 }}>{l.need}</td>
            <td className="small">{(l.contact || []).map((c, i) => <div key={i}>{ICON[c.kind] || "•"} {link(c.kind, c.value)}</div>)}</td>
            <td className="small">{l.location}</td>
            <td className="small">{day(l.posted)}</td>
            <td className="small">{l.needs_human ? <span className="warn">⚠️ held: {String(l.needs_human).slice(0, 120)}</span> : l.sent ? `Sent ${day(l.sent)}` : "Not sent"}</td>
          </tr>))}</tbody></table></div>
    </>
  );
}
