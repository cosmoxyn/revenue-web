const PLAT = { upwork: "Upwork", flc: "Freelancer", pph: "PeoplePerHour", guru: "Guru", hn: "Hacker News", himalayas: "Himalayas", jobicy: "Jobicy", remoteok: "Remote OK", remotive: "Remotive", wwr: "We Work Remotely", fts: "UK Find a Tender", ted: "EU TED tenders" };
export const plat = (p) => PLAT[p] || p || "";
export function day(v) {
  if (!v) return "";
  const s = String(v).replace(" ", "T");
  const d = new Date(/Z|[+-]\d\d:?\d\d$/.test(s) ? s : s + "Z");
  if (isNaN(d)) return String(v).slice(0, 10);
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "Asia/Kolkata" });
}
export function when(v) {
  if (!v) return "";
  const s = String(v).replace(" ", "T");
  const d = new Date(/Z|[+-]\d\d:?\d\d$/.test(s) ? s : s + "Z");
  if (isNaN(d)) return String(v);
  return d.toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Kolkata" }) + " IST";
}
export const Tier = ({ t }) => (["A", "B", "C"].includes(t) ? <span className={`tier t${t}`}>{t}</span> : <span className="muted">–</span>);
export const PlatTag = ({ p }) => <span className={`pl ${p || ""}`}>{plat(p)}</span>;
// Filter chips; the chosen one is dark (same as the local app).
export const Filters = ({ items, cur }) => (
  <p className="filters">{items.map(([v, t]) => <a key={v} href={v === "all" ? "?" : `?${v}`} className={v === cur ? "on" : ""}>{t}</a>)}</p>
);
// Text for any value (some fields are objects or lists); never "undefined" / "[object Object]".
export function txt(v) {
  if (v == null) return "";
  if (Array.isArray(v)) return v.map(txt).filter(Boolean).join(", ");
  if (typeof v === "object") return Object.values(v).map(txt).filter(Boolean).join(" · ");
  return String(v);
}
