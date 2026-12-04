// ============================================================
// Rule Engine — Stage 0: Normalization helpers
// ============================================================

/** Map of 8-bit write addresses → 7-bit addresses (from spec §1.2). */
const EIGHT_BIT_TO_SEVEN_BIT: Record<string, string> = {
  "0x78": "0x3c",
  "0x7a": "0x3d",
};

/**
 * Normalizes an I2C address to 7-bit lowercase hex.
 * Handles 8-bit write addresses (0x78 → 0x3c, 0x7a → 0x3d).
 */
export function normalizeI2CAddress(raw: string): {
  normalized: string;
  wasEightBit: boolean;
  original: string;
} {
  const lower = raw.trim().toLowerCase();
  if (EIGHT_BIT_TO_SEVEN_BIT[lower]) {
    return {
      normalized: EIGHT_BIT_TO_SEVEN_BIT[lower],
      wasEightBit: true,
      original: raw,
    };
  }
  return { normalized: lower, wasEightBit: false, original: raw };
}

/** Normalizes all I2C addresses in a list, returning violations for 8-bit entries. */
export function normalizeAddressList(addresses: string[]): {
  normalized: string[];
  eightBitViolations: Array<{ original: string; normalized: string }>;
} {
  const normalized: string[] = [];
  const eightBitViolations: Array<{ original: string; normalized: string }> = [];

  for (const addr of addresses) {
    const result = normalizeI2CAddress(addr);
    normalized.push(result.normalized);
    if (result.wasEightBit) {
      eightBitViolations.push({
        original: result.original,
        normalized: result.normalized,
      });
    }
  }

  return { normalized, eightBitViolations };
}
