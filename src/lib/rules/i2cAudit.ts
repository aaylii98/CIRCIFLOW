// ============================================================
// Rule Engine — Stage 4: I2C Bus Audit
// ============================================================
// Detects address conflicts, 8-bit address entry, and
// parallel pull-up Req overload.

import i2cDevicesData from "@/data/i2c-devices.json";
import pullupRulesData from "@/data/pullup-rules.json";
import { normalizeAddressList } from "./normalize";
import type { ComponentUsage, DiagnosticInput, RuleViolation } from "./types";

interface I2CDevice {
  componentName: string;
  labCode: string | null;
  defaultAddress: string;
  alternativeAddresses: string[];
  canChangeAddress: boolean;
  changeMethod: string;
  commonConflicts: string[];
  conflictSolution: string;
  hasOnboardPullup: boolean;
  pullupValue: string | null;
}

interface PullupRule {
  ruleId: string;
  formula?: string;
  thresholds?: { "3.3V": number; "5.0V": number };
}

const i2cDevices = (i2cDevicesData as { devices: I2CDevice[] }).devices;
const eightBitMap = (
  i2cDevicesData as { eightBitToSevenBit: Record<string, string> }
).eightBitToSevenBit;

const pullupRules = pullupRulesData as PullupRule[];
const overloadRule = pullupRules.find((r) => r.ruleId === "PULLUP_I2C_OVERLOAD");
const missingPullupRule = pullupRules.find(
  (r) => r.ruleId === "PULLUP_I2C_MISSING"
);

/** Parse a pull-up string like "4.7k" or "10k" to ohms. */
function parsePullupOhms(value: string): number {
  if (!value) return Infinity;
  const lower = value.toLowerCase().trim();
  const match = lower.match(/([\d.]+)\s*k/);
  if (match) return parseFloat(match[1]) * 1000;
  const plain = parseFloat(lower);
  return isNaN(plain) ? Infinity : plain;
}

/** Compute parallel equivalent resistance: R_eq = 1 / Σ(1/Ri) */
function parallelReq(resistances: number[]): number {
  const sum = resistances.reduce((acc, r) => acc + (r > 0 ? 1 / r : 0), 0);
  return sum > 0 ? 1 / sum : Infinity;
}

/** Look up the I2C device record for a component name (fuzzy match). */
function findI2CDevice(name: string): I2CDevice | undefined {
  const lower = name.toLowerCase();
  return i2cDevices.find((d) => lower.includes(d.componentName.toLowerCase()));
}

export function checkI2CBus(input: DiagnosticInput): RuleViolation[] {
  const violations: RuleViolation[] = [];

  // Only process components that are using I2C
  const i2cComponents = input.components.filter(
    (c) => c.i2cAddresses && c.i2cAddresses.length > 0
  );

  if (i2cComponents.length === 0) return violations;

  // ── 8-bit address normalization ───────────────────────────
  const addressMap = new Map<string, ComponentUsage[]>(); // normalized addr → components

  for (const comp of i2cComponents) {
    const rawAddrs = comp.i2cAddresses ?? [];
    const { normalized, eightBitViolations } = normalizeAddressList(rawAddrs);

    for (const ev of eightBitViolations) {
      violations.push({
        ruleId: "I2C_8BIT_ADDRESS",
        category: "I2C_CONFLICT",
        severity: "WARNING",
        affectedComponents: [comp.name],
        message: `Address ${ev.original} is an 8-bit write address. The 7-bit I2C address is ${ev.normalized}. Use ${ev.normalized} in your code.`,
        fixSuggestion: `Change your code from Wire.begin(${ev.original}) to Wire.begin(${ev.normalized}). The back of the OLED/module may print the 8-bit address; always use the 7-bit form in software.`,
      });
    }

    for (const addr of normalized) {
      const existing = addressMap.get(addr) ?? [];
      existing.push(comp);
      addressMap.set(addr, existing);
    }
  }

  // ── Address conflict detection ────────────────────────────
  for (const [addr, comps] of addressMap.entries()) {
    if (comps.length < 2) continue;

    // Determine if any device in the conflict can change its address
    const deviceRecords = comps.map((c) => findI2CDevice(c.name));
    const anyCanChange = deviceRecords.some(
      (d) => d?.canChangeAddress ?? false
    );

    const severity = anyCanChange ? "WARNING" : "CRITICAL";
    const names = comps.map((c) => c.name);

    // Build solution from device records
    const solutions = deviceRecords
      .map((d) => d?.conflictSolution)
      .filter(Boolean);
    const solution =
      solutions.length > 0
        ? solutions.join(" ")
        : "Use a TCA9548A I2C multiplexer or a second I2C bus (Wire1).";

    violations.push({
      ruleId: "I2C_CONFLICT",
      category: "I2C_CONFLICT",
      severity,
      affectedComponents: names,
      message: `I2C address conflict at ${addr}: ${names.join(" and ")} share the same address on the bus.`,
      fixSuggestion: solution,
    });
  }

  // ── Missing pull-up check ─────────────────────────────────
  const anyHasPullup = i2cComponents.some((c) => c.hasOnboardPullup === true);
  if (!anyHasPullup && missingPullupRule) {
    violations.push({
      ruleId: "PULLUP_I2C_MISSING",
      category: "PULL_UP_CALC",
      severity: "CRITICAL",
      affectedComponents: i2cComponents.map((c) => c.name),
      message:
        "No I2C module on this bus has an onboard pull-up resistor. The I2C bus will not function without pull-ups on SDA and SCL.",
      fixSuggestion:
        "Add external 4.7 kΩ pull-up resistors from SDA → VCC and SCL → VCC (use 2.2–3.3 kΩ for 400 kHz).",
    });
  }

  // ── Parallel pull-up Req overload ─────────────────────────
  if (overloadRule) {
    const mcuV = input.mcuLogicVoltage ?? 3.3;
    const threshold =
      mcuV <= 3.3
        ? overloadRule.thresholds?.["3.3V"] ?? 1000
        : overloadRule.thresholds?.["5.0V"] ?? 1600;

    // Collect all pull-up resistors present on the bus
    const pullupResistances: number[] = [];

    for (const comp of i2cComponents) {
      if (!comp.hasOnboardPullup) continue;

      let ohms = comp.pullupOhms;
      if (!ohms) {
        // Look up from i2c-devices.json
        const device = findI2CDevice(comp.name);
        if (device?.pullupValue) {
          ohms = parsePullupOhms(device.pullupValue);
        }
      }
      if (ohms && ohms > 0 && isFinite(ohms)) {
        pullupResistances.push(ohms);
      }
    }

    if (pullupResistances.length >= 4) {
      const req = parallelReq(pullupResistances);
      if (req < threshold) {
        violations.push({
          ruleId: "PULLUP_I2C_OVERLOAD",
          category: "PULL_UP_CALC",
          severity: "WARNING",
          affectedComponents: i2cComponents.map((c) => c.name),
          message: `I2C bus has ${pullupResistances.length} modules with onboard pull-ups. Parallel equivalent resistance Req ≈ ${Math.round(req)} Ω is below the ${threshold} Ω minimum for a ${mcuV}V bus. Sensors may fail to pull the line LOW (IOL > 3 mA).`,
          fixSuggestion:
            "Do not add external pull-up resistors. Desolder redundant onboard pull-ups from some modules, or split devices onto separate buses using a TCA9548A.",
        });
      }
    }
  }

  return violations;
}
