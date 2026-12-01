const PLAT = { upwork: "Upwork", flc: "Freelancer", pph: "PeoplePerHour", guru: "Guru", hn: "Hacker News" };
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
export const Tier = ({ t }) => (t ? <span className={`tier t${t}`}>{t}</span> : <span className="muted">–</span>);
