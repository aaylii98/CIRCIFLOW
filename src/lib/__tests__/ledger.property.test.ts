// ============================================================
// Ledger Property Tests (fast-check)
// Feature: circiflow-ghost-lab
// Property 1: Available_Quantity equals sum of ledger deltas
// Property 8: Reservation clamps to available and never overdraws
// ============================================================
import { describe, it, expect } from "vitest";
import * as fc from "fast-check";

// ── Pure functions under test ────────────────────────────────

/** Available quantity = sum of all quantity_delta values in the ledger. */
function computeAvailableQuantity(deltas: number[]): number {
  return deltas.reduce((sum, d) => sum + d, 0);
}

/**
 * Compute the quantity actually reserved (clamped to available)
 * and return the new available quantity.
 * Mirrors the PL/pgSQL reserve_components() logic.
 */
function simulateReservation(
  availableQty: number,
  requiredQty: number
): { reserved: number; remaining: number } {
  const reserved = Math.min(requiredQty, availableQty);
  const remaining = availableQty - reserved;
  return { reserved, remaining };
}

// ── Property 1: Available_Quantity equals arithmetic sum ─────
describe("Property 1: computeAvailableQuantity = sum of deltas", () => {
  it("holds for any sequence of integer deltas (100 runs)", () => {
    // Feature: circiflow-ghost-lab, Property 1: Available_Quantity equals sum of ledger deltas
    fc.assert(
      fc.property(
        fc.array(fc.integer({ min: -10000, max: 10000 }), { maxLength: 50 }),
        (deltas) => {
          const expected = deltas.reduce((s, d) => s + d, 0);
          const actual = computeAvailableQuantity(deltas);
          return actual === expected;
        }
      ),
      { numRuns: 100 }
    );
  });

  it("returns 0 for an empty ledger", () => {
    expect(computeAvailableQuantity([])).toBe(0);
  });

  it("handles alternating positive and negative deltas", () => {
    fc.assert(
      fc.property(
        fc.array(fc.integer({ min: 1, max: 100 }), {
          minLength: 2,
          maxLength: 20,
        }),
        (positives) => {
          // Build alternating +N / -N ledger — net should be 0 or ±last
          const deltas = positives.flatMap((p) => [p, -p]);
          return computeAvailableQuantity(deltas) === 0;
        }
      ),
      { numRuns: 100 }
    );
  });
});

// ── Property 8: Reservation clamps and never overdraws ───────
describe("Property 8: simulateReservation clamps and never overdraws", () => {
  it("reserved qty = min(available, required) for all non-negative inputs (100 runs)", () => {
    // Feature: circiflow-ghost-lab, Property 8: Reservation clamps to available and never overdraws
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 1000 }),  // availableQty
        fc.integer({ min: 1, max: 1000 }),  // requiredQty
        (available, required) => {
          const { reserved, remaining } = simulateReservation(
            available,
            required
          );

          // Reserved is exactly the minimum
          if (reserved !== Math.min(available, required)) return false;

          // Remaining is never negative
          if (remaining < 0) return false;

          // Remaining + reserved = original available
          if (remaining + reserved !== available) return false;

          return true;
        }
      ),
      { numRuns: 100 }
    );
  });

  it("when available = 0, reserved = 0 and remaining = 0", () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 1000 }),
        (required) => {
          const { reserved, remaining } = simulateReservation(0, required);
          return reserved === 0 && remaining === 0;
        }
      ),
      { numRuns: 50 }
    );
  });

  it("when available >= required, full quantity is reserved", () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 500 }),   // required
        fc.integer({ min: 0, max: 500 }),   // extra stock above required
        (required, extra) => {
          const available = required + extra;
          const { reserved, remaining } = simulateReservation(
            available,
            required
          );
          return reserved === required && remaining === extra;
        }
      ),
      { numRuns: 100 }
    );
  });
});
