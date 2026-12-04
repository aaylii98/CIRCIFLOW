"use client";
import { useState, useTransition } from "react";
import type { ComponentWithQty, Project, ProjectComponentDetail } from "@/lib/types";
import { availabilityStatus } from "@/lib/types";
import { createProject, reserveParts } from "./actions";
import substitutionsData from "@/data/substitutions.json";

interface Sub { id: string; outOfStock: string; substitute: string; class: string; caveats: string[]; softwareImpact: string; lost: string; gained: string; }
const subs = substitutionsData as Sub[];

function getSubstitutes(componentName: string): Sub[] {
  return subs.filter((s) => s.outOfStock.toLowerCase() === componentName.toLowerCase());
}

function StatusBadge({ status }: { status: "available" | "partial" | "missing" }) {
  return <span className={status === "available" ? "badge-available" : status === "partial" ? "badge-partial" : "badge-missing"}>{status}</span>;
}

interface ProjectWithDetails extends Project {
  items: ProjectComponentDetail[];
}

export default function ProjectsClient({
  projects,
  components,
}: {
  projects: ProjectWithDetails[];
  components: ComponentWithQty[];
}) {
  const [showForm, setShowForm] = useState(false);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [rows, setRows] = useState<{ component_id: string; required_quantity: number }[]>([{ component_id: "", required_quantity: 1 }]);
  const [formError, setFormError] = useState("");
  const [reserveMsg, setReserveMsg] = useState<Record<string, string>>({});
  const [isPending, startTransition] = useTransition();
  const [expandedProject, setExpandedProject] = useState<string | null>(null);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFormError("");
    if (!name.trim()) { setFormError("Name required."); return; }
    const valid = rows.filter((r) => r.component_id && r.required_quantity > 0);
    if (valid.length === 0) { setFormError("Add at least one component with qty > 0."); return; }
    const fd = new FormData();
    fd.set("name", name);
    fd.set("description", description);
    fd.set("components", JSON.stringify(valid));
    startTransition(async () => {
      const result = await createProject(fd);
      if (result?.error) setFormError(result.error);
      else { setShowForm(false); setName(""); setDescription(""); setRows([{ component_id: "", required_quantity: 1 }]); }
    });
  }

  function handleReserve(projectId: string) {
    startTransition(async () => {
      const result = await reserveParts(projectId);
      setReserveMsg((m) => ({ ...m, [projectId]: result.error ? `❌ ${result.error}` : "✅ Parts reserved!" }));
    });
  }

  return (
    <div>
      <button className="btn-primary" onClick={() => setShowForm(!showForm)} style={{ marginBottom: "1rem" }}>
        {showForm ? "✕ Cancel" : "➕ New Project"}
      </button>

      {showForm && (
        <div className="card" style={{ marginBottom: "1.5rem" }}>
          <h3 style={{ fontWeight: 700, marginBottom: ".75rem" }}>Create Project</h3>
          <form onSubmit={handleSubmit}>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 2fr", gap: ".6rem", marginBottom: ".75rem" }}>
              <div>
                <label style={{ fontSize: ".8rem", color: "var(--muted)" }}>Name *</label>
                <input value={name} onChange={(e) => setName(e.target.value)} style={{ width: "100%" }} />
              </div>
              <div>
                <label style={{ fontSize: ".8rem", color: "var(--muted)" }}>Description</label>
                <input value={description} onChange={(e) => setDescription(e.target.value)} style={{ width: "100%" }} />
              </div>
            </div>

            <div style={{ marginBottom: ".75rem" }}>
              <label style={{ fontSize: ".8rem", color: "var(--muted)" }}>Components</label>
              {rows.map((row, i) => (
                <div key={i} style={{ display: "flex", gap: ".5rem", marginTop: ".35rem", alignItems: "center" }}>
                  <select value={row.component_id} onChange={(e) => { const r = [...rows]; r[i].component_id = e.target.value; setRows(r); }} style={{ flex: 2 }}>
                    <option value="">— select —</option>
                    {components.map((c) => <option key={c.id} value={c.id}>{c.name} (stock: {c.available_quantity})</option>)}
                  </select>
                  <input type="number" min="1" value={row.required_quantity} onChange={(e) => { const r = [...rows]; r[i].required_quantity = parseInt(e.target.value) || 1; setRows(r); }} style={{ width: 70 }} />
                  {rows.length > 1 && <button type="button" className="btn-ghost" style={{ padding: ".2rem .5rem" }} onClick={() => setRows(rows.filter((_, j) => j !== i))}>✕</button>}
                </div>
              ))}
              <button type="button" className="btn-ghost" style={{ marginTop: ".5rem", fontSize: ".85rem" }} onClick={() => setRows([...rows, { component_id: "", required_quantity: 1 }])}>+ Row</button>
            </div>

            {formError && <p style={{ color: "var(--red)", fontSize: ".875rem", marginBottom: ".5rem" }}>{formError}</p>}
            <button className="btn-primary" type="submit" disabled={isPending}>Create Project</button>
          </form>
        </div>
      )}

      {/* Project list */}
      {projects.length === 0 && !showForm && (
        <div className="card" style={{ color: "var(--muted)", textAlign: "center", padding: "3rem" }}>No projects yet. Create one above.</div>
      )}

      {projects.map((proj) => {
        const expanded = expandedProject === proj.id;
        const missingItems = proj.items.filter((i) => i.status !== "available");
        return (
          <div key={proj.id} className="card" style={{ marginBottom: "1rem" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", cursor: "pointer" }} onClick={() => setExpandedProject(expanded ? null : proj.id)}>
              <div>
                <h3 style={{ fontWeight: 700, fontSize: "1rem" }}>{proj.name}</h3>
                {proj.description && <p style={{ color: "var(--muted)", fontSize: ".875rem", marginTop: ".2rem" }}>{proj.description}</p>}
              </div>
              <div style={{ display: "flex", gap: ".5rem", alignItems: "center" }}>
                <span style={{ color: "var(--muted)", fontSize: ".8rem" }}>{proj.items.length} components</span>
                <span style={{ color: "var(--muted)" }}>{expanded ? "▲" : "▼"}</span>
              </div>
            </div>

            {expanded && (
              <div style={{ marginTop: "1rem" }}>
                <table style={{ marginBottom: ".75rem" }}>
                  <thead><tr><th>Component</th><th>Required</th><th>Available</th><th>Status</th></tr></thead>
                  <tbody>
                    {proj.items.map((item) => (
                      <tr key={item.id}>
                        <td>{item.component.name}</td>
                        <td>{item.required_quantity}</td>
                        <td>{item.component.available_quantity}</td>
                        <td><StatusBadge status={item.status} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>

                {/* Substitutions for missing/partial */}
                {missingItems.map((item) => {
                  const suggestions = getSubstitutes(item.component.name);
                  if (suggestions.length === 0) return null;
                  return (
                    <div key={item.id} style={{ background: "rgba(168,85,247,.07)", border: "1px solid rgba(168,85,247,.2)", borderRadius: ".5rem", padding: ".75rem", marginBottom: ".5rem" }}>
                      <p style={{ fontSize: ".8rem", color: "var(--purple)", fontWeight: 600, marginBottom: ".35rem" }}>
                        🔀 Substitutes for <strong>{item.component.name}</strong> ({item.status}):
                      </p>
                      {suggestions.map((s) => (
                        <div key={s.id} style={{ fontSize: ".8rem", marginBottom: ".2rem" }}>
                          <strong>{s.substitute}</strong>
                          <span className="badge-partial" style={{ marginLeft: ".4rem" }}>{s.class}</span>
                          {s.caveats[0] && <span style={{ color: "var(--muted)", marginLeft: ".4rem" }}>— {s.caveats[0]}</span>}
                        </div>
                      ))}
                    </div>
                  );
                })}

                <div style={{ display: "flex", gap: ".75rem", alignItems: "center", marginTop: ".5rem" }}>
                  <button className="btn-primary" onClick={() => handleReserve(proj.id)} disabled={isPending}>
                    🔒 Reserve Parts
                  </button>
                  {reserveMsg[proj.id] && <span style={{ fontSize: ".875rem", color: reserveMsg[proj.id].startsWith("✅") ? "var(--green)" : "var(--red)" }}>{reserveMsg[proj.id]}</span>}
                </div>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
