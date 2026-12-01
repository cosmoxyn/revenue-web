import { db } from "../../lib/db";
import { plat, day } from "../../lib/fmt";

export const dynamic = "force-dynamic";

export default async function Bids() {
  const rows = await (await db()).collection("bids").find({}).sort({ found: -1 }).toArray();
  return (
    <>
      <h1>Bid picks ({rows.length})</h1>
      <p className="muted small">Good projects without a contact: the team bids on the platform.</p>
      <div className="wrap"><table><thead><tr><th>Fit</th><th>Project</th><th>Why it fits us</th><th>Budget</th><th>Platform</th><th>Posted</th></tr></thead>
        <tbody>{rows.map((b) => (
          <tr key={b._id}>
            <td><b>{b.fit}</b></td>
            <td><a href={b.url} target="_blank" rel="noreferrer">{b.title}</a><div className="muted small">{b.need}</div></td>
            <td className="small" style={{ maxWidth: 300 }}>{b.why}</td>
            <td className="small">{b.budget}</td>
            <td>{plat(b.platform)}</td>
            <td className="small">{day(b.posted)}</td>
          </tr>))}</tbody></table></div>
    </>
  );
}
