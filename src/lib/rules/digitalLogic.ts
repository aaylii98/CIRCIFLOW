// ============================================================
// Rule Engine — Stage 2b: Digital Logic IC & 7-Segment Rules
// ============================================================
// Implements the 9 rules from docs/electronics-spec-v2.md §5.1.
// Loads rule text from src/data/digital-logic-rules.json so a
// non-coder can update messages without touching TypeScript.
//
// Rule triggers are determined by explicit flags on ComponentUsage
// (hasFloatingInputs, hasFloatingAsyncCtrl, etc.) or by component
// name / labCode / icFamily pattern matching.

import digitalLogicRulesData from "@/data/digital-logic-rules.json";
import type { DiagnosticInput, RuleViolation } from "./types";

// ── Type stub for the JSON rule shape ────────────────────────
interface DigitalLogicRule {
  ruleId: string;
  category: string;
  severity: "CRITICAL" | "WARNING" | "INFO";
  message: string;
  fixSuggestion: string;
  appliesToComponents?: string[];
  appliesToFamilies?: string[];
  driverFamily?: string;
  receiverFamily?: string;
  condition?: {
    anyOf?: Array<{ driverId: string; displayId: string }>;
  };
}

const dlRules = digitalLogicRulesData as DigitalLogicRule[];

function getRule(id: string): DigitalLogicRule | undefined {
  return dlRules.find((r) => r.ruleId === id);
}

// ── Name/labCode pattern helpers ─────────────────────────────

const TTL_FAMILIES = ["74ls", "74ls00", "74ls47", "74ls76", "74ls48"];
const HC_FAMILIES = ["74hc", "74hct"];
const CMOS_FAMILIES = ["74hc", "cd4", "cd4511"];
const FLIP_FLOP_NAMES = ["74hc74", "74ls76", "flip-flop", "flipflop", "ff"];
const SEVEN_SEG_NAMES = ["7-segment", "7segment", "dsp-05", "dsp-06", "seven seg", "seg display"];
const LOGIC_IC_NAMES = ["74hc", "74ls", "cd4", "nand", "nor", "xor", "gate", "log-0"];
const NE555_NAMES = ["ne555", "555", "log-07"];

function matchesFamily(name: string, labCode: string | undefined, icFamily: string | undefined, keywords: string[]): boolean {
  const hay = [name, labCode ?? "", icFamily ?? ""].join(" ").toLowerCase();
  return keywords.some((kw) => hay.includes(kw));
}

function isTTL(name: string, labCode?: string, icFamily?: string): boolean {
  return matchesFamily(name, labCode, icFamily, TTL_FAMILIES);
}

function isHCCMOS(name: string, labCode?: string, icFamily?: string): boolean {
  return matchesFamily(name, labCode, icFamily, HC_FAMILIES) ||
    matchesFamily(name, labCode, icFamily, CMOS_FAMILIES);
}

function isFlipFlop(name: string, labCode?: string): boolean {
  return matchesFamily(name, labCode, undefined, FLIP_FLOP_NAMES);
}

function isSevenSeg(name: string, labCode?: string): boolean {
  return matchesFamily(name, labCode, undefined, SEVEN_SEG_NAMES);
}

function isLogicIC(name: string, labCode?: string): boolean {
  return matchesFamily(name, labCode, undefined, LOGIC_IC_NAMES);
}

// ============================================================
// Main check function
// ============================================================

