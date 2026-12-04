import { createServerClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

type Row = {
  id: string;
  board: string;
  components_used: string[];
  error_description: string;
  gemini_response: { findings?: { rule?: string; severity?: string; explanation?: string }[]; disclaimer?: string };
  created_at: string;
};

const sevColor = (s?: string) =>
  s === "CRITICAL" ? "#ef4444" : s === "WARNING" ? "#f59e0b" : "#60a5fa";

export default async function HistoryPage() {
  const sb = createServerClient();
  const { data, error } = await sb
    .from("diagnostics")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(50);
  const rows = (data ?? []) as Row[];

  return (
    <div>
      <h1 style={{ fontSize: "1.5rem", fontWeight: 800, marginBottom: ".25rem" }}>📜 History</h1>
      <p style={{ opacity: 0.7, marginBottom: "1.25rem" }}>{rows.length} saved diagnostics</p>
      {error && <p style={{ color: "#ef4444" }}>⚠️ {error.message}</p>}
      {rows.length === 0 && !error && <p>Nothing saved yet. Run a scenario on the Engineering AI page.</p>}
      {rows.map((r) => (
        <div key={r.id} className="card" style={{ padding: "1rem", marginBottom: "1rem" }}>
          <div style={{ fontWeight: 800 }}>{r.board}</div>
          <div style={{ opacity: 0.7, fontSize: ".85rem", marginBottom: ".5rem" }}>
            {new Date(r.created_at).toLocaleString()} · {(r.components_used ?? []).join(", ")}
          </div>
          {r.error_description && <div style={{ marginBottom: ".5rem" }}>Problem: {r.error_description}</div>}
          {(r.gemini_response?.findings ?? []).map((f, i) => (
            <div key={i} style={{ borderLeft: "4px solid " + sevColor(f.severity), padding: ".2rem .7rem", marginBottom: ".4rem" }}>
              <b>{f.rule}</b>: {f.explanation}
            </div>
          ))}
          <div style={{ opacity: 0.7, fontSize: ".8rem" }}>Not verified on hardware</div>
        </div>
      ))}
    </div>
  );
}
