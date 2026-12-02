"use client";
import { useRouter } from "next/navigation";

// A table row that opens a detail page on click (links and buttons inside the row still work on their own).
export default function RowLink({ href, children }) {
  const router = useRouter();
  return (
    <tr
      className="click"
      onClick={(e) => {
        if (e.target.closest("a,button") || window.getSelection()?.toString()) return;
        if (e.metaKey || e.ctrlKey) window.open(href, "_blank");
        else router.push(href);
      }}
    >
      {children}
    </tr>
  );
}
