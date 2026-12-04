// ============================================================
// Rule Engine — Unit Tests
// Feature: circiflow-ghost-lab
// ============================================================
import { describe, it, expect } from "vitest";
import { runRuleEngine } from "../rules/index";
import { normalizeI2CAddress } from "../rules/normalize";
import type { DiagnosticInput } from "../rules/types";

// ── Test 1: ESP32 GPIO34 used as OUTPUT (input-only pin) ────
describe("Pin Safety — ESP32 Classic GPIO34 as OUTPUT", () => {
  it("flags CRITICAL when GPIO34 is used as OUTPUT on ESP32-WROOM-32", () => {
    const input: DiagnosticInput = {
      board: "ESP32-WROOM-32 DevKit V1",
      components: [{ name: "5mm LED Assortment" }],
      pinAssignments: [
        { pin: "GPIO34", componentName: "5mm LED Assortment", mode: "OUTPUT" },
      ],
    };

    const violations = runRuleEngine(input);
    const pinViolation = violations.find(
      (v) =>
        v.ruleId === "ESP32_CLASSIC_INPUT_ONLY_OUTPUT" &&
        v.affectedPins?.includes("GPIO34")
    );

    expect(pinViolation).toBeDefined();
    expect(pinViolation?.severity).toBe("CRITICAL");
    expect(pinViolation?.category).toBe("PIN_SAFETY");
  });

  it("does NOT flag GPIO34 when used as INPUT (read-only use is valid)", () => {
    const input: DiagnosticInput = {
      board: "ESP32-WROOM-32 DevKit V1",
      components: [{ name: "Button" }],
      pinAssignments: [
        { pin: "GPIO34", componentName: "Button", mode: "INPUT" },
      ],
    };

    const violations = runRuleEngine(input);
    // INPUT is not in the forbidden modes for INPUT_ONLY_NO_PULLUP rule
    const pinViolation = violations.find(
      (v) =>
        v.ruleId === "ESP32_CLASSIC_INPUT_ONLY_OUTPUT" &&
        v.affectedPins?.includes("GPIO34")
    );

    expect(pinViolation).toBeUndefined();
  });
});

// ── Test 2: MPU6050 and DS3231 both at 0x68 ─────────────────
describe("I2C Conflict — MPU6050 + DS3231 both at 0x68", () => {
  it("flags CRITICAL I2C conflict when MPU6050 and DS3231 share address 0x68", () => {
    const input: DiagnosticInput = {
      board: "Arduino Uno R3",
      components: [
        {
          name: "MPU6050 (GY-521 IMU)",
          i2cAddresses: ["0x68"],
          hasOnboardPullup: true,
          pullupOhms: 4700,
        },
        {
          name: "DS3231 Precision RTC",
          i2cAddresses: ["0x68"],
          hasOnboardPullup: true,
          pullupOhms: 4700,
        },
      ],
      pinAssignments: [],
    };

    const violations = runRuleEngine(input);
    const conflictViolation = violations.find(
      (v) => v.ruleId === "I2C_CONFLICT"
    );

    expect(conflictViolation).toBeDefined();
    expect(conflictViolation?.severity).toBe("CRITICAL"); // DS3231 address is fixed → CRITICAL
    expect(conflictViolation?.affectedComponents).toContain(
      "MPU6050 (GY-521 IMU)"
    );
    expect(conflictViolation?.affectedComponents).toContain(
      "DS3231 Precision RTC"
    );
  });

  it("does NOT flag a conflict when MPU6050 uses 0x69 and DS3231 uses 0x68", () => {
    const input: DiagnosticInput = {
      board: "Arduino Uno R3",
      components: [
        {
          name: "MPU6050 (GY-521 IMU)",
          i2cAddresses: ["0x69"],
          hasOnboardPullup: true,
          pullupOhms: 4700,
        },
        {
          name: "DS3231 Precision RTC",
          i2cAddresses: ["0x68"],
          hasOnboardPullup: true,
          pullupOhms: 4700,
        },
      ],
      pinAssignments: [],
    };

    const violations = runRuleEngine(input);
    const conflictViolation = violations.find(
      (v) => v.ruleId === "I2C_CONFLICT"
    );

    expect(conflictViolation).toBeUndefined();
  });
});

