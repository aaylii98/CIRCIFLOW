// ============================================================
// Rule Engine — Stage 5: Power & Protection Check
// ============================================================
// Checks:
//  • PULLUP_LED_SERIES  — bare LED directly on GPIO, no series resistor
//  • DIRECT_INDUCTIVE_LOAD — relay/motor/solenoid wired straight to GPIO
//  • HIGH_CURRENT_ON_3V3_RAIL — total 3.3V draw exceeds MCU rail limit
//  • SERVO_ON_MCU_USB — high-stall servo / heater on MCU USB 5V pin
//  • MISSING_COMMON_GND — multiple independent supplies, no shared GND
//
// Rules are loaded from pullup-rules.json and logic-rules.json so
// a non-coder can tweak thresholds without touching TypeScript.

import pullupRulesData from "@/data/pullup-rules.json";
import logicRulesData from "@/data/logic-rules.json";
import type { DiagnosticInput, RuleViolation } from "./types";

// ── Type stubs for the JSON shapes we consume ────────────────

interface PullupRule {
  ruleId: string;
  circuit: string;
  resistorType: string;
  recommendedValue: string;
  severity: "CRITICAL" | "WARNING" | "INFO";
  triggerCondition: string;
}

interface PowerSafetyRule {
  ruleId: string;
  category: string;
  severity: "CRITICAL" | "WARNING" | "INFO";
  message: string;
  solution: string;
}

const pullupRules = pullupRulesData as PullupRule[];
const powerSafetyRules = (
  logicRulesData as { powerSafetyRules: PowerSafetyRule[] }
).powerSafetyRules;

// ── MCU-specific 3.3V rail current limits ───────────────────
// From spec §1.3: Uno/Nano 3.3V ≤ 40 mA, ESP32 DevKit 3.3V ≤ 300 mA.
const RAIL_LIMITS_MA: Record<string, number> = {
  "MCU-04": 40,   // Arduino Uno R3
  "MCU-05": 40,   // Arduino Nano
  "MCU-01": 300,  // ESP32-C6
  "MCU-02": 300,  // ESP32-S3
  "MCU-03": 300,  // ESP32-WROOM-32
  "MCU-06": 300,  // Raspberry Pi Pico
};
const DEFAULT_3V3_LIMIT_MA = 40; // conservative fallback

/** Resolve board to its MCU code for current-limit lookup. */
function resolveBoardId(boardName: string): string | null {
  const lower = boardName.toLowerCase();
  if (lower.includes("esp32-c6") || lower.includes("esp32c6")) return "MCU-01";
  if (lower.includes("esp32-s3") || lower.includes("esp32s3")) return "MCU-02";
  if (lower.includes("wroom") || (lower.includes("esp32") && !lower.includes("c6") && !lower.includes("s3")))
    return "MCU-03";
  if (lower.includes("uno")) return "MCU-04";
  if (lower.includes("nano")) return "MCU-05";
  if (lower.includes("pico") || lower.includes("rp2040")) return "MCU-06";
  return null;
}

// ── Helper: look up a pullup rule by ID ──────────────────────
function getPullupRule(id: string): PullupRule | undefined {
  return pullupRules.find((r) => r.ruleId === id);
}

function getPowerRule(id: string): PowerSafetyRule | undefined {
  return powerSafetyRules.find((r) => r.ruleId === id);
}

// ── LED names we recognise as bare LEDs ─────────────────────
const LED_KEYWORDS = ["led", "neopixel", "ws2812"];

function isLED(name: string): boolean {
  const lower = name.toLowerCase();
  return LED_KEYWORDS.some((kw) => lower.includes(kw));
}

// ── Inductive-load keywords ──────────────────────────────────
const INDUCTIVE_KEYWORDS = ["relay", "motor", "solenoid", "coil"];

function isInductiveLike(name: string): boolean {
  const lower = name.toLowerCase();
  return INDUCTIVE_KEYWORDS.some((kw) => lower.includes(kw));
}

// ── High-stall / high-current keywords ──────────────────────
const HIGH_CURRENT_MCU_USB_KEYWORDS = ["servo", "sg90", "mq-2", "mq2"];

function isHighCurrentOnUsb(name: string): boolean {
  const lower = name.toLowerCase();
  return HIGH_CURRENT_MCU_USB_KEYWORDS.some((kw) => lower.includes(kw));
}

// ============================================================
// Main check function
// ============================================================

