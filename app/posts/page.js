import { db } from "../../lib/db";
import { plat, day, PlatTag } from "../../lib/fmt";
import RowLink from "../../lib/RowLink";
import { enc } from "../../lib/ui";

export const dynamic = "force-dynamic";
const PER_PAGE = 100;

export default async function Posts({ searchParams }) {
  const sp = await searchParams;
  const p = sp?.platform;
  const q = p ? { platform: p } : {};
  const col = (await db()).collection("posts");
  const [total, plats] = await Promise.all([col.countDocuments(q), col.distinct("platform")]);
  const pages = Math.max(1, Math.ceil(total / PER_PAGE));
  const page = Math.min(pages, Math.max(1, parseInt(sp?.page, 10) || 1));
  const rows = await col.find(q, { projection: { detail: 0 } }).sort({ found: -1, _id: 1 }).skip((page - 1) * PER_PAGE).limit(PER_PAGE).toArray();
  const link = (n) => "?" + new URLSearchParams({ ...(p ? { platform: p } : {}), ...(n > 1 ? { page: String(n) } : {}) }).toString();
  const Pager = () => pages > 1 && (
    <p className="pager">{page > 1 ? <a href={link(page - 1)}>← Newer</a> : <span className="muted">← Newer</span>}
      <span className="muted">Page {page} of {pages} · posts {(page - 1) * PER_PAGE + 1}–{Math.min(total, page * PER_PAGE)} of {total}</span>
      {page < pages ? <a href={link(page + 1)}>Older →</a> : <span className="muted">Older →</span>}</p>);
  return (
    <>
      <div className="pagehead"><div><h1>Posts <span className="count">({total})</span></h1>
        <p className="intro">Every job post we read, newest first. Click a post to read it in full and see what we decided.</p></div></div>
      <nav className="tabs"><a className={!p ? "on" : ""} href="?">All sites</a>{plats.filter(Boolean).sort().map((x) => <a key={x} className={p === x ? "on" : ""} href={`?platform=${x}`}>{plat(x)}</a>)}</nav>
      <Pager />
      <div className="tbl"><table className="list"><thead><tr><th>Post</th><th>Budget</th><th>Site</th><th>Posted</th><th>What we decided</th></tr></thead>
        <tbody>{rows.map((r) => (
          <RowLink key={r._id} href={`/posts/${enc(r._id)}`}>
            <td className="title"><a className="t" href={`/posts/${enc(r._id)}`}>{r.title}</a><div className="muted small clamp2" title={r.summary}>{r.summary}</div></td>
            <td className="small tiny">{r.budget}</td>
            <td className="tiny"><PlatTag p={r.platform} /></td>
            <td className="small tiny">{day(r.posted)}</td>
            <td className="small tiny">{r.stage_text && <span className={`tag st-${r.stage}`}>{r.stage_text}</span>}</td>
          </RowLink>))}</tbody></table></div>
      <Pager />
    </>
  );
}
