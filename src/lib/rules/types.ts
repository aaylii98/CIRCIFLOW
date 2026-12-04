// ============================================================
// Rule Engine — Shared Types
// ============================================================

export type Severity = "CRITICAL" | "WARNING" | "INFO";

export type RuleCategory =
  | "PIN_SAFETY"
  | "I2C_CONFLICT"
  | "VOLTAGE_LOGIC"
  | "PULL_UP_CALC"
  | "POWER_SAFETY"
  | "STOCK_SUBSTITUTION";

/** A single violation produced by the deterministic rule engine. */
export interface RuleViolation {
  ruleId: string;
  category: RuleCategory;
  severity: Severity;
  affectedComponents: string[];
  affectedPins?: string[];
  message: string;
  fixSuggestion: string;
}

// ── Stage 1 extra: substitution suggestion attached to a violation ────────────

export interface SubstitutionSuggestion {
  id: string;               // SUB-01 …
  substitute: string;       // replacement component name
  class: string;            // DROP_IN | CODE_AND_PIN_CHANGE | …
  caveats: string[];
  softwareImpact: string;
  lost: string;
  gained: string;
}

/** Extended violation used by Stage 1 (stock check). */
export interface StockViolation extends RuleViolation {
  category: "STOCK_SUBSTITUTION";
  availableQty: number;
  substitutions: SubstitutionSuggestion[];
}

// ── Input types ──────────────────────────────────────────────

export interface ComponentUsage {
  /** Name matching the inventory (e.g. "HC-SR04 Ultrasonic") */
  name: string;
  /** 7-bit I2C address(es) this component uses on the bus, e.g. ["0x68"] */
  i2cAddresses?: string[];
  /** Operating/supply voltage of the component output signal (e.g. 5 for 5V) */
  signalVoltage?: number;
  /** Logic voltage threshold the component requires as input */
  logicVoltage?: number;
  /** Whether this component has an onboard I2C pull-up resistor */
  hasOnboardPullup?: boolean;
  /** Pull-up resistor value in ohms (e.g. 4700 for 4.7 kΩ) */
  pullupOhms?: number;
  /**
   * Available quantity from inventory.
   * Supply this for Stage 1 stock checks; omit to skip the check.
   */
  availableQty?: number;
  /**
   * Whether this component requires an explicit series resistor
   * declared by the user (Stage 5 LED check).
   * Set false for a bare LED; true if the user has included a
   * current-limiting resistor in the design.
   */
  hasSeriesResistor?: boolean;
  /**
   * Whether this component is an inductive load (relay coil, DC motor,
   * solenoid). Used by Stage 5 inductive-load check.
   */
  isInductiveLoad?: boolean;
  /**
   * True when this component is connected directly to an MCU GPIO
   * with no driver transistor / MOSFET in between.
   * Required to trigger the DIRECT_INDUCTIVE_LOAD rule.
   */
  directGpioConnection?: boolean;
  /** Current draw in mA (used by Stage 5 power budget checks). */
  currentDraw_mA?: number;
  /**
   * Power rail this component draws from.
   * "3v3" | "5v" | "external" — used for HIGH_CURRENT_ON_3V3_RAIL.
   */
  powerRail?: "3v3" | "5v" | "external";
  /**
   * True if this is a high-stall-current servo or heater powered
   * from the MCU's USB 5V pin.  Triggers SERVO_ON_MCU_USB.
   */
  poweredFromMcuUsb?: boolean;
  /**
   * True when this component has its own independent power supply.
   * When multiple independent supplies are present and no common GND
   * is declared, MISSING_COMMON_GND fires.
   */
  independentPowerSupply?: boolean;
  /**
   * Lab code from the inventory (e.g. "LOG-01", "DSP-05").
   * Used by digital logic rules to identify specific IC families.
   */
  labCode?: string;
  /**
   * IC logic family name, e.g. "74HC", "74LS", "CD4".
   * Used for TTL_CMOS_LOGIC_MISMATCH and TTL_SUPPLY_UNDERVOLTAGE checks.
   */
  icFamily?: string;
  /**
   * Whether unused inputs on this CMOS IC are left floating.
   * Triggers FLOATING_CMOS_INPUT when true.
   */
  hasFloatingInputs?: boolean;
  /**
   * Whether async control pins (PRE_N / CLR_N) on a flip-flop are unconnected.
   * Triggers FF_FLOATING_ASYNC_CTRL when true.
   */
  hasFloatingAsyncCtrl?: boolean;
  /**
   * Whether a mechanical button is wired directly to the CLK pin of a flip-flop.
   * Triggers FF_UNDEBOUNCED_CLOCK when true.
   */
  hasUndebouncedClock?: boolean;
  /**
   * Whether this 7-segment display is driven without individual segment resistors.
   * Triggers SEVEN_SEG_NO_RESISTOR when true.
   */
  hasNoSegmentResistors?: boolean;
  /**
   * Whether a single shared resistor is used on the common pin instead of
   * individual per-segment resistors. Triggers SEVEN_SEG_SINGLE_COM_RES.
   */
  hasSingleCommonResistor?: boolean;
  /**
   * Display polarity type: "CA" = Common Anode, "CC" = Common Cathode.
   * Used with the driver's outputPolarity for SEVEN_SEG_POLARITY_MISMATCH.
   */
  displayPolarity?: "CA" | "CC";
  /**
   * BCD decoder output polarity: "active_low" (74LS47) or "active_high" (CD4511).
   * Paired with displayPolarity to detect SEVEN_SEG_POLARITY_MISMATCH.
   */
  decoderOutputPolarity?: "active_low" | "active_high";

}

export interface PinAssignment {
  /** Pin label as the user typed it, e.g. "GPIO34", "D0", "A4" */
  pin: string;
  /** Name of the component assigned to this pin */
  componentName: string;
  /** How the pin is being used */
  mode:
    | "OUTPUT"
    | "INPUT"
    | "INPUT_PULLUP"
    | "INPUT_PULLDOWN"
    | "I2C_SDA"
    | "I2C_SCL"
    | "SPI_MOSI"
    | "SPI_SCK"
    | "SPI_CS"
    | "UART_TX"
    | "UART_RX"
    | "PWM"
    | "ANALOG"
    | "5V_INPUT";
}

export interface DiagnosticInput {
  /** Board identifier matching the inventory lab_code or name */
  board: string;
  /** I2C bus clock speed in Hz (default 100000) */
  i2cClockHz?: number;
  /** Logic supply voltage of the MCU (3.3 or 5.0) */
  mcuLogicVoltage?: number;
  components: ComponentUsage[];
  pinAssignments: PinAssignment[];
  code?: string;
  errorDescription?: string;
  /**
   * Set true when the circuit has been explicitly wired with a shared
   * GND across all independent power supplies.
   * When false (default) and multiple independentPowerSupply components
   * are present, MISSING_COMMON_GND fires.
   */
  hasCommonGround?: boolean;
}
