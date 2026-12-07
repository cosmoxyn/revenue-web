import { db } from "../../lib/db";
import { day, PlatTag } from "../../lib/fmt";
import RowLink from "../../lib/RowLink";
import { enc } from "../../lib/ui";

export const dynamic = "force-dynamic";

// Owner 7 Dec: same filter system as Leads: tabs (match) + simple drop-downs (budget type, budget size, competition,
// client country, day found). Filters are a GET form, so a filtered view can be shared.
const money = (b) => { const m = String(b || "").replace(/,/g, "").match(/\$\s*([\d.]+)\s*(k)?(?:\s*[-–]\s*\$?\s*([\d.]+)\s*(k)?)?/i);
  if (!m) return null; const a = +m[1] * (m[2] ? 1000 : 1), z = m[3] ? +m[3] * (m[4] ? 1000 : 1) : a; return Math.max(a, z); };
const kindOf = (b) => (/hour/i.test(b || "") ? "hourly" : /fixed/i.test(b || "") ? "fixed" : "unknown");
const sizeOf = (b) => { const v = money(b); if (v == null) return "unknown"; if (kindOf(b) === "hourly") return v >= 50 ? "high" : v >= 25 ? "mid" : "low";
  return v >= 5000 ? "high" : v >= 1000 ? "mid" : "low"; };
const SIZE = [["low", "Small (under $1k fixed / under $25 an hour)"], ["mid", "Medium ($1k–5k fixed / $25–50 an hour)"], ["high", "Large ($5k+ fixed / $50+ an hour)"], ["unknown", "Not given"]];
const PROPS = [["few", "Under 10 proposals"], ["some", "10–20 proposals"], ["many", "20+ proposals"]];
const propsOf = (p) => { const n = parseInt((String(p || "").match(/\d+/) || [])[0], 10); return isNaN(n) ? "" : n < 10 ? "few" : n < 20 ? "some" : "many"; };

export default async function Bids({ searchParams }) {
  const sp = (await searchParams) || {};
  const all = (await (await db()).collection("bids").find({}).sort({ found: -1 }).toArray())
    .map((b) => ({ ...b, fitN: parseInt(b.fit, 10) || 0, bk: kindOf(b.budget), bs: sizeOf(b.budget), pr: propsOf(b.proposals),
      ctry: String(b.country || "").split(",")[0].trim(), fday: String(b.found || "").slice(0, 10) }));
  const match = ["10", "9", "8"].includes(sp.match) ? sp.match : "all";
  const f = { kind: sp.kind || "", size: sp.size || "", props: sp.props || "", country: sp.country || "", found: sp.found || "" };
  const pass = (b, skip) => (skip === "match" || match === "all" || (match === "8" ? b.fitN <= 8 : String(b.fitN) === match))
    && (skip === "kind" || !f.kind || b.bk === f.kind) && (skip === "size" || !f.size || b.bs === f.size)
    && (skip === "props" || !f.props || b.pr === f.props) && (skip === "country" || !f.country || b.ctry === f.country)
    && (skip === "found" || !f.found || b.fday === f.found);
  const rows = all.filter((b) => pass(b));
  const n = (skip, test) => all.filter((b) => pass(b, skip) && test(b)).length;
  const q = (o) => { const p = { match, ...f, ...o }; const s = Object.entries(p).filter(([k, v]) => v && !(k === "match" && v === "all")).map(([k, v]) => `${k}=${enc(v)}`).join("&"); return s ? `?${s}` : "?"; };
  const countries = Object.entries(all.reduce((a, b) => (b.ctry ? ((a[b.ctry] = (a[b.ctry] || 0) + 1), a) : a), {})).sort((a, b) => b[1] - a[1]).slice(0, 20);
  const days = [...new Set(all.map((b) => b.fday).filter(Boolean))].sort().reverse().slice(0, 14);
  return (
    <>
      <div className="pagehead"><div><h1>Bids <span className="count">({all.length})</span></h1>
        <p className="intro">Good projects where we cannot contact the client directly, so the team sends a proposal on the site. Pick a tab, filter if you want, then click a row to read the full post.</p></div></div>

      <nav className="tabs">
        {[["all", "All"], ["10", "Best match (10/10)"], ["9", "Strong match (9/10)"], ["8", "Good match (8/10 or less)"]].map(([c, t]) => (
          <a key={c} className={match === c ? "on" : ""} href={q({ match: c })}>{t} <span className="c">{n("match", (b) => c === "all" ? true : c === "8" ? b.fitN <= 8 : String(b.fitN) === c)}</span></a>))}
      </nav>
      <form className="toolbar" method="get">
        <input type="hidden" name="match" value={match} />
        <label>Budget type <select name="kind" defaultValue={f.kind}><option value="">Any</option>
          {[["fixed", "Fixed price"], ["hourly", "Hourly"], ["unknown", "Not given"]].map(([c, t]) => <option key={c} value={c}>{t} ({n("kind", (b) => b.bk === c)})</option>)}</select></label>
        <label>Budget size <select name="size" defaultValue={f.size}><option value="">Any</option>
          {SIZE.map(([c, t]) => <option key={c} value={c}>{t} ({n("size", (b) => b.bs === c)})</option>)}</select></label>
        <label>Competition <select name="props" defaultValue={f.props}><option value="">Any</option>
          {PROPS.map(([c, t]) => <option key={c} value={c}>{t} ({n("props", (b) => b.pr === c)})</option>)}</select></label>
        <label>Client country <select name="country" defaultValue={f.country}><option value="">Any</option>
          {countries.map(([c]) => <option key={c} value={c}>{c} ({n("country", (b) => b.ctry === c)})</option>)}</select></label>
        <label>Day found <select name="found" defaultValue={f.found}><option value="">Any day</option>
          {days.map((x) => <option key={x} value={x}>{day(x)} ({n("found", (b) => b.fday === x)})</option>)}</select></label>
        <button className="btn primary" type="submit">Show</button>
        {Object.values(f).some(Boolean) && <a className="btn" href={q({ kind: "", size: "", props: "", country: "", found: "" })}>Clear</a>}
      </form>

      <h2 style={{ marginTop: 4 }}>{rows.length} bid{rows.length === 1 ? "" : "s"}</h2>
      {rows.length === 0 ? <p className="muted">No bid matches these filters.</p> : (
        <div className="tbl"><table className="list"><thead><tr><th>Match</th><th>Project</th><th>Why it fits us</th><th>Budget</th><th>Competition</th><th>Client</th><th>Found</th></tr></thead>
          <tbody>{rows.map((b) => (
            <RowLink key={b._id} href={`/posts/${enc(b._id)}`}>
              <td className="tiny"><b>{b.fit ?? "–"}</b><span className="muted tiny-text">/10</span></td>
              <td className="title"><a className="t" href={`/posts/${enc(b._id)}`}>{b.title}</a> {b.url && <a className="small" href={b.url} target="_blank" rel="noreferrer" title="Open the original post">↗</a>}
                <div className="muted small clamp2" title={b.need}>{b.need}</div></td>
              <td className="small wide"><div className="clamp2" title={b.why}>{b.why}</div></td>
              <td className="small tiny">{b.budget || <span className="muted">Not given</span>}</td>
              <td className="small tiny">{b.proposals || "–"}</td>
              <td className="small tiny"><PlatTag p={b.platform} />{b.ctry && <div className="muted tiny-text">{b.ctry}</div>}</td>
              <td className="small tiny">{day(b.found)}</td>
            </RowLink>))}</tbody></table></div>)}
    </>
  );
}
