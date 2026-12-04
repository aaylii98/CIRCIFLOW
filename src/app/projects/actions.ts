"use server";
import { createServerClient } from "@/lib/supabase/server";
import { revalidatePath } from "next/cache";

export async function createProject(formData: FormData) {
  const sb = createServerClient();
  const name = (formData.get("name") as string).trim();
  const description = (formData.get("description") as string | null)?.trim() ?? "";

  if (!name) return { error: "Project name is required." };

  const componentsJson = formData.get("components") as string;
  let items: { component_id: string; required_quantity: number }[] = [];
  try { items = JSON.parse(componentsJson); } catch { return { error: "Invalid component list." }; }

  if (items.length === 0) return { error: "Add at least one component." };
  if (items.some((i) => i.required_quantity <= 0)) return { error: "All quantities must be > 0." };

  const { data: proj, error: pErr } = await sb
    .from("projects")
    .insert({ name, description })
    .select("id")
    .single();

  if (pErr || !proj) return { error: pErr?.message ?? "Project insert failed." };

  const rows = items.map((i) => ({ project_id: proj.id, component_id: i.component_id, required_quantity: i.required_quantity }));
  const { error: pcErr } = await sb.from("project_components").insert(rows);
  if (pcErr) return { error: pcErr.message };

  revalidatePath("/projects");
  return { success: true, projectId: proj.id };
}

export async function reserveParts(projectId: string) {
  const sb = createServerClient();
  const { data, error } = await sb.rpc("reserve_components", { p_project_id: projectId });
  if (error) return { error: error.message };
  revalidatePath("/projects");
  revalidatePath("/inventory");
  revalidatePath("/");
  return { success: true, reservationId: data };
}
