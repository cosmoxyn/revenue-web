"use client";
import { useEffect, useRef } from "react";

// The email as the client sees it, in its own frame (own styles). The frame grows to the mail's full height.
// No scripts run inside (sandbox without allow-scripts), so allow-same-origin only lets this page measure it.
export default function MailFrame({ html, title }) {
  const ref = useRef(null);
  useEffect(() => {
    const fit = () => {
      const f = ref.current;
      const b = f?.contentDocument?.body;
      if (b && b.children.length) f.style.height = Math.ceil(b.getBoundingClientRect().height) + 2 + "px";
    };
    const f = ref.current;
    fit(); // the frame may load before this page is ready
    f?.addEventListener("load", fit);
    window.addEventListener("resize", fit);
    const t = [setTimeout(fit, 300), setTimeout(fit, 1500)]; // logo image loads later
    return () => { f?.removeEventListener("load", fit); window.removeEventListener("resize", fit); t.forEach(clearTimeout); };
  }, [html]);
  return <iframe ref={ref} className="mail" title={title} srcDoc={html} sandbox="allow-same-origin allow-popups allow-popups-to-escape-sandbox" />;
}
