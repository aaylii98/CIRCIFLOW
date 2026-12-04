"use client";
import { useState } from "react";
import type { DiagnosticInput, RuleViolation } from "@/lib/rules/types";

interface GeminiFinding { rule: string; severity: string; explanation: string; }
interface GeminiResponse { findings: GeminiFinding[]; disclaimer: string; }
interface DiagnoseResult { violations: RuleViolation[]; geminiResponse: GeminiResponse; saved: boolean; }

const EXAMPLES: { label: string; value: DiagnosticInput & { description: string } }[] = [
  {
    label: "Arduino Uno — LED without resistor",
    value: {
      description: "LED directly on GPIO, no current-limiting resistor",
      board: "Arduino Uno R3",
      mcuLogicVoltage: 5.0,
      components: [{ name: "5mm LED Assortment", hasSeriesResistor: false }],
      pinAssignments: [{ pin: "D3", componentName: "5mm LED Assortment", mode: "OUTPUT" }],
      errorDescription: "LED keeps burning out or GPIO feels warm",
    },
  },
  {
    label: "ESP32 — MPU6050 + DS3231 both at 0x68",
    value: {
      description: "I2C address conflict: MPU6050 and DS3231 share 0x68",
      board: "ESP32-WROOM-32 DevKit V1",
      mcuLogicVoltage: 3.3,
      components: [
        { name: "MPU6050 (GY-521 IMU)", i2cAddresses: ["0x68"], hasOnboardPullup: true, pullupOhms: 4700 },
        { name: "DS3231 Precision RTC", i2cAddresses: ["0x68"], hasOnboardPullup: true, pullupOhms: 4700 },
      ],
      pinAssignments: [
        { pin: "GPIO21", componentName: "MPU6050 (GY-521 IMU)", mode: "I2C_SDA" },
        { pin: "GPIO22", componentName: "DS3231 Precision RTC", mode: "I2C_SCL" },
      ],
      errorDescription: "RTC never initialises; MPU6050 reads return garbage after RTC init",
    },
  },
  {
    label: "ESP32-C6 — HC-SR04 ECHO 5V direct",
    value: {
      description: "5V ECHO signal wired directly to 3.3V ESP32-C6 GPIO",
      board: "ESP32-C6 DevKitC-1",
      mcuLogicVoltage: 3.3,
      components: [{ name: "HC-SR04 Ultrasonic", signalVoltage: 5 }],
      pinAssignments: [
        { pin: "GPIO4", componentName: "HC-SR04 Ultrasonic", mode: "OUTPUT" },
        { pin: "GPIO5", componentName: "HC-SR04 Ultrasonic", mode: "INPUT" },
      ],
      errorDescription: "Intermittent readings and random ESP32 resets",
    },
  },
];

function SeverityBadge({ sev }: { sev: string }) {
  const cls = sev === "CRITICAL" ? "badge-missing" : sev === "WARNING" ? "badge-partial" : "badge-available";
  return <span className={cls}>{sev}</span>;
}