export function checkPowerProtection(input: DiagnosticInput): RuleViolation[] {
  const violations: RuleViolation[] = [];

  // ── 5a: Bare LED without series resistor ─────────────────
  const ledRule = getPullupRule("PULLUP_LED_SERIES");

  for (const comp of input.components) {
    const looksLikeLed = isLED(comp.name);

    if (!looksLikeLed && !comp.isInductiveLoad && !comp.directGpioConnection) {
      // Skip non-LED, non-inductive components unless flags are set
    }

    if (looksLikeLed || (comp.name.toLowerCase().includes("led"))) {
      // Trigger when hasSeriesResistor is explicitly false,
      // OR when the flag is absent and name pattern strongly matches a bare LED.
      const bareFlag = comp.hasSeriesResistor === false;
      const unspecified = comp.hasSeriesResistor === undefined && looksLikeLed;

      if (bareFlag || unspecified) {
        const rule = ledRule ?? {
          severity: "CRITICAL" as const,
          triggerCondition:
            "An LED without a current-limiting resistor burns itself and the GPIO.",
          recommendedValue: "220–330 Ω at 5V; 100–220 Ω at 3.3V",
        };

        violations.push({
          ruleId: "PULLUP_LED_SERIES",
          category: "POWER_SAFETY",
          severity: rule.severity,
          affectedComponents: [comp.name],
          message: `${comp.name} appears to be connected without a series current-limiting resistor. ${rule.triggerCondition}`,
          fixSuggestion: `Add a series resistor: ${rule.recommendedValue}. R = (VGPIO − Vf) / If.`,
        });
      }
    }
  }

  // ── 5b: Direct inductive load on GPIO ────────────────────
  const inductiveRule = getPowerRule("DIRECT_INDUCTIVE_LOAD");

  for (const comp of input.components) {
    const inductiveName = isInductiveLike(comp.name);
    const directFlag =
      comp.directGpioConnection === true ||
      (comp.isInductiveLoad === true && comp.directGpioConnection !== false);

    if ((inductiveName || comp.isInductiveLoad) && directFlag) {
      const rule = inductiveRule ?? {
        severity: "CRITICAL" as const,
        message:
          "A relay coil, DC motor or solenoid cannot be connected directly to an MCU GPIO.",
        solution:
          "Use an IRLZ44N MOSFET (or 2N2222) with a 1N4007 flyback diode across the inductive load.",
      };

      violations.push({
        ruleId: "DIRECT_INDUCTIVE_LOAD",
        category: "POWER_SAFETY",
        severity: rule.severity,
        affectedComponents: [comp.name],
        message: `${comp.name} is an inductive load connected directly to a GPIO. ${rule.message}`,
        fixSuggestion: rule.solution,
      });
    }
  }

  // ── 5c: HIGH_CURRENT_ON_3V3_RAIL ─────────────────────────
  const boardId = resolveBoardId(input.board);
  const railLimitMa =
    (boardId ? RAIL_LIMITS_MA[boardId] : undefined) ?? DEFAULT_3V3_LIMIT_MA;

  const threeVoltThreeComponents = input.components.filter(
    (c) => c.powerRail === "3v3" && c.currentDraw_mA !== undefined
  );

  if (threeVoltThreeComponents.length > 0) {
    const totalMa = threeVoltThreeComponents.reduce(
      (sum, c) => sum + (c.currentDraw_mA ?? 0),
      0
    );

    if (totalMa > railLimitMa) {
      const rule = getPowerRule("HIGH_CURRENT_ON_3V3_RAIL");
      violations.push({
        ruleId: "HIGH_CURRENT_ON_3V3_RAIL",
        category: "POWER_SAFETY",
        severity: rule?.severity ?? "CRITICAL",
        affectedComponents: threeVoltThreeComponents.map((c) => c.name),
        message: `Total 3.3V rail current draw is ${totalMa} mA, exceeding the ${railLimitMa} mA limit for this board. ${rule?.message ?? ""}`,
        fixSuggestion:
          rule?.solution ??
          "Use an external AMS1117-3.3 or MB102 power module for 3.3V loads exceeding the MCU rail limit.",
      });
    }
  }

  // ── 5d: SERVO_ON_MCU_USB ─────────────────────────────────
  const servoRule = getPowerRule("SERVO_ON_MCU_USB");

  for (const comp of input.components) {
    const highCurrentOnUsb =
      comp.poweredFromMcuUsb === true ||
      (isHighCurrentOnUsb(comp.name) && comp.poweredFromMcuUsb !== false);

    if (highCurrentOnUsb) {
      violations.push({
        ruleId: "SERVO_ON_MCU_USB",
        category: "POWER_SAFETY",
        severity: servoRule?.severity ?? "WARNING",
        affectedComponents: [comp.name],
        message: `${comp.name} is powered from the MCU USB 5V pin. ${servoRule?.message ?? "High-stall components cause brownout resets."}`,
        fixSuggestion:
          servoRule?.solution ??
          "Use an external 5V supply (MB102 / LM2596); share GND with the MCU.",
      });
    }
  }

  // ── 5e: MISSING_COMMON_GND ───────────────────────────────
  const independentSupplies = input.components.filter(
    (c) => c.independentPowerSupply === true
  );

  if (independentSupplies.length > 0 && input.hasCommonGround !== true) {
    const rule = getPowerRule("MISSING_COMMON_GND");
    violations.push({
      ruleId: "MISSING_COMMON_GND",
      category: "POWER_SAFETY",
      severity: rule?.severity ?? "CRITICAL",
      affectedComponents: independentSupplies.map((c) => c.name),
      message: `${independentSupplies.length} component(s) have independent power supplies but no common GND is declared. ${rule?.message ?? ""}`,
      fixSuggestion:
        rule?.solution ??
        "Connect all GND rails (MCU GND, external supply GND, motor driver GND) together at a single common point.",
    });
  }

  return violations;
}
