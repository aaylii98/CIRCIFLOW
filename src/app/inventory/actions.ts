"use server";
import { createServerClient } from "@/lib/supabase/server";
import { revalidatePath } from "next/cache";

export async function addComponent(formData: FormData) {
  const sb = createServerClient();
  const name = (formData.get("name") as string).trim();
  const category = (formData.get("category") as string).trim();
  const type = formData.get("type") as string;
  const qty = parseInt(formData.get("qty") as string, 10);

  if (!name || !category || !type || isNaN(qty) || qty <= 0) {
    return { error: "All fields are required and quantity must be > 0." };
  }

  const { data: comp, error: compErr } = await sb
    .from("components")
    .insert({ name, category, type, description: "", unit: "pcs", lab_code: "" })
    .select("id")
    .single();

  if (compErr || !comp) return { error: compErr?.message ?? "Insert failed." };

  const { error: ledgerErr } = await sb.from("stock_movements").insert({
    component_id: comp.id,
    quantity_delta: qty,
    event_type: "initial_stock",
    note: "Added via inventory form",
  });

  if (ledgerErr) return { error: ledgerErr.message };

  revalidatePath("/inventory");
  revalidatePath("/");
  return { success: true };
}

export async function adjustStock(formData: FormData) {
  const sb = createServerClient();
  const component_id = formData.get("component_id") as string;
  const delta = parseInt(formData.get("delta") as string, 10);

  if (!component_id || isNaN(delta) || delta === 0) {
    return { error: "Invalid adjustment." };
  }

  const { error } = await sb.from("stock_movements").insert({
    component_id,
    quantity_delta: delta,
    event_type: "manual_adjustment",
    note: "Manual stock adjustment",
  });

  if (error) return { error: error.message };

  revalidatePath("/inventory");
  revalidatePath("/");
  return { success: true };
}