export function checkDigitalLogic(input: DiagnosticInput): RuleViolation[] {
  const violations: RuleViolation[] = [];

  for (const comp of input.components) {
    const name = comp.name;
    const labCode = comp.labCode;
    const icFamily = comp.icFamily;

    // ── R1: FLOATING_CMOS_INPUT ─────────────────────────────
    // Fires when: flag explicitly true, OR name matches CMOS IC
    // and hasFloatingInputs is not explicitly false.
    if (
      comp.hasFloatingInputs === true ||
      (comp.hasFloatingInputs === undefined &&
        isHCCMOS(name, labCode, icFamily) &&
        isLogicIC(name, labCode))
    ) {
      const rule = getRule("FLOATING_CMOS_INPUT");
      if (rule) {
        violations.push({
          ruleId: rule.ruleId,
          category: "POWER_SAFETY",
          severity: rule.severity,
          affectedComponents: [name],
          message: `${name}: ${rule.message}`,
          fixSuggestion: rule.fixSuggestion,
        });
      }
    }

    // ── R2: FF_FLOATING_ASYNC_CTRL ──────────────────────────
    if (
      comp.hasFloatingAsyncCtrl === true ||
      (comp.hasFloatingAsyncCtrl === undefined && isFlipFlop(name, labCode))
    ) {
      const rule = getRule("FF_FLOATING_ASYNC_CTRL");
      if (rule) {
        violations.push({
          ruleId: rule.ruleId,
          category: "POWER_SAFETY",
          severity: rule.severity,
          affectedComponents: [name],
          affectedPins: ["PRE_N", "CLR_N"],
          message: `${name}: ${rule.message}`,
          fixSuggestion: rule.fixSuggestion,
        });
      }
    }

    // ── R3: FF_UNDEBOUNCED_CLOCK ────────────────────────────
    if (comp.hasUndebouncedClock === true) {
      const rule = getRule("FF_UNDEBOUNCED_CLOCK");
      if (rule) {
        violations.push({
          ruleId: rule.ruleId,
          category: "POWER_SAFETY",
          severity: rule.severity,
          affectedComponents: [name],
          affectedPins: ["CLK"],
          message: `${name}: ${rule.message}`,
          fixSuggestion: rule.fixSuggestion,
        });
      }
    }

    // ── R4: SEVEN_SEG_NO_RESISTOR ───────────────────────────
    if (
      comp.hasNoSegmentResistors === true ||
      (comp.hasNoSegmentResistors === undefined && isSevenSeg(name, labCode))
    ) {
      const rule = getRule("SEVEN_SEG_NO_RESISTOR");
      if (rule) {
        violations.push({
          ruleId: rule.ruleId,
          category: "POWER_SAFETY",
          severity: rule.severity,
          affectedComponents: [name],
          message: `${name}: ${rule.message}`,
          fixSuggestion: rule.fixSuggestion,
        });
      }
    }

    // ── R5: SEVEN_SEG_SINGLE_COM_RES ────────────────────────
    if (comp.hasSingleCommonResistor === true) {
      const rule = getRule("SEVEN_SEG_SINGLE_COM_RES");
      if (rule) {
        violations.push({
          ruleId: rule.ruleId,
          category: "POWER_SAFETY",
          severity: rule.severity,
          affectedComponents: [name],
          message: `${name}: ${rule.message}`,
          fixSuggestion: rule.fixSuggestion,
        });
      }
    }

    // ── R7: TTL_CMOS_LOGIC_MISMATCH ─────────────────────────
    // Fires when this component is a 74LS TTL driver and there is
    // at least one 74HC CMOS receiver elsewhere in the circuit.
    if (isTTL(name, labCode, icFamily)) {
      const hasHCReceiver = input.components.some(
        (other) =>
          other !== comp &&
          isHCCMOS(other.name, other.labCode, other.icFamily) &&
          isLogicIC(other.name, other.labCode)
      );
      if (hasHCReceiver) {
        const rule = getRule("TTL_CMOS_LOGIC_MISMATCH");
        if (rule) {
          const hcNames = input.components
            .filter((o) => o !== comp && isHCCMOS(o.name, o.labCode, o.icFamily) && isLogicIC(o.name, o.labCode))
            .map((o) => o.name);
          violations.push({
            ruleId: rule.ruleId,
            category: "POWER_SAFETY",
            severity: rule.severity,
            affectedComponents: [name, ...hcNames],
            message: `${name} (74LS TTL output) → ${hcNames.join(", ")} (74HC CMOS input): ${rule.message}`,
            fixSuggestion: rule.fixSuggestion,
          });
        }
      }
    }

    // ── R8: TTL_SUPPLY_UNDERVOLTAGE ─────────────────────────
    // Fires when a 74LS component is in a circuit where the MCU logic
    // voltage is 3.3V (inferred from board name or mcuLogicVoltage).
    if (isTTL(name, labCode, icFamily)) {
      const mcuV = input.mcuLogicVoltage ?? inferMcuVoltage(input.board);
      if (mcuV < 4.75) {
        const rule = getRule("TTL_SUPPLY_UNDERVOLTAGE");
        if (rule) {
          violations.push({
            ruleId: rule.ruleId,
            category: "POWER_SAFETY",
            severity: rule.severity,
            affectedComponents: [name],
            message: `${name} is a 74LS (TTL) IC in a ${mcuV}V circuit. ${rule.message}`,
            fixSuggestion: rule.fixSuggestion,
          });
        }
      }
    }

    // ── R9: MISSING_IC_DECOUPLING ───────────────────────────
    if (isLogicIC(name, labCode) && !matchesFamily(name, labCode, undefined, NE555_NAMES)) {
      const rule = getRule("MISSING_IC_DECOUPLING");
      if (rule) {
        violations.push({
          ruleId: rule.ruleId,
          category: "POWER_SAFETY",
          severity: rule.severity,
          affectedComponents: [name],
          message: `${name}: ${rule.message}`,
          fixSuggestion: rule.fixSuggestion,
        });
      }
    }
  }

  // ── R6: SEVEN_SEG_POLARITY_MISMATCH ─────────────────────
  // Cross-component check: needs both a decoder and a display present.
  checkPolarityMismatch(input, violations);

  return violations;
}

