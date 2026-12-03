import "./globals.css";
import { cookies } from "next/headers";
import Nav from "../lib/Nav";
import Ago from "../lib/Ago";
import ThemeToggle from "../lib/ThemeToggle";
import { COOKIE, validToken } from "../lib/auth";
import { lastSync, STALE_MIN } from "../lib/fresh";

// Official logo (dark text on clear background): in dark mode it sits on a small white chip (globals.css .logo-box).
const LOGO = "https://www.cosmoxyn.com/brand/logo.png";

// Runs before the first paint: the saved theme choice ("light" / "dark") goes on <html data-theme>.
// No saved choice -> no attribute -> the system setting (prefers-color-scheme) decides.
const THEME_JS = `try{var t=localStorage.getItem("theme");if(t==="light"||t==="dark")document.documentElement.setAttribute("data-theme",t)}catch(e){}`;

export const viewport = {
  width: "device-width", initialScale: 1,
  themeColor: [{ media: "(prefers-color-scheme: light)", color: "#ffffff" }, { media: "(prefers-color-scheme: dark)", color: "#141416" }],
};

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
    return <span className="fresh old">Update time could not load</span>;
  }
}

export default async function RootLayout({ children }) {
  const ok = await validToken((await cookies()).get(COOKIE)?.value);
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_JS }} />
      </head>
      <body>
        <header className="top">
          <div className="top-in">
            <a className="brand" href="/" aria-label="Cosmoxyn Revenue, home">
              <span className="logo-box"><img src={LOGO} alt="Cosmoxyn" width="80" height="24" /></span>
              <span className="app">Revenue</span>
            </a>
            {ok && <Nav />}
            <div className="hright">
              {ok && <span className="hfresh"><Freshness /></span>}
              <ThemeToggle />
              {ok && <form method="post" action="/logout"><button className="ghost" type="submit">Log out</button></form>}
            </div>
          </div>
        </header>
        <main>{children}</main>
      </body>
    </html>
  );
}
