import { createServerClient } from "@/lib/supabase/server";
import type { ComponentWithQty, Project, ProjectComponentDetail } from "@/lib/types";
import { availabilityStatus } from "@/lib/types";
import ProjectsClient from "./ProjectsClient";

interface ProjectWithDetails extends Project {
  items: ProjectComponentDetail[];
}
export const dynamic = "force-dynamic";

export default async function ProjectsPage() {
  const sb = createServerClient();

  const [{ data: rawProjects }, { data: rawComponents }, { data: rawPCs }] = await Promise.all([
    sb.from("projects").select("*").order("created_at", { ascending: false }),
    sb.from("component_availability").select("*").order("name"),
    sb.from("project_components").select("*"),
  ]);

  const components = (rawComponents ?? []) as ComponentWithQty[];
  const projectsList = (rawProjects ?? []) as Project[];
  const pcs = rawPCs ?? [];

  const compMap = new Map(components.map((c) => [c.id, c]));

  const projects: ProjectWithDetails[] = projectsList.map((proj) => {
    const items: ProjectComponentDetail[] = pcs
      .filter((pc) => pc.project_id === proj.id)
      .map((pc) => {
        const comp = compMap.get(pc.component_id);
        if (!comp) return null;
        return {
          id: pc.id,
          project_id: pc.project_id,
          component_id: pc.component_id,
          required_quantity: pc.required_quantity,
          component: comp,
          status: availabilityStatus(comp.available_quantity, pc.required_quantity),
        } as ProjectComponentDetail;
      })
      .filter(Boolean) as ProjectComponentDetail[];
    return { ...proj, items };
  });

  return (
    <div>
      <h1 style={{ fontSize: "1.5rem", fontWeight: 800, color: "var(--orange)", marginBottom: ".25rem" }}>📐 Projects</h1>
      <p style={{ color: "var(--muted)", marginBottom: "1.25rem" }}>{projects.length} project{projects.length !== 1 ? "s" : ""}</p>
      <ProjectsClient projects={projects} components={components} />
    </div>
  );
}
