"use client";
import { usePathname } from "next/navigation";

// Top menu (the logo opens the home page). The open page is marked; detail pages mark their list page.
// A post page opened from Bids still marks Posts (same detail page).
const LINKS = [["/leads", "Leads"], ["/outreach", "Outreach"], ["/bids", "Bids"], ["/posts", "Posts"], ["/audit", "Audit"]];

export default function Nav() {
  const p = usePathname() || "/";
  return (
    <nav className="nav">{LINKS.map(([h, t]) => {
      const on = p === h || p.startsWith(h + "/");
      return <a key={h} href={h} className={on ? "on" : ""} aria-current={on ? "page" : undefined}>{t}</a>;
    })}</nav>
  );
}
