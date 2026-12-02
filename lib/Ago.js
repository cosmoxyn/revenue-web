"use client";
import { useEffect, useState } from "react";

// "Updated X min ago" that keeps counting while the page stays open; red after `warn` minutes.
export default function Ago({ iso, warn = 15, prefix = "Updated" }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 30000); return () => clearInterval(t); }, []);
  const t = Date.parse(iso || "");
  if (isNaN(t)) return <span className="fresh bad-text">⚠ No update time — data may be old</span>;
  const m = Math.max(0, Math.floor((now - t) / 60000));
  const text = m < 1 ? "just now" : m < 120 ? `${m} min ago` : m < 2880 ? `${Math.floor(m / 60)} h ago` : `${Math.floor(m / 1440)} days ago`;
  const old = m > warn;
  return (
    <span className={`fresh ${old ? "old" : ""}`} title={new Date(t).toLocaleString("en-GB", { timeZone: "Asia/Kolkata" }) + " IST"} suppressHydrationWarning>
      {old ? "⚠ " : ""}{prefix} {text}{old ? " — data may be old" : ""}
    </span>
  );
}
