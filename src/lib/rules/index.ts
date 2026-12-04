// ============================================================
// Rule Engine — 6-Stage Pipeline Entry Point
// ============================================================
// Stage 1: Stock & Substitution (checkStockSubstitution)
// Stage 2: Pin Safety           (checkPinSafety)
// Stage 2b: Digital Logic ICs   (checkDigitalLogic)
// Stage 3: Voltage & Logic      (checkVoltageLogic)
// Stage 4: I2C Bus Audit        (checkI2CBus)
// Stage 5: Power & Protection   (checkPowerProtection)
// Stage 6: AI Explanation Layer — NOT part of this module;
//          /api/diagnose sends RuleViolation[] to Gemini as facts.
//
// Returns RuleViolation[] to be passed to Gemini.
// Gemini only explains the violations — it must not invent new rules.

export { checkStockSubstitution } from "./stockSubstitution";
export { checkPinSafety } from "./pinSafety";
export { checkDigitalLogic } from "./digitalLogic";
export { checkVoltageLogic } from "./voltageLogic";
export { checkI2CBus } from "./i2cAudit";
export { checkPowerProtection } from "./powerProtection";
export { normalizeI2CAddress, normalizeAddressList } from "./normalize";
export type {
  DiagnosticInput,
  RuleViolation,
  StockViolation,
  SubstitutionSuggestion,
  ComponentUsage,
  PinAssignment,
  Severity,
  RuleCategory,
} from "./types";

import { checkStockSubstitution } from "./stockSubstitution";
import { checkPinSafety } from "./pinSafety";
import { checkDigitalLogic } from "./digitalLogic";
import { checkVoltageLogic } from "./voltageLogic";
import { checkI2CBus } from "./i2cAudit";
import { checkPowerProtection } from "./powerProtection";
import type { DiagnosticInput, RuleViolation } from "./types";

/**
 * Run all deterministic rule engine stages in order and return
 * every violation found.  Pass the returned array to Gemini for
 * explanation — Gemini must not invent additional hardware rules.
 */
export function runRuleEngine(input: DiagnosticInput): RuleViolation[] {
  const violations: RuleViolation[] = [
    // Stage 1 — stock/substitution (opt-in: fires only when availableQty is set)
    ...checkStockSubstitution(input),
    // Stage 2 — board-specific MCU pin safety
    ...checkPinSafety(input),
    // Stage 2b — discrete digital logic IC & 7-segment rules
    ...checkDigitalLogic(input),
    // Stage 3 — MCU ↔ peripheral voltage compatibility
    ...checkVoltageLogic(input),
    // Stage 4 — I2C address conflicts + pull-up Req
    ...checkI2CBus(input),
    // Stage 5 — power & protection (LED, inductive, rail budget, GND)
    ...checkPowerProtection(input),
  ];

  // Deduplicate: same ruleId fired against the same first affected component
  // is reported only once.
  const seen = new Set<string>();
  return violations.filter((v) => {
    const key = `${v.ruleId}:${v.affectedComponents[0]}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}
