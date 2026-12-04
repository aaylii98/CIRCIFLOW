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
    <nav style={{ background: "var(--surface)", borderBottom: "1px solid var(--border)" }}>
      <div style={{ maxWidth: 1100, margin: "0 auto", padding: ".75rem 1.25rem", display: "flex", alignItems: "center", gap: "1.5rem" }}>
        <Link href="/" style={{ fontWeight: 800, fontSize: "1.15rem", color: "var(--orange)", textDecoration: "none", letterSpacing: "-.02em" }}>
          ⚗️ CIRCIFLOW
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
                color: active ? "var(--orange)" : "var(--muted)",
                background: active ? "rgba(249,115,22,.12)" : "transparent",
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
