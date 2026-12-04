// ============================================================
// Rule Engine — Digital Logic & 7-Segment Tests
// Feature: circiflow-ghost-lab (electronics-spec-v2.md §5.1)
// ============================================================
import { describe, it, expect } from "vitest";
import { runRuleEngine } from "../rules/index";
import type { DiagnosticInput } from "../rules/types";

// ── Test 1: FLOATING_CMOS_INPUT — 74HC00 unused inputs ───────
describe("Digital Logic — FLOATING_CMOS_INPUT", () => {
  it("flags CRITICAL when 74HC00 has floating inputs (explicit flag)", () => {
    const input: DiagnosticInput = {
      board: "Arduino Uno R3",
      components: [
        {
          name: "74HC00 Quad 2-In NAND",
          labCode: "LOG-01",
          icFamily: "74HC",
          hasFloatingInputs: true,
        },
      ],
      pinAssignments: [],
    };

    const violations = runRuleEngine(input);
    const v = violations.find((v) => v.ruleId === "FLOATING_CMOS_INPUT");

    expect(v).toBeDefined();
    expect(v?.severity).toBe("CRITICAL");
    expect(v?.affectedComponents).toContain("74HC00 Quad 2-In NAND");
  });

  it("fires for CMOS name match when hasFloatingInputs is undefined", () => {
    const input: DiagnosticInput = {
      board: "ESP32-C6 DevKitC-1",
      components: [{ name: "74HC00 Quad 2-In NAND", labCode: "LOG-01" }],
      pinAssignments: [],
    };

    const violations = runRuleEngine(input);
    expect(violations.find((v) => v.ruleId === "FLOATING_CMOS_INPUT")).toBeDefined();
  });

  it("does NOT flag when hasFloatingInputs=false", () => {
    const input: DiagnosticInput = {
      board: "Arduino Uno R3",
      components: [
        {
          name: "74HC00 Quad 2-In NAND",
          labCode: "LOG-01",
          hasFloatingInputs: false, // explicitly tied
        },
      ],
      pinAssignments: [],
    };

    const violations = runRuleEngine(input);
    expect(violations.find((v) => v.ruleId === "FLOATING_CMOS_INPUT")).toBeUndefined();
  });
});

// ── Test 2: FF_FLOATING_ASYNC_CTRL — 74HC74 PRE_N / CLR_N ────
describe("Digital Logic — FF_FLOATING_ASYNC_CTRL", () => {
  it("flags CRITICAL for 74HC74 when async ctrl pins are floating (explicit flag)", () => {
    const input: DiagnosticInput = {
      board: "Arduino Uno R3",
      components: [
        {
          name: "74HC74 Dual D Flip-Flop",
          labCode: "LOG-03",
          hasFloatingAsyncCtrl: true,
        },
      ],
      pinAssignments: [],
    };

    const violations = runRuleEngine(input);
    const v = violations.find((v) => v.ruleId === "FF_FLOATING_ASYNC_CTRL");

    expect(v).toBeDefined();
    expect(v?.severity).toBe("CRITICAL");
    expect(v?.affectedPins).toContain("PRE_N");
    expect(v?.affectedPins).toContain("CLR_N");
  });

  it("fires by name pattern for 74HC74 (hasFloatingAsyncCtrl undefined)", () => {
    const input: DiagnosticInput = {
      board: "Arduino Uno R3",
      components: [{ name: "74HC74 Dual D Flip-Flop", labCode: "LOG-03" }],
      pinAssignments: [],
    };

    const violations = runRuleEngine(input);
    expect(violations.find((v) => v.ruleId === "FF_FLOATING_ASYNC_CTRL")).toBeDefined();
  });

  it("does NOT flag when hasFloatingAsyncCtrl=false (pins tied to VCC)", () => {
    const input: DiagnosticInput = {
      board: "Arduino Uno R3",
      components: [
        {
          name: "74HC74 Dual D Flip-Flop",
          labCode: "LOG-03",
          hasFloatingAsyncCtrl: false,
        },
      ],
      pinAssignments: [],
    };

    const violations = runRuleEngine(input);
    expect(violations.find((v) => v.ruleId === "FF_FLOATING_ASYNC_CTRL")).toBeUndefined();
  });
});

