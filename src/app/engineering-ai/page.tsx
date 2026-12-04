"use client";

import { useState } from "react";

type Finding = { rule?: string; severity?: string; explanation?: string };
type Violation = { ruleId: string; severity: string; message: string; fixSuggestion: string };
type Result = {
  violations: Violation[];
  geminiResponse: { findings: Finding[]; disclaimer: string };
  saved: boolean;
  error?: string;
};

const SCENARIOS: Record<string, { label: string; input: object }> = {
  led: {
    label: "1. Arduino Uno with an LED and no series resistor",
    input: {
      board: "Arduino Uno R3",
      mcuLogicVoltage: 5,
      components: [{ name: "5mm LED Assortment", labCode: "DSP-04", hasSeriesResistor: false, currentDraw_mA: 20 }],
      pinAssignments: [{ pin: "D13", componentName: "5mm LED Assortment", mode: "OUTPUT" }],
      errorDescription: "LED is very bright then stops working",
    },
  },
  i2c: {
    label: "2. ESP32 with MPU6050 and DS3231 both at 0x68",
    input: {
      board: "ESP32-WROOM-32 DevKit V1",
      mcuLogicVoltage: 3.3,
      i2cClockHz: 100000,
      components: [
        { name: "MPU6050 (GY-521 IMU)", i2cAddresses: ["0x68"], hasOnboardPullup: true, pullupOhms: 4700 },
        { name: "DS3231 Precision RTC", i2cAddresses: ["0x68"], hasOnboardPullup: true, pullupOhms: 4700 },
      ],
      pinAssignments: [
        { pin: "GPIO21", componentName: "MPU6050 (GY-521 IMU)", mode: "I2C_SDA" },
        { pin: "GPIO22", componentName: "MPU6050 (GY-521 IMU)", mode: "I2C_SCL" },
        { pin: "GPIO21", componentName: "DS3231 Precision RTC", mode: "I2C_SDA" },
        { pin: "GPIO22", componentName: "DS3231 Precision RTC", mode: "I2C_SCL" },
      ],
      errorDescription: "I2C scanner shows only one device",
    },
  },
  echo: {
    label: "3. ESP32-C6 with an HC-SR04 ECHO pin wired directly",
    input: {
      board: "ESP32-C6 DevKitC-1",
      mcuLogicVoltage: 3.3,
      components: [{ name: "HC-SR04 Ultrasonic Sensor", signalVoltage: 5, logicVoltage: 5 }],
      pinAssignments: [
        { pin: "GPIO2", componentName: "HC-SR04 Ultrasonic Sensor", mode: "INPUT" },
        { pin: "GPIO3", componentName: "HC-SR04 Ultrasonic Sensor", mode: "OUTPUT" },
      ],
      errorDescription: "Distance readings are random and the board gets hot",
    },
  },
};

const sevColor = (s?: string) =>
  s === "CRITICAL" ? "#ef4444" : s === "WARNING" ? "#f59e0b" : "#60a5fa";

export default function EngineeringAIPage() {
  const [scenario, setScenario] = useState("");
  const [text, setText] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<Result | null>(null);
  const [err, setErr] = useState("");

  function pick(key: string) {
    setScenario(key);
    setResult(null);
    setErr("");
    setText(key ? JSON.stringify(SCENARIOS[key].input, null, 2) : "");
  }

  async function run() {
    setErr("");
    setResult(null);
    let body;
    try {
      body = JSON.parse(text);
    } catch {
      setErr("The circuit description is not valid JSON.");
      return;
    }
    setLoading(true);
    try {
      const res = await fetch("/api/diagnose", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) setErr(data.error ?? "Request failed");
      else setResult(data);
    } catch (e) {
      setErr(String(e));
    }
    setLoading(false);
  }

  return (
    <div>
      <h1 style={{ fontSize: "1.5rem", fontWeight: 800, marginBottom: ".25rem" }}>🤖 Engineering AI</h1>
      <p style={{ opacity: 0.7, marginBottom: "1.25rem" }}>
        The rule engine checks your circuit first. The AI only explains what the rules found.
      </p>

      <div className="card" style={{ padding: "1rem", marginBottom: "1rem" }}>
        <label style={{ display: "block", marginBottom: ".4rem", fontWeight: 600 }}>Load example scenario</label>
        <select
          value={scenario}
          onChange={(e) => pick(e.target.value)}
          style={{ width: "100%", padding: ".6rem", borderRadius: 8, marginBottom: "1rem" }}
        >
          <option value="">Choose a scenario...</option>
          {Object.entries(SCENARIOS).map(([k, s]) => (
            <option key={k} value={k}>{s.label}</option>
          ))}
        </select>

        <label style={{ display: "block", marginBottom: ".4rem", fontWeight: 600 }}>
          Circuit description (board, components, pins)
        </label>
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={16}
          style={{ width: "100%", padding: ".6rem", borderRadius: 8, fontFamily: "monospace", fontSize: ".8rem" }}
          placeholder="Pick an example scenario above, or paste your own circuit."
        />
        <button
          onClick={run}
          disabled={loading || !text}
          style={{ marginTop: ".75rem", padding: ".7rem 1.4rem", borderRadius: 999, border: "none", fontWeight: 700, cursor: "pointer", background: "#8B5CF6", color: "#fff", boxShadow: "0 0 18px #8B5CF6aa" }}
        >
          {loading ? "Summoning..." : "Bring it to life 👻"}
        </button>
        {err && <p style={{ color: "#ef4444", marginTop: ".75rem" }}>⚠️ {err}</p>}
      </div>

      {result && (
        <div>
          <div className="card" style={{ padding: "1rem", marginBottom: "1rem" }}>
            <h2 style={{ fontWeight: 800, marginBottom: ".6rem" }}>🔎 Rule engine findings</h2>
            {result.violations.length === 0 && <p>No rule violations found.</p>}
            {result.violations.map((v, i) => (
              <div key={i} style={{ borderLeft: "4px solid " + sevColor(v.severity), padding: ".4rem .8rem", marginBottom: ".7rem" }}>
                <div style={{ fontWeight: 700 }}>
                  <span style={{ color: sevColor(v.severity) }}>[{v.severity}]</span> {v.ruleId}
                </div>
                <div>{v.message}</div>
                <div style={{ opacity: 0.8 }}>Fix: {v.fixSuggestion}</div>
              </div>
            ))}
          </div>

          <div className="card" style={{ padding: "1rem", marginBottom: "1rem" }}>
            <h2 style={{ fontWeight: 800, marginBottom: ".6rem" }}>✨ AI explanation</h2>
            {(result.geminiResponse?.findings ?? []).map((f, i) => (
              <p key={i} style={{ marginBottom: ".6rem" }}>
                <b style={{ color: sevColor(f.severity) }}>{f.rule}</b>: {f.explanation}
              </p>
            ))}
            <p style={{ opacity: 0.75, fontStyle: "italic" }}>{result.geminiResponse?.disclaimer}</p>
            <p style={{ marginTop: ".6rem", fontWeight: 700 }}>⚠️ Not verified on hardware</p>
            <p style={{ opacity: 0.75, marginTop: ".4rem" }}>
              {result.saved ? "Saved to History." : "Could not save to History."}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