// ── Polarity mismatch: cross-component check ─────────────────

function checkPolarityMismatch(input: DiagnosticInput, violations: RuleViolation[]): void {
  const rule = getRule("SEVEN_SEG_POLARITY_MISMATCH");
  if (!rule) return;

  // Find all decoders and displays in the circuit
  const decoders = input.components.filter(
    (c) => c.decoderOutputPolarity !== undefined ||
           matchesFamily(c.name, c.labCode, undefined, ["74ls47", "log-05", "cd4511", "log-06"])
  );
  const displays = input.components.filter(
    (c) => c.displayPolarity !== undefined || isSevenSeg(c.name, c.labCode)
  );

  for (const decoder of decoders) {
    for (const display of displays) {
      // Determine decoder output type
      const decoderIsActiveLow =
        decoder.decoderOutputPolarity === "active_low" ||
        matchesFamily(decoder.name, decoder.labCode, undefined, ["74ls47", "log-05"]);

      // Determine display polarity
      const displayIsCC =
        display.displayPolarity === "CC" ||
        matchesFamily(display.name, display.labCode, undefined, ["dsp-05", "(cc)", "common cathode"]);
      const displayIsCA =
        display.displayPolarity === "CA" ||
        matchesFamily(display.name, display.labCode, undefined, ["dsp-06", "(ca)", "common anode"]);

      // 74LS47 (active-LOW) + Common Cathode (CC) → MISMATCH
      if (decoderIsActiveLow && displayIsCC) {
        violations.push({
          ruleId: rule.ruleId,
          category: "POWER_SAFETY",
          severity: rule.severity,
          affectedComponents: [decoder.name, display.name],
          message: `${decoder.name} (active-LOW outputs) paired with ${display.name} (Common Cathode). ${rule.message}`,
          fixSuggestion: rule.fixSuggestion,
        });
      }

      // CD4511 (active-HIGH) + Common Anode (CA) → MISMATCH
      if (!decoderIsActiveLow && displayIsCA) {
        violations.push({
          ruleId: rule.ruleId,
          category: "POWER_SAFETY",
          severity: rule.severity,
          affectedComponents: [decoder.name, display.name],
          message: `${decoder.name} (active-HIGH outputs) paired with ${display.name} (Common Anode). ${rule.message}`,
          fixSuggestion: rule.fixSuggestion,
        });
      }
    }
  }
}

// ── Helper: infer MCU voltage from board name ────────────────
function inferMcuVoltage(boardName: string): number {
  const lower = boardName.toLowerCase();
  if (lower.includes("uno") || lower.includes("nano")) return 5.0;
  return 3.3; // conservative: ESP32, Pico etc.
}