// ── Test 3: FF_UNDEBOUNCED_CLOCK — button direct to CLK ──────
describe("Digital Logic — FF_UNDEBOUNCED_CLOCK", () => {
  it("flags WARNING when button is wired directly to CLK of a flip-flop", () => {
    const input: DiagnosticInput = {
      board: "Arduino Uno R3",
      components: [
        {
          name: "74HC74 Dual D Flip-Flop",
          labCode: "LOG-03",
          hasFloatingAsyncCtrl: false, // suppress other FF violation
          hasUndebouncedClock: true,
        },
      ],
      pinAssignments: [],
    };

    const violations = runRuleEngine(input);
    const v = violations.find((v) => v.ruleId === "FF_UNDEBOUNCED_CLOCK");

    expect(v).toBeDefined();
    expect(v?.severity).toBe("WARNING");
    expect(v?.affectedPins).toContain("CLK");
    expect(v?.fixSuggestion).toMatch(/RC|debounce|Schmitt/i);
  });

  it("does NOT flag when hasUndebouncedClock is not set", () => {
    const input: DiagnosticInput = {
      board: "Arduino Uno R3",
      components: [
        {
          name: "74HC74 Dual D Flip-Flop",
          labCode: "LOG-03",
          hasFloatingAsyncCtrl: false,
        },
      ],
      pinAssignments: [],
    };

    const violations = runRuleEngine(input);
    expect(violations.find((v) => v.ruleId === "FF_UNDEBOUNCED_CLOCK")).toBeUndefined();
  });
});

// ── Test 4: SEVEN_SEG_NO_RESISTOR ────────────────────────────
describe("Digital Logic — SEVEN_SEG_NO_RESISTOR", () => {
  it("flags CRITICAL when 7-segment display has no segment resistors (explicit flag)", () => {
    const input: DiagnosticInput = {
      board: "Arduino Uno R3",
      components: [
        {
          name: "7-Segment Display (CC)",
          labCode: "DSP-05",
          displayPolarity: "CC",
          hasNoSegmentResistors: true,
        },
      ],
      pinAssignments: [],
    };

    const violations = runRuleEngine(input);
    const v = violations.find((v) => v.ruleId === "SEVEN_SEG_NO_RESISTOR");

    expect(v).toBeDefined();
    expect(v?.severity).toBe("CRITICAL");
    expect(v?.fixSuggestion).toMatch(/220|330/);
  });

  it("fires by name match when hasNoSegmentResistors is undefined", () => {
    const input: DiagnosticInput = {
      board: "Arduino Uno R3",
      components: [{ name: "7-Segment Display (CA)", labCode: "DSP-06" }],
      pinAssignments: [],
    };

    const violations = runRuleEngine(input);
    expect(violations.find((v) => v.ruleId === "SEVEN_SEG_NO_RESISTOR")).toBeDefined();
  });
});

// ── Test 5: SEVEN_SEG_SINGLE_COM_RES ─────────────────────────
describe("Digital Logic — SEVEN_SEG_SINGLE_COM_RES", () => {
  it("flags WARNING when a single common-pin resistor is used", () => {
    const input: DiagnosticInput = {
      board: "Arduino Uno R3",
      components: [
        {
          name: "7-Segment Display (CC)",
          labCode: "DSP-05",
          hasNoSegmentResistors: false,  // per-segment resistors declared absent,
          hasSingleCommonResistor: true, // but a single common resistor is used
        },
      ],
      pinAssignments: [],
    };

    const violations = runRuleEngine(input);
    const v = violations.find((v) => v.ruleId === "SEVEN_SEG_SINGLE_COM_RES");

    expect(v).toBeDefined();
    expect(v?.severity).toBe("WARNING");
  });
});

// ── Test 6: SEVEN_SEG_POLARITY_MISMATCH ──────────────────────
describe("Digital Logic — SEVEN_SEG_POLARITY_MISMATCH", () => {
  it("flags CRITICAL when 74LS47 (active-LOW) is paired with CC display", () => {
    const input: DiagnosticInput = {
      board: "Arduino Uno R3",
      components: [
        {
          name: "74LS47 BCD-to-7-Seg Decoder",
          labCode: "LOG-05",
          decoderOutputPolarity: "active_low",
          hasFloatingInputs: false,
        },
        {
          name: "7-Segment Display (CC)",
          labCode: "DSP-05",
          displayPolarity: "CC",
          hasNoSegmentResistors: false,
        },
      ],
      pinAssignments: [],
    };

    const violations = runRuleEngine(input);
    const v = violations.find((v) => v.ruleId === "SEVEN_SEG_POLARITY_MISMATCH");

    expect(v).toBeDefined();
    expect(v?.severity).toBe("CRITICAL");
    expect(v?.affectedComponents).toContain("74LS47 BCD-to-7-Seg Decoder");
    expect(v?.affectedComponents).toContain("7-Segment Display (CC)");
  });

  it("flags CRITICAL when CD4511 (active-HIGH) is paired with CA display", () => {
    const input: DiagnosticInput = {
      board: "Arduino Uno R3",
      components: [
        {
          name: "CD4511 BCD-to-7-Seg Decoder",
          labCode: "LOG-06",
          decoderOutputPolarity: "active_high",
          hasFloatingInputs: false,
        },
        {
          name: "7-Segment Display (CA)",
          labCode: "DSP-06",
          displayPolarity: "CA",
          hasNoSegmentResistors: false,
        },
      ],
      pinAssignments: [],
    };

    const violations = runRuleEngine(input);
    const v = violations.find((v) => v.ruleId === "SEVEN_SEG_POLARITY_MISMATCH");

    expect(v).toBeDefined();
    expect(v?.severity).toBe("CRITICAL");
  });

  it("does NOT flag when 74LS47 is correctly paired with CA display", () => {
    const input: DiagnosticInput = {
      board: "Arduino Uno R3",
      components: [
        {
          name: "74LS47 BCD-to-7-Seg Decoder",
          labCode: "LOG-05",
          decoderOutputPolarity: "active_low",
          hasFloatingInputs: false,
        },
        {
          name: "7-Segment Display (CA)",
          labCode: "DSP-06",
          displayPolarity: "CA",
          hasNoSegmentResistors: false,
        },
      ],
      pinAssignments: [],
    };

    const violations = runRuleEngine(input);
    expect(violations.find((v) => v.ruleId === "SEVEN_SEG_POLARITY_MISMATCH")).toBeUndefined();
  });
});

