// ============================================================
// Rule Engine — Stage 2: Pin Safety Check
// ============================================================
// Loads board-pin-rules.json and flags forbidden pin modes.

import boardPinRules from "@/data/board-pin-rules.json";
import type { DiagnosticInput, PinAssignment, RuleViolation } from "./types";

interface BoardPinRule {
  ruleId: string;
  boardId: string;
  boardName: string;
  pinGroup: string;
  pins: string[];
  forbiddenModes: string[];
  severity: "CRITICAL" | "WARNING" | "INFO";
  message: string;
  fixSuggestion: string;
}

const rules = boardPinRules as BoardPinRule[];

/** Resolve the MCU-0X board ID from a free-text board name. */
function resolveBoardId(boardName: string): string | null {
  const lower = boardName.toLowerCase();
  if (lower.includes("esp32-c6") || lower.includes("esp32c6")) return "MCU-01";
  if (lower.includes("esp32-s3") || lower.includes("esp32s3")) return "MCU-02";
  if (
    lower.includes("wroom") ||
    lower.includes("esp32-wroom") ||
    (lower.includes("esp32") && !lower.includes("c6") && !lower.includes("s3"))
  )
    return "MCU-03";
  if (lower.includes("uno")) return "MCU-04";
  if (lower.includes("nano")) return "MCU-05";
  if (lower.includes("pico") || lower.includes("rp2040")) return "MCU-06";
  return null;
}

export function checkPinSafety(input: DiagnosticInput): RuleViolation[] {
  const violations: RuleViolation[] = [];
  const boardId = resolveBoardId(input.board);
  if (!boardId) return violations;

  const applicableRules = rules.filter((r) => r.boardId === boardId);

  for (const assignment of input.pinAssignments) {
    const pinUpper = assignment.pin.toUpperCase();

    for (const rule of applicableRules) {
      // "ALL" pins means every assignment is subject to the rule
      const pinMatches =
        rule.pins.includes("ALL") ||
        rule.pins.some(
          (p) =>
            p.toUpperCase() === pinUpper ||
            // Handle aliases: GPIO34 == 34
            p.replace(/^GPIO/i, "") === pinUpper.replace(/^GPIO/i, "")
        );

      if (!pinMatches) continue;

      // Check if the mode is forbidden (empty forbiddenModes = any use is flagged)
      const modeForbidden =
        rule.forbiddenModes.length === 0 ||
        rule.forbiddenModes.includes(assignment.mode) ||
        rule.forbiddenModes.includes("5V_INPUT");

      if (!modeForbidden) continue;

      violations.push({
        ruleId: rule.ruleId,
        category: "PIN_SAFETY",
        severity: rule.severity,
        affectedComponents: [assignment.componentName],
        affectedPins: [assignment.pin],
        message: `Pin ${assignment.pin} (${assignment.mode}): ${rule.message}`,
        fixSuggestion: rule.fixSuggestion,
      });
    }
  }

  return violations;
}
