// ============================================================
// Rule Engine — Stage 1: Stock & Substitution Check
// ============================================================
// For every component in the input, checks availableQty.
// When qty == 0, looks up substitutions from substitutions.json
// and returns a StockViolation with the full caveat list.

import substitutionsData from "@/data/substitutions.json";
import type {
  DiagnosticInput,
  StockViolation,
  SubstitutionSuggestion,
} from "./types";

interface SubstitutionEntry {
  id: string;
  outOfStock: string;
  substitute: string;
  class: string;
  caveats: string[];
  softwareImpact: string;
  lost: string;
  gained: string;
}

const substitutions = substitutionsData as SubstitutionEntry[];

/** Case-insensitive substring match between component name and substitution key. */
function matchesOutOfStock(componentName: string, entry: SubstitutionEntry): boolean {
  return (
    entry.outOfStock.toLowerCase() === componentName.toLowerCase() ||
    componentName.toLowerCase().includes(entry.outOfStock.toLowerCase()) ||
    entry.outOfStock.toLowerCase().includes(componentName.toLowerCase())
  );
}

export function checkStockSubstitution(input: DiagnosticInput): StockViolation[] {
  const violations: StockViolation[] = [];

  for (const comp of input.components) {
    // Skip if availableQty was not supplied — Stage 1 is opt-in
    if (comp.availableQty === undefined) continue;

    if (comp.availableQty > 0) continue;

    // Find all matching substitution entries
    const matches = substitutions.filter((entry) =>
      matchesOutOfStock(comp.name, entry)
    );

    const suggestions: SubstitutionSuggestion[] = matches.map((m) => ({
      id: m.id,
      substitute: m.substitute,
      class: m.class,
      caveats: m.caveats,
      softwareImpact: m.softwareImpact,
      lost: m.lost,
      gained: m.gained,
    }));

    const hasSubstitutes = suggestions.length > 0;

    violations.push({
      ruleId: "STOCK_OUT_OF_STOCK",
      category: "STOCK_SUBSTITUTION",
      severity: hasSubstitutes ? "WARNING" : "CRITICAL",
      affectedComponents: [comp.name],
      availableQty: comp.availableQty,
      substitutions: suggestions,
      message: hasSubstitutes
        ? `${comp.name} is out of stock (qty = 0). ${suggestions.length} substitute(s) available.`
        : `${comp.name} is out of stock (qty = 0) with no known substitutes.`,
      fixSuggestion: hasSubstitutes
        ? `Consider: ${suggestions.map((s) => `${s.substitute} (${s.class})`).join("; ")}. Review caveats before substituting.`
        : "Order new stock. No drop-in substitute is currently defined.",
    });
  }

  return violations;
}