// ── Test 3: 5V HC-SR04 ECHO into ESP32-C6 GPIO ──────────────
describe("Voltage Logic — HC-SR04 5V ECHO into ESP32-C6", () => {
  it("flags CRITICAL voltage mismatch when HC-SR04 (5V signal) connects to ESP32-C6 (3.3V)", () => {
    const input: DiagnosticInput = {
      board: "ESP32-C6 DevKitC-1",
      mcuLogicVoltage: 3.3,
      components: [
        {
          name: "HC-SR04 Ultrasonic",
          signalVoltage: 5, // ECHO pin returns 5V
        },
      ],
      pinAssignments: [
        {
          pin: "GPIO5",
          componentName: "HC-SR04 Ultrasonic",
          mode: "INPUT",
        },
      ],
    };

    const violations = runRuleEngine(input);
    const voltViolation = violations.find(
      (v) => v.ruleId === "VOLT_3V3_MCU_5V_OUTPUT"
    );

    expect(voltViolation).toBeDefined();
    expect(voltViolation?.severity).toBe("CRITICAL");
    expect(voltViolation?.affectedComponents).toContain("HC-SR04 Ultrasonic");
  });

  it("does NOT flag when HC-SR04 is used with a 5V MCU", () => {
    const input: DiagnosticInput = {
      board: "Arduino Uno R3",
      mcuLogicVoltage: 5.0,
      components: [
        {
          name: "HC-SR04 Ultrasonic",
          signalVoltage: 5,
        },
      ],
      pinAssignments: [
        {
          pin: "D7",
          componentName: "HC-SR04 Ultrasonic",
          mode: "INPUT",
        },
      ],
    };

    const violations = runRuleEngine(input);
    const voltViolation = violations.find(
      (v) => v.ruleId === "VOLT_3V3_MCU_5V_OUTPUT"
    );

    expect(voltViolation).toBeUndefined();
  });
});

// ── Test 4: OLED address 0x78 (8-bit) normalization ─────────
describe("I2C 8-bit Address Normalization — OLED 0x78", () => {
  it("normalizeI2CAddress maps 0x78 → 0x3C with wasEightBit=true", () => {
    const result = normalizeI2CAddress("0x78");
    expect(result.normalized).toBe("0x3c");
    expect(result.wasEightBit).toBe(true);
    expect(result.original).toBe("0x78");
  });

  it("normalizeI2CAddress maps 0x7A → 0x3D with wasEightBit=true", () => {
    const result = normalizeI2CAddress("0x7A");
    expect(result.normalized).toBe("0x3d");
    expect(result.wasEightBit).toBe(true);
  });

  it("normalizeI2CAddress leaves 0x3C unchanged", () => {
    const result = normalizeI2CAddress("0x3C");
    expect(result.normalized).toBe("0x3c");
    expect(result.wasEightBit).toBe(false);
  });

  it("produces an I2C_8BIT_ADDRESS WARNING violation when 0x78 is submitted", () => {
    const input: DiagnosticInput = {
      board: "Arduino Uno R3",
      components: [
        {
          name: 'SSD1306 0.96" OLED',
          i2cAddresses: ["0x78"], // user entered 8-bit address
          hasOnboardPullup: true,
          pullupOhms: 4700,
        },
      ],
      pinAssignments: [],
    };

    const violations = runRuleEngine(input);
    const eightBitViolation = violations.find(
      (v) => v.ruleId === "I2C_8BIT_ADDRESS"
    );

    expect(eightBitViolation).toBeDefined();
    expect(eightBitViolation?.severity).toBe("WARNING");
    expect(eightBitViolation?.message).toContain("0x3c");
  });
});

// ── Test 5: Bare LED without series resistor (Stage 5) ───────
describe("Power Protection — LED without series resistor", () => {
  it("flags CRITICAL when an LED component has hasSeriesResistor=false", () => {
    const input: DiagnosticInput = {
      board: "Arduino Uno R3",
      components: [
        {
          name: "5mm LED Assortment",
          hasSeriesResistor: false, // explicitly declared — no resistor
        },
      ],
      pinAssignments: [
        { pin: "D3", componentName: "5mm LED Assortment", mode: "OUTPUT" },
      ],
    };

    const violations = runRuleEngine(input);
    const ledViolation = violations.find(
      (v) => v.ruleId === "PULLUP_LED_SERIES"
    );

    expect(ledViolation).toBeDefined();
    expect(ledViolation?.severity).toBe("CRITICAL");
    expect(ledViolation?.category).toBe("POWER_SAFETY");
    expect(ledViolation?.affectedComponents).toContain("5mm LED Assortment");
    expect(ledViolation?.fixSuggestion).toMatch(/220/); // should mention resistor value
  });

  it("does NOT flag when LED has hasSeriesResistor=true", () => {
    const input: DiagnosticInput = {
      board: "Arduino Uno R3",
      components: [
        {
          name: "5mm LED Assortment",
          hasSeriesResistor: true, // resistor is present
        },
      ],
      pinAssignments: [
        { pin: "D3", componentName: "5mm LED Assortment", mode: "OUTPUT" },
      ],
    };

    const violations = runRuleEngine(input);
    const ledViolation = violations.find(
      (v) => v.ruleId === "PULLUP_LED_SERIES"
    );

    expect(ledViolation).toBeUndefined();
  });
});

