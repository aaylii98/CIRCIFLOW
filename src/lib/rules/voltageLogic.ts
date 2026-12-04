// ============================================================
// Rule Engine — Stage 3: Voltage & Logic Compatibility
// ============================================================
// Loads logic-rules.json and checks MCU ↔ peripheral voltage.

import logicRulesData from "@/data/logic-rules.json";
import type { DiagnosticInput, RuleViolation } from "./types";

interface VoltageRule {
  ruleId: string;
  mcuLogic: "3.3V" | "5V";
  peripheralSignal: string;
  fiveVoltTolerant: boolean;
  severity: "CRITICAL" | "WARNING" | "INFO";
  engineeringReason: string;
  solution: string;
}

const voltageRules = (logicRulesData as { voltageRules: VoltageRule[] })
  .voltageRules;

/**
 * Determine the MCU's logic voltage from the board name or the
 * explicit mcuLogicVoltage field on the input.
 */
function getMcuLogicVoltage(input: DiagnosticInput): number {
  if (input.mcuLogicVoltage) return input.mcuLogicVoltage;
  const lower = input.board.toLowerCase();
  // 5V boards
  if (lower.includes("uno") || lower.includes("nano")) return 5.0;
  // 3.3V boards
  return 3.3;
}

export function checkVoltageLogic(input: DiagnosticInput): RuleViolation[] {
  const violations: RuleViolation[] = [];
  const mcuV = getMcuLogicVoltage(input);

  for (const comp of input.components) {
    const compSignalV = comp.signalVoltage ?? 0;
    if (compSignalV === 0) continue;

    if (mcuV <= 3.3 && compSignalV >= 5) {
      // 3.3V MCU receiving a 5V signal
      const rule = voltageRules.find(
        (r) => r.ruleId === "VOLT_3V3_MCU_5V_OUTPUT"
      );
      if (!rule) continue;

      violations.push({
        ruleId: rule.ruleId,
        category: "VOLTAGE_LOGIC",
        severity: rule.severity,
        affectedComponents: [comp.name],
        message: `${comp.name} outputs ${compSignalV}V signal into a ${mcuV}V MCU GPIO. ${rule.engineeringReason}`,
        fixSuggestion: rule.solution,
      });
    } else if (mcuV >= 5 && compSignalV <= 3.3) {
      // 5V MCU driving a 3.3V peripheral
      const rule = voltageRules.find(
        (r) => r.ruleId === "VOLT_5V_MCU_3V3_PERIPHERAL"
      );
      if (!rule) continue;

      violations.push({
        ruleId: rule.ruleId,
        category: "VOLTAGE_LOGIC",
        severity: rule.severity,
        affectedComponents: [comp.name],
        message: `${comp.name} is a ${compSignalV}V peripheral connected to a ${mcuV}V MCU. ${rule.engineeringReason}`,
        fixSuggestion: rule.solution,
      });
    }
  }

  return violations;
}
