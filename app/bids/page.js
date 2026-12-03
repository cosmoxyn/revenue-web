import { db } from "../../lib/db";
import { day, PlatTag } from "../../lib/fmt";
import RowLink from "../../lib/RowLink";
import { enc } from "../../lib/ui";

export const dynamic = "force-dynamic";

export default async function Bids() {
  const rows = await (await db()).collection("bids").find({}).sort({ found: -1 }).toArray();
  return (
    <>
      <h1>Bids <span className="count">({rows.length})</span></h1>
      <p className="intro">Bid picks: good projects without a contact: the team bids on the platform. Click a row to see the full post.</p>
      <div className="tbl"><table className="list"><thead><tr><th>Fit</th><th>Project</th><th>Why it fits us</th><th>Budget</th><th>Platform</th><th>Posted</th></tr></thead>
        <tbody>{rows.map((b) => (
          <RowLink key={b._id} href={`/posts/${enc(b._id)}`}>
            <td className="tiny"><b>{b.fit ?? "–"}</b></td>
            <td className="title"><a className="t" href={`/posts/${enc(b._id)}`}>{b.title}</a> {b.url && <a className="small" href={b.url} target="_blank" rel="noreferrer">↗</a>}<div className="muted small clamp2" title={b.need}>{b.need}</div></td>
            <td className="small wide"><div className="clamp2" title={b.why}>{b.why}</div></td>
            <td className="small tiny">{b.budget}</td>
            <td className="tiny"><PlatTag p={b.platform} /></td>
            <td className="small tiny">{day(b.posted)}</td>
          </RowLink>))}</tbody></table></div>
    </>
  );
}