// ── Test 7: TTL_CMOS_LOGIC_MISMATCH ──────────────────────────
describe("Digital Logic — TTL_CMOS_LOGIC_MISMATCH", () => {
  it("flags WARNING when 74LS00 (TTL) drives a 74HC00 (CMOS) input", () => {
    const input: DiagnosticInput = {
      board: "Arduino Uno R3",
      components: [
        {
          name: "74LS00 Quad 2-In NAND",
          labCode: "LOG-02",
          icFamily: "74LS",
          hasFloatingInputs: false,
        },
        {
          name: "74HC00 Quad 2-In NAND",
          labCode: "LOG-01",
          icFamily: "74HC",
          hasFloatingInputs: false,
        },
      ],
      pinAssignments: [],
    };

    const violations = runRuleEngine(input);
    const v = violations.find((v) => v.ruleId === "TTL_CMOS_LOGIC_MISMATCH");

    expect(v).toBeDefined();
    expect(v?.severity).toBe("WARNING");
    expect(v?.affectedComponents).toContain("74LS00 Quad 2-In NAND");
    expect(v?.affectedComponents).toContain("74HC00 Quad 2-In NAND");
    expect(v?.fixSuggestion).toMatch(/74HCT|pull-up/i);
  });
});

// ── Test 8: TTL_SUPPLY_UNDERVOLTAGE ──────────────────────────
describe("Digital Logic — TTL_SUPPLY_UNDERVOLTAGE", () => {
  it("flags CRITICAL when 74LS00 is used with a 3.3V ESP32 board", () => {
    const input: DiagnosticInput = {
      board: "ESP32-C6 DevKitC-1",
      mcuLogicVoltage: 3.3,
      components: [
        {
          name: "74LS00 Quad 2-In NAND",
          labCode: "LOG-02",
          icFamily: "74LS",
          hasFloatingInputs: false,
        },
      ],
      pinAssignments: [],
    };

    const violations = runRuleEngine(input);
    const v = violations.find((v) => v.ruleId === "TTL_SUPPLY_UNDERVOLTAGE");

    expect(v).toBeDefined();
    expect(v?.severity).toBe("CRITICAL");
    expect(v?.fixSuggestion).toMatch(/5V|74HC/i);
  });

  it("does NOT flag when 74LS00 is used with a 5V Arduino Uno", () => {
    const input: DiagnosticInput = {
      board: "Arduino Uno R3",
      mcuLogicVoltage: 5.0,
      components: [
        {
          name: "74LS00 Quad 2-In NAND",
          labCode: "LOG-02",
          icFamily: "74LS",
          hasFloatingInputs: false,
        },
      ],
      pinAssignments: [],
    };

    const violations = runRuleEngine(input);
    expect(violations.find((v) => v.ruleId === "TTL_SUPPLY_UNDERVOLTAGE")).toBeUndefined();
  });
});

// ── Test 9: MISSING_IC_DECOUPLING ────────────────────────────
describe("Digital Logic — MISSING_IC_DECOUPLING", () => {
  it("flags INFO for any logic IC (74HC74)", () => {
    const input: DiagnosticInput = {
      board: "Arduino Uno R3",
      components: [
        {
          name: "74HC74 Dual D Flip-Flop",
          labCode: "LOG-03",
          hasFloatingAsyncCtrl: false,
        },
      ],
      pinAssignments: [],
    };

    const violations = runRuleEngine(input);
    const v = violations.find((v) => v.ruleId === "MISSING_IC_DECOUPLING");

    expect(v).toBeDefined();
    expect(v?.severity).toBe("INFO");
    expect(v?.fixSuggestion).toMatch(/100 nF|0.1/i);
  });
});
