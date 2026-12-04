"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

const links = [
  { href: "/",                 label: "Dashboard" },
  { href: "/inventory",        label: "Inventory" },
  { href: "/projects",         label: "Projects" },
  { href: "/engineering-ai",   label: "Engineering AI" },
  { href: "/history",          label: "History" },
];

export default function NavBar() {
  const path = usePathname();
  return (
    <nav style={{ background: "var(--surface)", borderBottom: "1px solid var(--border)", boxShadow: "0 0 24px rgba(139,92,246,.25)" }}>
      <div style={{ maxWidth: 1100, margin: "0 auto", padding: ".6rem 1.25rem", display: "flex", alignItems: "center", gap: "1.5rem", flexWrap: "wrap" }}>
        <Link href="/" style={{ display: "flex", alignItems: "center", gap: ".6rem", fontWeight: 800, fontSize: "1.15rem", color: "#EDE9FE", textDecoration: "none", letterSpacing: ".02em" }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo.png" alt="CIRCIFLOW logo" style={{ height: 44, width: 44, borderRadius: 12, objectFit: "cover", boxShadow: "0 0 14px rgba(167,139,250,.7)" }} />
          CIRCIFLOW
        </Link>
        <div style={{ display: "flex", gap: ".25rem", flexWrap: "wrap" }}>
          {links.map(({ href, label }) => {
            const active = href === "/" ? path === "/" : path.startsWith(href);
            return (
              <Link key={href} href={href} style={{
                padding: ".35rem .75rem",
                borderRadius: ".5rem",
                textDecoration: "none",
                fontSize: ".875rem",
                fontWeight: active ? 700 : 400,
                color: active ? "#C4B5FD" : "var(--muted)",
                background: active ? "rgba(139,92,246,.2)" : "transparent",
                boxShadow: active ? "0 0 12px rgba(139,92,246,.45)" : "none",
                transition: "color .15s",
              }}>
                {label}
              </Link>
            );
          })}
        </div>
      </div>
    </nav>
  );
}
