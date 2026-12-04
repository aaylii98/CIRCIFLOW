"use client";
import { useState, useTransition } from "react";
import type { ComponentWithQty } from "@/lib/types";
import { addComponent, adjustStock } from "./actions";

export default function InventoryClient({ components }: { components: ComponentWithQty[] }) {
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("all");
  const [showAdd, setShowAdd] = useState(false);
  const [addError, setAddError] = useState("");
  const [isPending, startTransition] = useTransition();

  const categories = ["all", ...Array.from(new Set(components.map((c) => c.category))).sort()];

  const filtered = components.filter((c) => {
    const q = search.toLowerCase();
    const matchSearch = !q || c.name.toLowerCase().includes(q) || c.category.toLowerCase().includes(q) || c.lab_code.toLowerCase().includes(q);
    const matchCat = category === "all" || c.category === category;
    return matchSearch && matchCat;
  });

  function handleAdd(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setAddError("");
    const fd = new FormData(e.currentTarget);
    startTransition(async () => {
      const result = await addComponent(fd);
      if (result?.error) setAddError(result.error);
      else { setShowAdd(false); (e.target as HTMLFormElement).reset(); }
    });
  }

  function handleAdjust(componentId: string, delta: number) {
    const fd = new FormData();
    fd.set("component_id", componentId);
    fd.set("delta", String(delta));
    startTransition(async () => { await adjustStock(fd); });
  }

  return (
    <div>
      {/* Controls */}
      <div style={{ display: "flex", gap: ".75rem", flexWrap: "wrap", marginBottom: "1rem", alignItems: "center" }}>
        <input
          placeholder="Search name, category, lab code…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          style={{ flex: 1, minWidth: 200 }}
        />
        <select value={category} onChange={(e) => setCategory(e.target.value)}>
          {categories.map((c) => <option key={c} value={c}>{c === "all" ? "All categories" : c}</option>)}
        </select>
        <button className="btn-primary" onClick={() => setShowAdd(!showAdd)}>➕ Add Component</button>
      </div>

      {/* Add form */}
      {showAdd && (
        <div className="card" style={{ marginBottom: "1rem" }}>
          <h3 style={{ fontWeight: 700, marginBottom: ".75rem" }}>New Component</h3>
          <form onSubmit={handleAdd} style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr 1fr auto", gap: ".6rem", alignItems: "end" }}>
            <div><label style={{ fontSize: ".8rem", color: "var(--muted)" }}>Name</label><br /><input name="name" required style={{ width: "100%" }} /></div>
            <div><label style={{ fontSize: ".8rem", color: "var(--muted)" }}>Category</label><br /><input name="category" required style={{ width: "100%" }} /></div>
            <div>
              <label style={{ fontSize: ".8rem", color: "var(--muted)" }}>Type</label><br />
              <select name="type" style={{ width: "100%" }}>
                <option value="reusable">Reusable</option>
                <option value="consumable">Consumable</option>
              </select>
            </div>
            <div><label style={{ fontSize: ".8rem", color: "var(--muted)" }}>Initial Qty</label><br /><input name="qty" type="number" min="1" defaultValue="1" required style={{ width: "100%" }} /></div>
            <button className="btn-primary" type="submit" disabled={isPending}>Add</button>
          </form>
          {addError && <p style={{ color: "var(--red)", marginTop: ".5rem", fontSize: ".875rem" }}>{addError}</p>}
        </div>
      )}

      {/* Table */}
      <div className="card" style={{ padding: 0, overflow: "hidden" }}>
        <table>
          <thead>
            <tr>
              <th>Lab Code</th>
              <th>Name</th>
              <th>Category</th>
              <th>Type</th>
              <th>Interface</th>
              <th>Stock</th>
              <th>Adjust</th>
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 && (
              <tr><td colSpan={7} style={{ color: "var(--muted)", textAlign: "center", padding: "2rem" }}>No components match.</td></tr>
            )}
            {filtered.map((c) => (
              <tr key={c.id}>
                <td style={{ color: "var(--muted)", fontSize: ".8rem", fontFamily: "monospace" }}>{c.lab_code || "—"}</td>
                <td style={{ fontWeight: 500 }}>
                  {c.name}
                  {c.i2c_addresses?.length > 0 && (
                    <span style={{ marginLeft: ".5rem", fontSize: ".75rem", color: "var(--purple)" }}>
                      {c.i2c_addresses.join(", ")}
                    </span>
                  )}
                </td>
                <td style={{ color: "var(--muted)" }}>{c.category}</td>
                <td><span className={c.type === "reusable" ? "badge-reusable" : "badge-consumable"}>{c.type}</span></td>
                <td style={{ fontSize: ".8rem", color: "var(--muted)" }}>{c.interfaces?.join(", ") || "—"}</td>
                <td>
                  <span className={
                    c.available_quantity === 0 ? "badge-missing" :
                    c.available_quantity < 3 ? "badge-partial" : "badge-available"
                  }>{c.available_quantity} {c.unit}</span>
                </td>
                <td>
                  <div style={{ display: "flex", gap: ".35rem" }}>
                    <button className="btn-ghost" style={{ padding: ".2rem .6rem", fontSize: ".8rem" }} onClick={() => handleAdjust(c.id, 1)} disabled={isPending}>+1</button>
                    <button className="btn-ghost" style={{ padding: ".2rem .6rem", fontSize: ".8rem" }} onClick={() => handleAdjust(c.id, -1)} disabled={isPending || c.available_quantity === 0}>-1</button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p style={{ color: "var(--muted)", fontSize: ".8rem", marginTop: ".5rem" }}>{filtered.length} of {components.length} components</p>
    </div>
  );
}
