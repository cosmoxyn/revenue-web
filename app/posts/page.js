import { db } from "../../lib/db";
import { plat, day } from "../../lib/fmt";

export const dynamic = "force-dynamic";

export default async function Posts({ searchParams }) {
  const sp = await searchParams;
  const p = sp?.platform;
  const rows = await (await db()).collection("posts").find(p ? { platform: p } : {}).sort({ found: -1 }).limit(500).toArray();
  return (
    <>
      <h1>All posts kept ({rows.length}{rows.length === 500 ? "+" : ""})</h1>
      <p className="filters"><a href="?">All</a>{["upwork", "flc", "pph", "guru", "hn"].map((x) => <a key={x} href={`?platform=${x}`}>{plat(x)}</a>)}</p>
      <div className="wrap"><table><thead><tr><th>Post</th><th>Budget</th><th>Platform</th><th>Posted</th><th>Stage</th><th>New score <span className="pill">test</span></th></tr></thead>
        <tbody>{rows.map((r) => (
          <tr key={r._id}>
            <td style={{ maxWidth: 420 }}>{r.title}<div className="muted small">{r.summary}</div></td>
            <td className="small">{r.budget}</td>
            <td>{plat(r.platform)}</td>
            <td className="small">{day(r.posted)}</td>
            <td className="small">{r.stage_text}</td>
            <td className="small">{r.v2_score ?? "–"} {r.v2_gate ? <span className="muted">({r.v2_gate})</span> : null}</td>
          </tr>))}</tbody></table></div>
    </>
  );
}