export default function EngineeringAIClient() {
  const [board, setBoard] = useState("");
  const [componentNames, setComponentNames] = useState("");
  const [pinConfig, setPinConfig] = useState("");
  const [code, setCode] = useState("");
  const [errorDesc, setErrorDesc] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<DiagnoseResult | null>(null);
  const [submitError, setSubmitError] = useState("");

  function loadExample(ex: (typeof EXAMPLES)[0]) {
    const v = ex.value;
    setBoard(v.board);
    setComponentNames(v.components.map((c) => c.name).join(", "));
    setPinConfig(JSON.stringify(
      Object.fromEntries(v.pinAssignments.map((p) => [p.pin, `${p.componentName} (${p.mode})`])),
      null, 2
    ));
    setCode("");
    setErrorDesc(v.errorDescription ?? "");
    setResult(null);
    setSubmitError("");
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!board.trim()) { setSubmitError("Board name is required."); return; }
    setLoading(true);
    setSubmitError("");
    setResult(null);

    // Build a DiagnosticInput from the form fields
    const compNames = componentNames.split(",").map((s) => s.trim()).filter(Boolean);
    let pinMap: Record<string, string> = {};
    try { if (pinConfig.trim()) pinMap = JSON.parse(pinConfig); } catch { /* ignore */ }

    const input: DiagnosticInput = {
      board: board.trim(),
      components: compNames.map((name) => ({ name })),
      pinAssignments: Object.entries(pinMap).map(([pin, val]) => {
        const mode = val.includes("OUTPUT") ? "OUTPUT" as const : val.includes("INPUT") ? "INPUT" as const : "OUTPUT" as const;
        const componentName = val.replace(/\s*\(.*\)/, "").trim();
        return { pin, componentName, mode };
      }),
      code: code,
      errorDescription: errorDesc,
    };

    try {
      const res = await fetch("/api/diagnose", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(input),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      setResult(await res.json());
    } catch (err) {
      setSubmitError(String(err));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div>
      {/* Example loader */}
      <div style={{ marginBottom: "1.25rem" }}>
        <label style={{ fontSize: ".8rem", color: "var(--muted)", marginRight: ".5rem" }}>Load example:</label>
        <select
          defaultValue=""
          onChange={(e) => { const ex = EXAMPLES.find((x) => x.label === e.target.value); if (ex) loadExample(ex); }}
          style={{ minWidth: 280 }}
        >
          <option value="">— choose a scenario —</option>
          {EXAMPLES.map((ex) => <option key={ex.label} value={ex.label}>{ex.label}</option>)}
        </select>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "1.5rem" }}>
        {/* Form */}
        <div className="card">
          <h2 style={{ fontWeight: 700, marginBottom: "1rem" }}>Describe Your Circuit</h2>
          <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: ".75rem" }}>
            <div>
              <label style={{ fontSize: ".8rem", color: "var(--muted)" }}>Board *</label>
              <input value={board} onChange={(e) => setBoard(e.target.value)} placeholder="e.g. Arduino Uno R3" style={{ width: "100%" }} />
            </div>
            <div>
              <label style={{ fontSize: ".8rem", color: "var(--muted)" }}>Components (comma-separated)</label>
              <input value={componentNames} onChange={(e) => setComponentNames(e.target.value)} placeholder="e.g. MPU6050, HC-SR04, SSD1306 OLED" style={{ width: "100%" }} />
            </div>
            <div>
              <label style={{ fontSize: ".8rem", color: "var(--muted)" }}>Pin Config (JSON: pin → component (mode))</label>
              <textarea value={pinConfig} onChange={(e) => setPinConfig(e.target.value)} rows={4} placeholder={'{"GPIO5": "HC-SR04 (INPUT)", "GPIO4": "HC-SR04 (OUTPUT)"}'} style={{ width: "100%", fontFamily: "monospace", fontSize: ".8rem" }} />
            </div>
            <div>
              <label style={{ fontSize: ".8rem", color: "var(--muted)" }}>Code Snippet (optional)</label>
              <textarea value={code} onChange={(e) => setCode(e.target.value)} rows={3} style={{ width: "100%", fontFamily: "monospace", fontSize: ".8rem" }} />
            </div>
            <div>
              <label style={{ fontSize: ".8rem", color: "var(--muted)" }}>Error / Symptom *</label>
              <textarea value={errorDesc} onChange={(e) => setErrorDesc(e.target.value)} rows={2} placeholder="Describe what goes wrong…" style={{ width: "100%" }} />
            </div>
            {submitError && <p style={{ color: "var(--red)", fontSize: ".875rem" }}>{submitError}</p>}
            <button className="btn-primary" type="submit" disabled={loading} style={{ alignSelf: "flex-start" }}>
              {loading ? "⏳ Analysing…" : "🔍 Run Diagnostics"}
            </button>
          </form>
        </div>

        {/* Results */}
        <div>
          {!result && !loading && (
            <div className="card" style={{ color: "var(--muted)", textAlign: "center", padding: "3rem" }}>
              Run diagnostics to see findings here.
            </div>
          )}
          {loading && (
            <div className="card" style={{ color: "var(--muted)", textAlign: "center", padding: "3rem" }}>
              ⏳ Running rule engine + Gemini…
            </div>
          )}
          {result && (
            <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
              {/* Rule engine violations */}
              <div className="card">
                <h3 style={{ fontWeight: 700, marginBottom: ".75rem" }}>
                  🔧 Rule Engine ({result.violations.length} violation{result.violations.length !== 1 ? "s" : ""})
                </h3>
                {result.violations.length === 0 && <p style={{ color: "var(--green)" }}>✅ No violations found.</p>}
                {result.violations.map((v, i) => (
                  <div key={i} style={{ borderLeft: "3px solid var(--orange)", paddingLeft: ".75rem", marginBottom: ".75rem" }}>
                    <div style={{ display: "flex", gap: ".5rem", alignItems: "center", marginBottom: ".2rem" }}>
                      <SeverityBadge sev={v.severity} />
                      <code style={{ fontSize: ".8rem", color: "var(--purple)" }}>{v.ruleId}</code>
                    </div>
                    <p style={{ fontSize: ".875rem", marginBottom: ".2rem" }}>{v.message}</p>
                    <p style={{ fontSize: ".8rem", color: "var(--green)" }}>💡 {v.fixSuggestion}</p>
                  </div>
                ))}
              </div>

              {/* Gemini explanation */}
              <div className="card">
                <h3 style={{ fontWeight: 700, marginBottom: ".75rem" }}>🤖 AI Explanation</h3>
                {result.geminiResponse.findings.length === 0 && <p style={{ color: "var(--muted)" }}>No AI findings.</p>}
                {result.geminiResponse.findings.map((f, i) => (
                  <div key={i} style={{ marginBottom: ".75rem" }}>
                    <div style={{ display: "flex", gap: ".5rem", alignItems: "center", marginBottom: ".3rem" }}>
                      <SeverityBadge sev={f.severity} />
                      <code style={{ fontSize: ".8rem", color: "var(--purple)" }}>{f.rule}</code>
                    </div>
                    <p style={{ fontSize: ".875rem" }}>{f.explanation}</p>
                  </div>
                ))}
                <div style={{ marginTop: ".75rem", padding: ".6rem .9rem", background: "rgba(234,179,8,.08)", border: "1px solid rgba(234,179,8,.2)", borderRadius: ".5rem", fontSize: ".8rem", color: "var(--yellow)" }}>
                  ⚠️ {result.geminiResponse.disclaimer}
                </div>
              </div>

              {result.saved && <p style={{ fontSize: ".8rem", color: "var(--green)" }}>✅ Saved to history.</p>}
              {!result.saved && <p style={{ fontSize: ".8rem", color: "var(--muted)" }}>Session not saved (database unavailable).</p>}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
