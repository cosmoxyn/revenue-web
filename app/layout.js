import "./globals.css";

export const metadata = {
  title: "Cosmoxyn Revenue",
  description: "Leads, bid picks and posts found by the Cosmoxyn lead agent",
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>
        <header>
          <b>Cosmoxyn Revenue</b>
          <nav>
            <a href="/">Overview</a>
            <a href="/leads">Leads</a>
            <a href="/bids">Bid picks</a>
            <a href="/posts">All posts</a>
          </nav>
        </header>
        <main>{children}</main>
      </body>
    </html>
  );
}
