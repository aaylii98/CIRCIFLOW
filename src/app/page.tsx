import Link from "next/link";
import { createServerClient } from "@/lib/supabase/server";

async function getDashboardStats() {
  const sb = createServerClient();
  const [compRes, projRes, diagRes, lowRes] = await Promise.all([
    sb.from("component_availability").select("id", { count: "exact", head: true }),
    sb.from("projects").select("id", { count: "exact", head: true }).eq("status", "active"),
    sb.from("diagnostics").select("id", { count: "exact", head: true }),
    sb.from("component_availability").select("id, name, available_quantity").lt("available_quantity", 3),
  ]);
  return {
    total: compRes.count ?? 0,
    projects: projRes.count ?? 0,
    diagnostics: diagRes.count ?? 0,
    lowStock: (lowRes.data ?? []) as { id: string; name: string; available_quantity: number }[],
  };
}
export const dynamic = "force-dynamic";
export default async function DashboardPage() {
  const stats = await getDashboardStats();

  const cards = [
    { label: "Components", value: stats.total, href: "/inventory", icon: "🧰" },
    { label: "Active Projects", value: stats.projects, href: "/projects", icon: "📐" },
    { label: "Diagnostics", value: stats.diagnostics, href: "/history", icon: "🔬" },
    { label: "Low Stock", value: stats.lowStock.length, href: "/inventory", icon: "⚠️" },
  ];

  return (
    <div>
      <h1 style={{ fontSize: "1.75rem", fontWeight: 800, color: "var(--orange)", marginBottom: ".25rem" }}>
        👻 Ghost Lab Dashboard
      </h1>
      <p style={{ color: "var(--muted)", marginBottom: "2rem" }}>
        University electronics lab — demo student view
      </p>

      {/* Stat cards */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: "1rem", marginBottom: "2rem" }}>
        {cards.map((c) => (
          <Link key={c.label} href={c.href} style={{ textDecoration: "none" }}>
            <div className="card" style={{ cursor: "pointer", transition: "border-color .15s" }}
              onMouseEnter={(e) => ((e.currentTarget as HTMLDivElement).style.borderColor = "var(--orange)")}
              onMouseLeave={(e) => ((e.currentTarget as HTMLDivElement).style.borderColor = "var(--border)")}
            >
              <div style={{ fontSize: "1.75rem", marginBottom: ".35rem" }}>{c.icon}</div>
              <div style={{ fontSize: "2rem", fontWeight: 800, color: "var(--orange)" }}>{c.value}</div>
              <div style={{ color: "var(--muted)", fontSize: ".875rem" }}>{c.label}</div>
            </div>
          </Link>
        ))}
      </div>

      {/* Quick links */}
      <div style={{ display: "flex", gap: ".75rem", flexWrap: "wrap", marginBottom: "2rem" }}>
        <Link href="/inventory"><button className="btn-primary">➕ Add Component</button></Link>
        <Link href="/projects"><button className="btn-ghost">📐 New Project</button></Link>
        <Link href="/engineering-ai"><button className="btn-ghost">🤖 Engineering AI</button></Link>
      </div>

      {/* Low-stock table */}
      {stats.lowStock.length > 0 && (
        <div className="card">
          <h2 style={{ fontWeight: 700, marginBottom: "1rem", color: "var(--yellow)" }}>⚠️ Low Stock (qty &lt; 3)</h2>
          <table>
            <thead><tr><th>Component</th><th>Qty</th></tr></thead>
            <tbody>
              {stats.lowStock.map((c) => (
                <tr key={c.id}>
                  <td>{c.name}</td>
                  <td><span className={c.available_quantity === 0 ? "badge-missing" : "badge-partial"}>{c.available_quantity}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
