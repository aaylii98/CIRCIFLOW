import { createServerClient } from "@/lib/supabase/server";
import type { ComponentWithQty } from "@/lib/types";
import InventoryClient from "./InventoryClient";

export const dynamic = "force-dynamic";

export default async function InventoryPage() {
  const sb = createServerClient();
  const { data, error } = await sb
    .from("component_availability")
    .select("*")
    .order("category")
    .order("name");

  const components = (data ?? []) as ComponentWithQty[];

  return (
    <div>
      <h1 style={{ fontSize: "1.5rem", fontWeight: 800, color: "var(--orange)", marginBottom: ".25rem" }}>🧰 Inventory</h1>
      <p style={{ color: "var(--muted)", marginBottom: "1.25rem" }}>{components.length} components tracked</p>
      {error && <p style={{ color: "var(--red)", marginBottom: "1rem" }}>⚠️ {error.message}</p>}
      <InventoryClient components={components} />
    </div>
  );
}
