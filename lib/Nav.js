"use client";
import { usePathname } from "next/navigation";

const LINKS = [["/", "Overview"], ["/leads", "Leads"], ["/bids", "Bid picks"], ["/posts", "All posts"], ["/outreach", "Outreach"]];

// Top menu; the open page is marked (detail pages mark their list page).
export default function Nav() {
  const p = usePathname() || "/";
  return (
    <nav>{LINKS.map(([h, t]) => {
      const on = h === "/" ? p === "/" : p === h || p.startsWith(h + "/");
      return <a key={h} href={h} className={on ? "on" : ""}>{t}</a>;
    })}</nav>
  );
}
