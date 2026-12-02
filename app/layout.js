import "./globals.css";
import { cookies } from "next/headers";
import Nav from "../lib/Nav";
import Ago from "../lib/Ago";
import { COOKIE, validToken } from "../lib/auth";
import { lastSync, STALE_MIN } from "../lib/fresh";

// Official logo (dark text on clear background): in dark mode it sits on a small white box (globals.css .logo-box).
const LOGO = "https://www.cosmoxyn.com/brand/logo.png";

export const viewport = { width: "device-width", initialScale: 1 };

export const metadata = {
  title: "Cosmoxyn Revenue",
  description: "Leads, bid picks and posts found by the Cosmoxyn lead agent",
  robots: { index: false, follow: false },
};

async function Freshness() {
  try {
    const s = await lastSync();
    return <Ago iso={s.at} warn={STALE_MIN} />;
  } catch {
    return <span className="fresh old">⚠ Update time could not load</span>;
  }
}

export default async function RootLayout({ children }) {
  const ok = await validToken((await cookies()).get(COOKIE)?.value);
  return (
    <html lang="en">
      <body>
        <header>
          <a className="brand" href="/" aria-label="Cosmoxyn Revenue, home"><span className="logo-box"><img src={LOGO} alt="Cosmoxyn" width="80" height="24" /></span><span className="app">Revenue</span></a>
          {ok && <Nav />}
          {ok && <div className="hright"><Freshness /><form method="post" action="/logout"><button className="link" type="submit">Log out</button></form></div>}
        </header>
        <main>{children}</main>
      </body>
    </html>
  );
}