// ── Test 6: Relay coil wired directly to GPIO (Stage 5) ──────
describe("Power Protection — Relay coil directly on GPIO", () => {
  it("flags CRITICAL DIRECT_INDUCTIVE_LOAD for relay on GPIO", () => {
    const input: DiagnosticInput = {
      board: "ESP32-C6 DevKitC-1",
      components: [
        {
          name: "5V 1-Ch Opto Relay",
          isInductiveLoad: true,
          directGpioConnection: true,
        },
      ],
      pinAssignments: [
        { pin: "GPIO10", componentName: "5V 1-Ch Opto Relay", mode: "OUTPUT" },
      ],
    };

    const violations = runRuleEngine(input);
    const inductiveViolation = violations.find(
      (v) => v.ruleId === "DIRECT_INDUCTIVE_LOAD"
    );

    expect(inductiveViolation).toBeDefined();
    expect(inductiveViolation?.severity).toBe("CRITICAL");
    expect(inductiveViolation?.category).toBe("POWER_SAFETY");
    expect(inductiveViolation?.affectedComponents).toContain(
      "5V 1-Ch Opto Relay"
    );
    expect(inductiveViolation?.fixSuggestion).toMatch(/MOSFET|transistor/i);
  });

  it("flags DIRECT_INDUCTIVE_LOAD when component name contains 'relay'", () => {
    // Test that name-based detection works without explicit flags
    const input: DiagnosticInput = {
      board: "Arduino Uno R3",
      components: [
        {
          name: "5V relay module",
          // isInductiveLoad and directGpioConnection inferred from name
          directGpioConnection: true,
        },
      ],
      pinAssignments: [
        { pin: "D7", componentName: "5V relay module", mode: "OUTPUT" },
      ],
    };

    const violations = runRuleEngine(input);
    const inductiveViolation = violations.find(
      (v) => v.ruleId === "DIRECT_INDUCTIVE_LOAD"
    );

    expect(inductiveViolation).toBeDefined();
    expect(inductiveViolation?.severity).toBe("CRITICAL");
  });

  it("does NOT flag when directGpioConnection=false (driver in between)", () => {
    const input: DiagnosticInput = {
      board: "Arduino Uno R3",
      components: [
        {
          name: "5V 1-Ch Opto Relay",
          isInductiveLoad: true,
          directGpioConnection: false, // MOSFET driver is used
        },
      ],
      pinAssignments: [
        { pin: "D7", componentName: "5V 1-Ch Opto Relay", mode: "OUTPUT" },
      ],
    };

    const violations = runRuleEngine(input);
    const inductiveViolation = violations.find(
      (v) => v.ruleId === "DIRECT_INDUCTIVE_LOAD"
    );

    expect(inductiveViolation).toBeUndefined();
  });
});

// ── Test 7: Stock out-of-stock with substitution (Stage 1) ───
describe("Stock Substitution — out of stock component", () => {
  it("flags WARNING with substitutions when HC-SR04 qty=0", () => {
    const input: DiagnosticInput = {
      board: "Arduino Uno R3",
      components: [
        {
          name: "HC-SR04 Ultrasonic",
          availableQty: 0,
        },
      ],
      pinAssignments: [],
    };

    const violations = runRuleEngine(input);
    const stockViolation = violations.find(
      (v) => v.ruleId === "STOCK_OUT_OF_STOCK"
    );

    expect(stockViolation).toBeDefined();
    expect(stockViolation?.category).toBe("STOCK_SUBSTITUTION");
    expect(stockViolation?.affectedComponents).toContain("HC-SR04 Ultrasonic");
    // Should reference a substitute (VL53L0X is defined in substitutions.json)
    expect(stockViolation?.fixSuggestion).toMatch(/VL53L0X|substitute/i);
  });

  it("does NOT fire when availableQty is not supplied (opt-in check)", () => {
    const input: DiagnosticInput = {
      board: "Arduino Uno R3",
      components: [{ name: "HC-SR04 Ultrasonic" }], // no availableQty
      pinAssignments: [],
    };

    const violations = runRuleEngine(input);
    const stockViolation = violations.find(
      (v) => v.ruleId === "STOCK_OUT_OF_STOCK"
    );

    expect(stockViolation).toBeUndefined();
  });
});

// ── Test 8: MISSING_COMMON_GND (Stage 5) ─────────────────────
describe("Power Protection — Missing common ground", () => {
  it("flags CRITICAL when multiple independent supplies without common GND", () => {
    const input: DiagnosticInput = {
      board: "Arduino Uno R3",
      components: [
        {
          name: "L298N Dual H-Bridge",
          independentPowerSupply: true,
        },
        {
          name: "MB102 Breadboard PSU",
          independentPowerSupply: true,
        },
      ],
      pinAssignments: [],
      hasCommonGround: false,
    };

    const violations = runRuleEngine(input);
    const gndViolation = violations.find(
      (v) => v.ruleId === "MISSING_COMMON_GND"
    );

    expect(gndViolation).toBeDefined();
    expect(gndViolation?.severity).toBe("CRITICAL");
    expect(gndViolation?.affectedComponents).toContain("L298N Dual H-Bridge");
  });

  it("does NOT flag when hasCommonGround=true", () => {
    const input: DiagnosticInput = {
      board: "Arduino Uno R3",
      components: [
        { name: "L298N Dual H-Bridge", independentPowerSupply: true },
      ],
      pinAssignments: [],
      hasCommonGround: true, // user confirmed GND is shared
    };

    const violations = runRuleEngine(input);
    const gndViolation = violations.find(
      (v) => v.ruleId === "MISSING_COMMON_GND"
    );

    expect(gndViolation).toBeUndefined();
  });
});
