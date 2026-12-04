# CIRCIFLOW • TECHNICAL SPECIFICATION & KIRO DEVELOPER HANDOFF DOCUMENT

## Electronics Domain Expert Specification (v2: includes digital logic, flip-flops and 7-segment rules in section 5)

**Rule Engine Validation Logic, 36-Component University Laboratory Inventory and Component Substitution Rules**

This document defines the electronic validation logic of the CIRCIFLOW rule engine, real university laboratory inventory data (seed data), and substitution rules for out-of-stock components, in a deterministic structure that can be transferred directly into software.

---

## 1. Rule Engine Specification (Rule Engine Rules)

Before any artificial intelligence (LLM) call, the rule engine deterministically checks the circuit connections in four layers. Every rule has a fixed severity level:

- **CRITICAL (Blocker):** Risk of hardware burnout (magic smoke), boot lock-up, or a circuit that absolutely will not work.
- **WARNING (Risk):** Unstable operation, Wi-Fi/Timer conflict, borderline logic threshold, or risk of electrical noise.
- **INFO (Best Practice):** The circuit works, but a safer and cleaner engineering practice is recommended.

### 1.1. Microcontroller Pin Safety Rules

#### A. ESP32-C6 (DevKitC-1 / WROOM-1 — RISC-V, 3.3V, Wi-Fi 6 & Zigbee/Thread)

| Pin Group | Pins | Severity | Technical Rule and Restriction | Kiro Recommendation / Solution |
|---|---|---|---|---|
| Internal SPI Flash (`FLASH_RESERVED`) | GPIO24 – GPIO30 | CRITICAL | Connected to the internal SPI flash memory. Using them causes an immediate crash and reset. | Never use these pins; pick a free general-purpose GPIO. |
| Boot Strapping (`STRAPPING_BOOT`) | GPIO8, GPIO9 | CRITICAL | Determines the boot mode at reset (8=1, 9=1: SPI Boot; 8=1, 9=0: Download; 8=0: Invalid). An external pull-down or low-impedance load locks the board (GPIO8 is also the onboard RGB LED). | Avoid connecting input/output sensors; if unavoidable, guarantee it stays HIGH at boot time. |
| Strapping (JTAG) (`STRAPPING_MINOR`) | GPIO4, GPIO5, GPIO15 | WARNING | GPIO4/5 select SDIO/JTAG, GPIO15 controls the ROM boot message. A fixed external pull-up/down can change boot behavior. | If a free alternative pin exists (GPIO1–3, GPIO18–23), prefer those first. |
| Native USB JTAG (`USB_RESERVED`) | GPIO12 (D-), GPIO13 (D+) | WARNING | Used for code upload and Serial Monitor over the built-in USB-C. If a GPIO is assigned, USB disconnects. | If you debug over USB, do not connect external circuits to these pins. |
| UART0 (Console) (`UART0_CONSOLE`) | GPIO16 (TX0), GPIO17 (RX0) | WARNING | Default serial port and flashing line. A connected module can block uploading. | Route external UART devices to other GPIOs using UART1. |
| ADC Limit (`ADC1_ONLY`) | GPIO0 – GPIO6 | INFO | Only ADC1 exists (no ADC conflict with Wi-Fi). GPIO7 and above cannot do analog reads. | Connect analog sensors only to GPIO0 – GPIO6. |
| Logic & Current (`ELECTRICAL_LIMIT`) | All GPIOs | CRITICAL | No GPIO is 5V tolerant (Vmax = 3.6 V). Recommended max current per pin is 20 mA (absolute 40 mA). | Use a voltage divider or logic level shifter with 5V sensors. |

#### B. ESP32-S3 (DevKitC-1 / WROOM-1 — Dual-Core Xtensa, 3.3V, USB OTG)

| Pin Group | Pins | Severity | Technical Rule and Restriction | Kiro Recommendation / Solution |
|---|---|---|---|---|
| Internal SPI Flash (`FLASH_RESERVED`) | GPIO26 – GPIO32 | CRITICAL | Internal SPI flash lines. User access is forbidden. | Leave the flash pins completely free. |
| Octal PSRAM (`PSRAM_RESERVED`) | GPIO33 – GPIO37 | CRITICAL | Reserved for PSRAM on modules with Octal PSRAM such as N8R8 / N16R8 (free on boards without PSRAM). | If the board is an Octal PSRAM (R8) variant, GPIO33–37 absolutely cannot be used. |
| Flash Voltage Pin (`STRAPPING_CRITICAL`) | GPIO45 | CRITICAL | Selects the VDD_SPI flash voltage (0=3.3V, 1=1.8V). On a board with 3.3V flash, if it is pulled HIGH at boot, the board will not start. | Do not connect an external pull-up or any component that drives HIGH at startup to GPIO45. |
| Boot Strapping (`STRAPPING_BOOT`) | GPIO0, GPIO3, GPIO46 | WARNING | GPIO0 sets the boot mode (LOW=Download). GPIO46 has an internal pull-down; if pulled HIGH, it causes a boot conflict. GPIO3 selects JTAG. | Move buttons or sensors to safe pins (GPIO4–18, GPIO38–42). |
| ADC2 + Wi-Fi (`ADC2_WIFI_CONFLICT`) | GPIO11 – GPIO20 | WARNING | These are ADC2 pins. While Wi-Fi is active, ADC2 analog reads cannot be done (hardware conflict). | If you use Wi-Fi, connect analog sensors only to ADC1 (GPIO1–10). |
| Native USB OTG (`USB_RESERVED`) | GPIO19 (D-), GPIO20 (D+) | WARNING | Line for programming and serial communication directly over the USB port. | If you use native USB, leave GPIO19/20 free. |
| UART0 (`UART0_CONSOLE`) | GPIO43 (TX), GPIO44 (RX) | WARNING | Serial console pins connected to the USB-UART bridge. | Map external UART sensors to different pins using UART1/2. |

#### C. Classic ESP32 (ESP32-WROOM-32 / DevKit V1 — The Most Common Board in University Labs)

| Pin Group | Pins | Severity | Technical Rule and Restriction | Kiro Recommendation / Solution |
|---|---|---|---|---|
| Internal SPI Flash (`FLASH_RESERVED`) | GPIO6 – GPIO11 | CRITICAL | Connected to the internal flash memory; using them produces boot loops / crashes. | GPIO6–11 absolutely cannot be used. |
| Input-Only Pins (`INPUT_ONLY_NO_PULLUP`) | GPIO34, 35, 36 (VP), 39 (VN) | CRITICAL | Cannot be OUTPUT! They have NO internal pull-up/pull-down resistors (`INPUT_PULLUP` does not work). An LED, relay, I2C or SPI MOSI cannot be connected. | Move outputs to GPIO16–33; if you connect a button, add an external 10 kΩ resistor. |
| Flash Voltage Pin (`STRAPPING_CRITICAL`) | GPIO12 (MTDI) | CRITICAL | If pulled HIGH at boot, it sets the flash voltage to 1.8V and a 3.3V module will not start (`invalid header: 0xffffffff`). | Do not connect a sensor with an external pull-up, or one that drives HIGH at startup, to GPIO12. |
| Other Strapping (`STRAPPING_BOOT`) | GPIO0, 2, 5, 15 | WARNING | GPIO0 boot mode (generates PWM at startup); GPIO2 must be LOW/floating during upload (onboard LED). GPIO5/15 generate a short PWM at startup. | Do not use these pins when driving a relay or MOSFET; they cause unintended triggering at startup. |
| ADC2 + Wi-Fi (`ADC2_WIFI_CONFLICT`) | GPIO0, 2, 4, 12–15, 25–27 | WARNING | ADC2 reads fail while Wi-Fi is on. | In Wi-Fi projects, connect analog sensors only to ADC1 (GPIO32–39). |
| UART0 (`UART0_CONSOLE`) | GPIO1 (TX), GPIO3 (RX) | WARNING | Serial monitor and code upload line. | Use UART2 (GPIO16 RX2, GPIO17 TX2) for external UART. |

#### D. Arduino Uno R3 & Arduino Nano (ATmega328P — 5V)

| Pin Group | Pins | Severity | Technical Rule and Restriction | Kiro Recommendation / Solution |
|---|---|---|---|---|
| UART / Upload (`UART0_CONSOLE`) | D0 (RX), D1 (TX) | CRITICAL | Connected to the USB-serial converter. Code cannot be uploaded while an external module (GPS, BT) is connected (`stk500_getsync()`). | Use SoftwareSerial, or remove the D0/D1 jumpers during upload. |
| Shared I2C (`PIN_ALIAS_CONFLICT`) | A4 (SDA), A5 (SCL) | CRITICAL | The dedicated SDA/SCL pins on the Uno R3 are electrically the same lines as A4/A5. Analog input is impossible while I2C is active. | If you use I2C, move analog sensors to pins A0 – A3. |
| Nano Analog-Only (`ANALOG_INPUT_ONLY`) | A6, A7 (Nano) | CRITICAL | On the Arduino Nano, A6 and A7 can only do analog input; they do not support `digitalRead/Write`. | For digital input/output, use D2–D12 or A0–A5. |
| SPI & LED Load (`SPI_CONFLICT`) | D10 (SS), D11–D13 | WARNING | In SPI Master mode, if D10 is not kept as OUTPUT, the MCU drops into Slave mode. D13 has the onboard LED load. | In SPI, keep D10 as an output; do not make D13 a high-impedance input. |
| Timer / PWM (`TIMER_CONFLICT`) | D9/D10, D3/D11 | WARNING | The `Servo.h` library disables PWM on D9/D10; the `tone()` function disables PWM on D3/D11. | When using a servo, move PWM loads to pins D3, D5, D6. |
| 3.3V Regulator (`POWER_BUDGET`) | 3.3V Power Pin | CRITICAL | The Uno R3 can supply at most 50 mA (Nano CH340 ~30–50 mA). If a Wi-Fi or PA radio module is connected, the regulator fails/burns. | For 3.3V loads drawing more than 40 mA, use an external AMS1117-3.3 or MB102. |

#### E. Raspberry Pi Pico (RP2040 — 3.3V)

| Pin Group | Pins | Severity | Technical Rule and Restriction | Kiro Recommendation / Solution |
|---|---|---|---|---|
| Internal Pins (`INTERNAL_RESERVED`) | GP23, 24, 25, 29 | CRITICAL | Internally connected for SMPS mode, VBUS sensing, the onboard LED and VSYS/3 measurement (not exposed on the header). | Use GP0–GP22 and GP26–GP28 for user circuits. |
| ADC Limit (`ADC_LIMITED`) | GP26 – GP28 | CRITICAL | Only 3 external ADC pins exist (ADC0–ADC2). Other pins cannot read analog. | For more than 3 analog sensors, add an ADS1115 over I2C. |
| Not 5V Tolerant (`ELECTRICAL_LIMIT`) | All GPIOs | CRITICAL | The RP2040 is strictly 3.3V; a 5V input permanently damages the chip. | Use a level converter for 5V sensors. |

### 1.2. I2C Address Map and Conflict Rules

> **Critical Field Note (8-bit / 7-bit Address Trap):** Some OLED and sensor boards print the 8-bit write address on the back instead of the 7-bit address (for example `0x78` instead of `0x3C`, `0x7A` instead of `0x3D`). The rule engine must automatically catch it when the user enters `0x78` or `0x7A`, normalize it to the 7-bit equivalent, and warn the user.

| Component | Default | Alternative | Change Method | Common Conflict | Solution |
|---|---|---|---|---|---|
| MPU6050 (GY-521) | 0x68 | 0x69 | AD0 pin HIGH (3.3V) | DS3231, DS1307 | Connect the MPU6050 `AD0` to 3.3V (the DS3231 is fixed). |
| DS3231 RTC | 0x68 (+ 0x57) | None (Fixed) | Cannot be changed | MPU6050, DS1307 | Change the other sensor; two DS3231s require a TCA9548A. |
| BMP280 / BME280 | 0x76 | 0x77 | SDO → VCC (0x77) / GND | BMP180 (0x77), BME680 | Pull `SDO` to the opposite level (do not leave it floating). |
| SSD1306 OLED | 0x3C | 0x3D | 0Ω SMD solder bridge on the back | SH1106 OLED | Make it 0x3D with the solder bridge, or use `Wire1` / TCA9548A. |
| 16x2 LCD (PCF8574) | 0x27 (A: 0x3F) | 0x20–0x27 | A0, A1, A2 solder pads | Second PCF8574 LCD | Solder the A0 pad to make it 0x26. |
| VL53L0X (ToF) | 0x29 | By software | Sequential power-up with XSHUT | TCS34725, TSL2591, BNO055 | Connect the XSHUT pins to separate GPIOs, or use a TCA9548A. |
| INA219 Current | 0x40 | 0x40–0x4F | A0, A1 solder pads | PCA9685, SHT21 | Solder the INA219 A0 pad to make it 0x41. |
| PCA9685 PWM | 0x40 (+ 0x70) | 0x40–0x7F | A0–A5 solder pads | INA219, TCA9548A (0x70 All-Call) | Change the PCA9685 address; make the TCA9548A 0x71. |
| ADS1115 ADC | 0x48 | 0x48–0x4B | ADDR → GND/VDD/SDA/SCL | TMP102, LM75 | Connect the `ADDR` pin to VDD to make it 0x49. |
| BH1750 Light | 0x23 | 0x5C | ADDR pin HIGH/LOW | Second BH1750 | Connect the `ADDR` pin of one sensor to 3.3V. |
| AHT10 / AHT20 | 0x38 | None (Fixed) | Cannot be changed | Second AHT, FT6206 | A TCA9548A multiplexer or a second I2C line is required. |
| HMC5883L / QMC | 0x1E / 0x0D | None (Fixed) | Cannot be changed | Fake/clone chip trap | Most GY-271 boards are actually a QMC5883L at 0x0D; recommend an I2C scanner. |
| TCA9548A Mux | 0x70 | 0x70–0x77 | A0, A1, A2 pins | PCA9685 All-Call | Resolves conflicts by creating 8 separate sub-buses. |

**I2C Engine Decision Logic:** If the active addresses of devices on the same I2C line (`bus_id`) intersect: if at least one device has an alternative address, a **WARNING** is generated and a pin/pad change step is given; if both devices have fixed addresses, a **CRITICAL** is generated and a TCA9548A or a second I2C line (`Wire1`) is made mandatory. In addition, if a device that supports at most 100 kHz is on the same line as a device targeting 400 kHz, an **INFO** is generated and the clock speed is limited to 100 kHz.

### 1.3. Logic Levels, Voltage Tolerance and Power Budget Rules

| MCU Logic | Peripheral Signal | 5V Tol. | Severity | Engineering Reason and Solution |
|---|---|---|---|---|
| 3.3V (ESP32, Pico) | 5V Output (HC-SR04 ECHO, 5V UART TX) | No | CRITICAL | A 5V signal burns the ESD diodes of a 3.3V MCU. Solution: for a one-way signal, a 1 kΩ + 2 kΩ voltage divider (5V → 3.33V); for bidirectional (I2C/UART), a BSS138 level shifter. |
| 3.3V (ESP32, Pico) | 5V Input — High Threshold (WS2812B, 5V Relay) | N/A | WARNING | For the WS2812B, VIH(min) = 0.7 × 5V = 3.5V; 3.3V causes flicker. A 5V optocoupler relay may not close with a 3.3V HIGH. Solution: 74AHCT125 buffer or NPN transistor. |
| 3.3V (ESP32, Pico) | 5V Input — CMOS/TTL (Arduino Uno) | N/A | INFO | For the ATmega328P, VIH(min) = 0.6 × 5V = 3.0V. 3.3V works but the noise margin is only 0.3V. A level shifter is recommended on long cables. |
| 5V (Uno, Nano) | 3.3V Peripheral (BMP280, SD, ESP32) | No | CRITICAL | A 5V I2C pull-up or SPI MOSI/SCK signal burns a 3.3V chip. Solution: BSS138 (I2C) or resistor divider / 74LVC245 (SPI). |
| 5V (Uno, Nano) | nRF24L01+ (Special Case) | Pins: Yes; VCC: No | CRITICAL | If VCC touches 5V it burns instantly (max 3.6V), but the SPI pins are 5V tolerant. A 10–100 µF capacitor between VCC and GND is mandatory. |

**Power and Driver Safety Rules:**

- `DIRECT_INDUCTIVE_LOAD` (**CRITICAL**): A relay coil, DC motor or solenoid cannot be connected directly to an MCU GPIO pin (both the >20 mA current overload and the inductive back-EMF burn the MCU). Solution: IRLZ44N MOSFET (or 2N2222) + a 1N4007 / 1N5819 flyback diode across the load.
- `HIGH_CURRENT_ON_3V3_RAIL` (**CRITICAL**): If more than 40 mA is drawn from the Uno/Nano 3.3V pin, or more than 300 mA from the ESP32 DevKit 3.3V pin, the regulator overheats/resets.
- `SERVO_ON_MCU_USB` (**WARNING**): If an SG90 (stall ~650 mA) or an MQ-2 heater (~160 mA) is powered directly from the MCU's 5V pin, brownout resets occur; use an external 5V supply (MB102 / LM2596).
- `MISSING_COMMON_GND` (**CRITICAL**): If the circuit has more than one power source, the GND lines of all sources must be shared.

### 1.4. Pull-Up, Pull-Down and Passive Resistor Rules

| Circuit / Interface | Resistor Type | Recommended Value | Severity | Trigger and Engineering Calculation |
|---|---|---|---|---|
| I2C Line (Missing) | External Pull-Up (SDA/SCL) | 4.7 kΩ (100 kHz); 2.2–3.3 kΩ (400 kHz) | CRITICAL | If none of the modules has an internal pull-up, the MCU's 30–50 kΩ internal resistor is insufficient and the line locks up. |
| I2C Parallel Overload | Equivalent Pull-Up (Req) | Req ≥ 1.0 kΩ (3.3V); Req ≥ 1.6 kΩ (5V) | WARNING | With 4+ modules that have internal pull-ups, the parallel Req = (∑ 1/Ri)^−1 gets too low; sensors cannot pull the line to 0V (IOL > 3 mA). |
| 1-Wire (DS18B20) / Bare DHT | External Pull-Up (DATA → VCC) | 4.7 kΩ (long line: 2.2 kΩ) | CRITICAL | The open-drain data line cannot be read without 4.7 kΩ (`-127.0 °C` error). |
| Button (Standard GPIO) | Internal `INPUT_PULLUP` / External | 10 kΩ (if external) | WARNING | A button pin without a resistor floats and triggers randomly from noise. |
| Button (ESP32 GPIO34–39) | Mandatory External Pull-Up/Down | 10 kΩ | CRITICAL | These 4 pins have no internal pull-up/pull-down hardware; `INPUT_PULLUP` does not work in software. |
| MOSFET Gate (IRLZ44N) | Gate Pull-Down + Series Resistor | 10 kΩ (G-S) + 100–220 Ω | WARNING | At boot time the GPIO stays high-Z; without a 10 kΩ G-S resistor the MOSFET conducts unintentionally. |
| Bare 5mm LED | Series Current Limiting | 220–330 Ω (5V); 100–220 Ω (3.3V) | CRITICAL | R = (VGPIO − Vf) / If. An LED without a resistor burns itself and the GPIO output. |
| Multiple SPI (CS Pins) | Chip Select Pull-Up | 10 kΩ | INFO | On a shared SPI line (e.g. SD + nRF24) it prevents a startup conflict. |

---

## 2. University Laboratory Inventory Data (Seed Data — 36 Components)

The 36-component inventory below reflects the stock structure of a real Electrical-Electronics / Embedded Systems laboratory and is structured to be imported directly into the CIRCIFLOW database (CSV / JSON).

| ID & Component Name | Category / Type | Supply / Logic / 5V Tol. | Interface & I2C Address | Pull-Up / Current / Stock | Laboratory Note |
|---|---|---|---|---|---|
| MCU-01 ESP32-C6 DevKitC-1 | MCU, Reusable | 5V (USB) / 3.3V; 3.3V • Tol: No | GPIO, I2C, SPI, UART, ADC1 | None • 80 mA (350 pk) • Stock: 6 | RISC-V, Wi-Fi 6, Zigbee; strapping GPIO8/9. |
| MCU-02 ESP32-S3 DevKitC-1 (N8R8) | MCU, Reusable | 5V (USB) / 3.3V; 3.3V • Tol: No | GPIO, I2C, SPI, UART, USB OTG | None • 100 mA (400 pk) • Stock: 8 | 8MB Octal PSRAM (GPIO33–37 occupied); GPIO45 critical. |
| MCU-03 ESP32-WROOM-32 DevKit V1 | MCU, Reusable | 5V (USB) / 3.3V; 3.3V • Tol: No | GPIO, I2C, SPI, UART, DAC | None • 80 mA (400 pk) • Stock: 15 | GPIO34–39 input-only; GPIO12 strapping; 6–11 flash. |
| MCU-04 Arduino Uno R3 | MCU, Reusable | 7–12V / 5V; 5V • Tol: Yes | GPIO, I2C (A4/5), SPI, UART | None • 45 mA • Stock: 20 | 3.3V output max 50 mA; D0/D1 upload line. |
| MCU-05 Arduino Nano (ATmega328P) | MCU, Reusable | 7–12V / 5V; 5V • Tol: Yes | GPIO, I2C (A4/5), SPI, UART | None • 35 mA • Stock: 15 | Breadboard compatible; A6/A7 analog input only. |
| MCU-06 Raspberry Pi Pico (RP2040) | MCU, Reusable | 5V (VBUS) / 3.3V; 3.3V • Tol: No | GPIO, 2xI2C, 2xSPI, PIO | None • 30 mA (100 pk) • Stock: 10 | Only 3 ADCs (GP26–28); strictly 3.3V. |
| SNS-01 MPU6050 (GY-521 IMU) | Sensor, Reusable | 3.3–5V (LDO); 3.3V • Tol: No | I2C 0x68 / 0x69 | Present (4.7k) • 4 mA • Stock: 12 | Conflicts with the DS3231 at 0x68 (AD0=HIGH → 0x69). |
| SNS-02 BMP280 Pressure & Temp | Sensor, Reusable | 3.3V (bare); 3.3V • Tol: No | I2C / SPI 0x76 / 0x77 | Present (10k) • 1 mA • Stock: 10 | Does not measure humidity; SDO must not be left floating. |
| SNS-03 BME280 Temp/Hum/Press | Sensor, Reusable | 3.3V; 3.3V • Tol: No | I2C / SPI 0x76 / 0x77 | Present (10k) • 1 mA • Stock: 6 | Same pinout as the BMP280; Chip ID 0x60. |
| SNS-04 DHT22 (AM2302) | Sensor, Reusable | 3.3–5V; 3.3–5V • Tol: Yes | 1-Wire (Proprietary) | Module: Present • 2.5 mA • Stock: 12 | 2 s read interval; 4.7 kΩ pull-up on the bare sensor. |
| SNS-05 DS18B20 Waterproof | Sensor, Reusable | 3.0–5.5V; 3.3–5V • Tol: Yes | 1-Wire (Dallas) | None • 1.5 mA • Stock: 10 | An external 4.7 kΩ pull-up is mandatory. |
| SNS-06 HC-SR04 Ultrasonic | Sensor, Reusable | 5V; 5V • Tol: Yes | Digital (TRIG/ECHO) | None • 15 mA • Stock: 18 | The ECHO pin returns 5V; a 1k+2k divider is required for 3.3V MCUs. |
| SNS-07 VL53L0X ToF Laser | Sensor, Reusable | 2.8–5V (LDO); 3.3V • Tol: No | I2C 0x29 (XSHUT) | Present (10k) • 20 mA • Stock: 6 | 3.3V laser distance sensor (~1.2–2 m); weak in sunlight. |
| SNS-08 BH1750 Ambient Light | Sensor, Reusable | 3.3–5V (LDO); 3.3V • Tol: No | I2C 0x23 / 0x5C | Present (4.7k) • 1 mA • Stock: 8 | Digital lux meter; no external ADC needed. |
| SNS-09 INA219 Current/Power | Sensor, Reusable | 3.0–5.5V; 3.3–5V • Tol: Yes | I2C 0x40–0x4F | Present (10k) • 1 mA • Stock: 6 | Measures current up to 26V; conflicts with the PCA9685 at 0x40. |
| SNS-10 MQ-2 Gas & Smoke | Sensor, Reusable | 5V; Analog / 5V DO | Analog / Digital | None • 160 mA • Stock: 8 | High heater current + 5V analog output (3.3V ADC hazard). |
| DSP-01 SSD1306 0.96" OLED | Display, Reusable | 3.3–5V; 3.3V • Tol: Most | I2C 0x3C / 0x3D | Present (4.7–10k) • 20 mA • Stock: 14 | The back print may say 0x78 (8-bit) → use 0x3C in code. |
| DSP-02 16x2 LCD + PCF8574 | Display, Reusable | 5V; 5V • Tol: Yes | I2C 0x27 (0x3F) | Present (4.7k) • 40 mA • Stock: 12 | Contrast does not work at 3.3V; needs 5V + an I2C level shifter. |
| DSP-03 WS2812B 8-LED Strip | Display, Reusable | 5V; 5V (VIH ≥ 3.5V) | 1-Wire (800 kHz) | None • 480 mA max • Stock: 10 | 3.3V data is below spec; 330–470 Ω series + 1000 µF recommended. |
| DSP-04 5mm LED Assortment | Passive, Consumable | 1.8–3.3V (Vf); — • Tol: No | Digital GPIO | None • 15–20 mA • Stock: 200 | Burns without a resistor (220 Ω / 330 Ω series is mandatory). |
| COM-01 DS3231 Precision RTC | Timing, Reusable | 3.3–5.5V; 3.3–5V • Tol: Yes | I2C 0x68 (+ 0x57) | Present (4.7k) • 1 mA • Stock: 8 | Conflicts with the MPU6050 at 0x68; CR2032 charging diode trap. |
| COM-02 MicroSD Card SPI | Storage, Reusable | 5V (LDO+LS); 3.3V / 5V | SPI | Present (10k) • 50–100 mA • Stock: 10 | On cheap modules MISO is not tri-state → it locks up SPI. |
| COM-03 nRF24L01+ 2.4GHz | Wireless, Reusable | 3.3V ONLY; 3.3V (Pin: 5V tol) | SPI | None • 15–115 mA • Stock: 10 | VCC at 5V burns it instantly; a 10–100 µF bypass capacitor is mandatory. |
| ACT-01 SG90 Micro Servo | Actuator, Reusable | 4.8–6V; 3.3–5V PWM | PWM (50 Hz) | None • 150 (650 stall) • Stock: 16 | External 5V + common GND; Uno D9/D10 occupy Timer1. |
| ACT-02 5V 1-Ch Opto Relay | Actuator, Reusable | 5V; 5V (Active-LOW) | Digital GPIO | None • 70 mA (coil) • Stock: 14 | At 3.3V the optocoupler may not close fully; AC isolation warning. |
| ACT-03 L298N Dual H-Bridge | Driver, Reusable | 6–35V (Motor); 5V (3.3V OK) | Digital + PWM | None • 2000 mA/ch • Stock: 10 | ~2–3V BJT voltage drop (7.4V → ~5V). |
| ACT-04 Piezo Buzzer (Active) | Actuator, Reusable | 3.3–5V; 3.3–5V | Digital / PWM | None • 25–30 mA • Stock: 15 | At the 30 mA limit, an NPN transistor is recommended. |
| ACT-05 IRLZ44N N-MOSFET | Power, Consumable | 55V / 47A max; 3.3–5V Gate | Digital / PWM | None • — • Stock: 25 | Turns fully on at 3.3V; a 10 kΩ G-S pull-down is mandatory. |
| INT-01 4-Ch Level Shifter (BSS138) | Interface, Reusable | HV: 5V / LV: 3.3V; 3.3V ↔ 5V | I2C, UART, Slow SPI | Present (10k) • 1 mA • Stock: 20 | Does not work unless the HV and LV references are connected. |
| INT-02 TCA9548A 8-Ch I2C Mux | Interface, Reusable | 1.65–5.5V; 1.65–5.5V | I2C 0x70–0x77 | None • 2 mA • Stock: 5 | Solves fixed I2C address conflicts; can isolate voltages. |
| PWR-01 LM2596 DC-DC Buck | Power, Reusable | In: 4.5–40V; Out: Adjustable | Power | N/A • 2000 mA • Stock: 10 | Set the output with a multimeter before connecting a load. |
| PWR-02 MB102 Breadboard PSU | Power, Reusable | In: 6.5–12V; Out: 3.3V / 5V | Power | N/A • 700 mA max • Stock: 14 | Check the jumper position (3.3V/OFF/5V) beforehand. |
| PRT-01 830-Point Breadboard | Proto, Reusable | — | Mechanical | N/A • 500–1000 mA • Stock: 30 | Models with a split power rail need a jumper bridge. |
| PRT-02 Jumper Wire Bundle | Proto, Consumable | — | Interconnect | N/A • — • Stock: 50 sets | Broken/cheap wires are the #1 cause of I2C/SPI errors. |
| PRT-03 1/4W Resistor Kit | Passive, Consumable | — | Passive | N/A • — • Stock: 500 pcs | Pull-up (4.7k, 10k), LED (220 Ω), divider (1k+2k). |
| PRT-04 Button + Cap + 1N4007 Kit | Passive, Consumable | — | Passive / Protection | N/A • — • Stock: 150 pcs | Debounce, 100nF/10µF filter and flyback protection. |

---

## 3. Substitution / Equivalent Rules (Substitution Rules)

When an out-of-stock component is selected, CIRCIFLOW does not merely suggest an alternative; it clearly reports the hardware pin changes, voltage traps, software differences, and the features lost/gained.

| ID | Out of Stock → Substitute | Class | Hardware & Pin Warnings (Caveats) | Software Impact | Gained / Lost |
|---|---|---|---|---|---|
| SUB-01 | ESP32-C6 → ESP32-S3 | `CODE_AND_PIN_CHANGE` | Pins change (GPIO0/45/46 strapping). Octal PSRAM (GPIO33–37) is forbidden. ADC2 (11–20) does not work while Wi-Fi is on. | RISC-V → Xtensa board profile; I2C/SPI pin definitions are updated. | Lost: Wi-Fi 6, Zigbee/Thread. Gained: Dual core, 8MB PSRAM, USB OTG. |
| SUB-02 | ESP32-C6 → ESP32-WROOM-32 | `CODE_AND_PIN_CHANGE` | GPIO34–39 are input-only and have no pull-up. If GPIO12 is pulled HIGH it will not boot. ADC2 does not work while Wi-Fi is on. | Pin mapping changes; a CP2102/CH340 driver is required. | Lost: Wi-Fi 6, Zigbee, BLE 5, Native USB. Gained: BT Classic, 2x 8-bit DAC. |
| SUB-03 | Arduino Uno → Arduino Nano | `DROP_IN` | Same MCU and 5V logic; Uno shields will not fit. On CH340 clones the 3.3V output is very weak at ~30 mA. | Board: Arduino Nano (Old Bootloader on most clones); the code is the same. | Lost: Shield compatibility, barrel jack. Gained: Breadboard compatibility, extra A6/A7. |
| SUB-04 | Arduino Uno → RPi Pico | `HARDWARE_MOD_REQUIRED` | CRITICAL: 5V → 3.3V! If HC-SR04, MQ-2 or a 16x2 LCD are connected directly, the Pico burns; a level shifter is mandatory. Only 3 ADCs. | arduino-pico or MicroPython is required; AVR register code will not run. | Lost: 5V compatibility, 6 ADCs. Gained: 133 MHz dual core, 264 KB RAM, PIO. |
| SUB-05 | BME280 → BMP280 | `PARTIAL_FEATURE_LOSS` | Pinout, 3.3V supply and I2C addresses (0x76/0x77) are identical. | The BME280 library expects Chip ID 0x60 while the BMP280 returns 0x58 → the library must be changed. | Lost: Humidity measurement. Gained: Lower cost; temperature/pressure are the same. |
| SUB-06 | HC-SR04 → VL53L0X ToF | `CODE_AND_PIN_CHANGE` | On the ESP32 the 5V ECHO divider problem goes away; 3.3V I2C connects directly. The 0x29 conflict must be checked. | An I2C library (Adafruit_VL53L0X) is required instead of `pulseIn()`. | Lost: Range (4 m → ~1.5 m), drops in sunlight. Gained: Narrow beam, 3.3V compatibility. |
| SUB-07 | DHT22 → DS18B20 | `HARDWARE_MOD_REQUIRED` | An external 4.7 kΩ pull-up on the data line is mandatory. Suitable for liquid contact. | `OneWire` + `DallasTemperature` is used instead of `DHT.h`. | Lost: Humidity measurement. Gained: ±0.5 °C accuracy, waterproofing, multiple sensors. |
| SUB-08 | SSD1306 → SH1106 OLED | `CODE_AND_PIN_CHANGE` | Pins and 0x3C are the same (check the VCC/GND order depending on the module). | The SH1106 uses 132px RAM; with the SSD1306 library a 2px shift/noise appears → U8g2 / SH110X is required. | Lost: Existing SSD1306 library compatibility. Gained: 35% larger readable screen. |
| SUB-09 | SSD1306 → 16x2 I2C LCD | `HARDWARE_MOD_REQUIRED` | Voltage trap: the LCD wants 5V. On a 3.3V ESP32 a BSS138 level shifter is mandatory. Address 0x3C → 0x27/0x3F. | Switch to the `LiquidCrystal_I2C` library; graphics code is dropped. | Lost: Graphics/icons, low current. Gained: High readability in sunlight, low RAM. |
| SUB-10 | L298N → IRLZ44N MOSFET | `PARTIAL_FEATURE_LOSS` | One direction only! A 10 kΩ pull-down on the gate + a 220 Ω series resistor and a 1N4007 flyback diode on the motor are mandatory. | A single PWM pin is enough instead of 2 direction pins + 1 ENA. | Lost: Reverse direction (no H-bridge). Gained: The 2–3V loss and heating end; high efficiency. |
| SUB-11 | 5V Relay → IRLZ44N MOSFET | `PARTIAL_FEATURE_LOSS` | FOR DC LOADS ONLY — it can ABSOLUTELY NOT be used with 220V AC! A flyback diode is mandatory on an inductive load. | Switch from Active-LOW to Active-HIGH / PWM logic. | Lost: Galvanic isolation, AC control. Gained: Silent operation, PWM speed/light control, zero coil current. |
| SUB-12 | BSS138 → 1kΩ + 2kΩ Divider | `PARTIAL_FEATURE_LOSS` | One-way 5V → 3.3V only (ECHO, UART RX). It does NOT WORK on bidirectional lines like I2C! | No software change required. | Lost: Bidirectional communication and high speed. Gained: Zero cost, an instant lab solution. |

---

## 4. Deterministic Rule Schema for Kiro (Developer Handoff)

The rule engine runs the following 6-stage evaluation pipeline in order. The AI layer only explains the deterministic `RuleViolation[]` list returned from steps 1–5; it does not invent new hardware rules.

1. **Stock & Substitution Check:** Every selected part is queried in the `inventory` table; if `qty == 0`, compatible alternatives and hardware warnings (`caveats`) are fetched from the `substitutions` table.
2. **Pin Safety Check:** Every pin assigned on the selected MCU is run through the `FLASH_RESERVED`, `STRAPPING_*`, `INPUT_ONLY`, `ADC2_WIFI_CONFLICT` and `PIN_ALIAS_CONFLICT` rules according to the `board_pin_rules` table.
3. **Voltage & Logic Compatibility:** For each connection edge (`src_pin → dst_pin`), `src.logic_v` versus `dst.logic_v` and `five_volt_tolerant` are checked.
4. **I2C Bus Audit:** Addresses on the same I2C bus are grouped to detect conflicts, and the parallel equivalent (Req) of the `has_onboard_pullup` resistors is calculated.
5. **Power & Protection Check:** Total 3.3V / 5V current draw, the flyback/driver requirement for inductive loads, LED series resistors, and the common GND for multiple sources are checked.
6. **AI Explanation Layer (Final Step):** The deterministic violation list is given to the LLM and a step-by-step correction guide is produced for the user.

### Kiro-Ready Example Rule Schema (JSON)

```json
{
  "rule_id": "ESP32_CLASSIC_INPUT_ONLY_OUTPUT",
  "category": "PIN_SAFETY",
  "applies_to_boards": ["MCU-03"],
  "severity": "CRITICAL",
  "condition": {
    "pin_in": ["GPIO34", "GPIO35", "GPIO36", "GPIO39"],
    "assigned_mode_in": ["OUTPUT", "I2C_SDA", "I2C_SCL", "SPI_MOSI", "SPI_SCK", "INPUT_PULLUP"]
  },
  "message_en": "GPIO34-39 on ESP32-WROOM-32 are input-only and lack internal pullup/pull-down resistors.",
  "fix_suggestion": "Move outputs/I2C to GPIO16-33, or add an external 10kΩ resistor if using as a button input."
}
```

```json
{
  "rule_id": "I2C_PARALLEL_PULLUP_OVERLOAD",
  "category": "PULL_UP_CALC",
  "severity": "WARNING",
  "condition": {
    "bus_type": "I2C",
    "computed_r_eq_ohms_lt": {
      "3.3V": 1000,
      "5.0V": 1600
    }
  },
  "formula": "R_eq = 1 / sum(1 / R_i for module in bus if module.has_onboard_pullup)",
  "message_en": "Too many I2C modules with onboard pull-ups in parallel drop equivalent resistance below safe sink current limits (3mA).",
  "fix_suggestion": "Do not add external pull-up resistors; desolder redundant onboard pull-ups or split via TCA9548A."
}
```

---

## 5. Digital Logic ICs, Flip-Flops & 7-Segment Display Rules

To support classic university Digital Logic Design lab demos (combinational gates, sequential counters, and 7-segment display drivers) alongside microcontroller projects, the rule engine extends its deterministic validation with discrete IC rules, lab seed data, and substitution caveats.

### 5.1. Discrete Digital Logic & 7-Segment Validation Rules

| Rule ID & Target | Severity | Technical Rule & Failure Mode | Kiro Suggestion / Fix |
|---|---|---|---|
| `FLOATING_CMOS_INPUT` — 74HCxx, CD4xxx (NAND, FF) | CRITICAL | Unused or floating inputs on CMOS logic ICs (e.g., unused gates on a 74HC00 Quad NAND) oscillate randomly, causing excessive supply current, overheating, and erratic outputs. | Tie all unused CMOS inputs directly to GND or VCC (never leave floating). Unused outputs must remain unconnected. |
| `FF_FLOATING_ASYNC_CTRL` — 74HC74, 74LS76 (D / JK FF) | CRITICAL | Active-LOW asynchronous control pins (PRE̅ / SET̅ = `PRE_N`, and CLR̅ / RST̅ = `CLR_N`) left unconnected or tied LOW lock the flip-flop output permanently and ignore the CLK edge. | Tie unused active-LOW `PRE_N` and `CLR_N` pins to VCC (through 10 kΩ or directly). Never tie both LOW simultaneously (invalid state). |
| `FF_UNDEBOUNCED_CLOCK` — Button → Flip-Flop CLK | WARNING | Connecting a mechanical tactile button directly to a Flip-Flop or counter CLK pin produces 5–20 ms contact bounce, triggering multiple false clock edges per press. | Add an RC debounce filter (10 kΩ + 100 nF) followed by a Schmitt Trigger (74HC14) or an SR latch debouncer (two NAND gates). |
| `SEVEN_SEG_NO_RESISTOR` — 7-Segment Display (a–g, dp) | CRITICAL | Driving 7-segment LEDs directly from a decoder (74LS47, CD4511) or MCU without current-limiting resistors burns both the LED segments and the driver outputs. | Place one 220 Ω – 330 Ω resistor in series with each segment line (a through g, plus dp). |
| `SEVEN_SEG_SINGLE_COM_RES` — 7-Segment Common Pin | WARNING | Using a single shared resistor on the Common Cathode/Anode pin causes severe brightness variation: displaying "1" (2 segments) is bright while "8" (7 segments) becomes very dim. | Move from 1 shared common resistor to 7 individual segment resistors (220 Ω – 330 Ω each). |
| `SEVEN_SEG_POLARITY_MISMATCH` — Decoder ↔ Display Type | CRITICAL | 74LS47 has active-LOW open-collector outputs and works only with Common Anode (CA) displays. CD4511 / 74LS48 has active-HIGH outputs and works only with Common Cathode (CC) displays. | Match 74LS47 with a Common Anode display, or CD4511 with a Common Cathode display. |
| `TTL_CMOS_LOGIC_MISMATCH` — 74LSxx → 74HCxx | WARNING | A 74LS (TTL) HIGH output can be as low as 2.7 V, which falls below the 74HC (CMOS @ 5V) VIH(min) threshold of 3.5 V, causing unreliable logic reads. | Use the 74HCT series (TTL-compatible CMOS) or add a 2.2 kΩ pull-up resistor to 5V on the 74LS output. |
| `TTL_SUPPLY_UNDERVOLTAGE` — 74LSxx on 3.3V Rail | CRITICAL | 74LS series ICs strictly require 4.75V – 5.25V. Powering a 74LS00 or 74LS47 from an ESP32/Pico 3.3V rail causes complete failure. | Power 74LS ICs from 5V (with level shifting to 3.3V MCUs), or switch to the 74HC series (operates from 2V to 6V). |
| `MISSING_IC_DECOUPLING` — All Digital Logic ICs | INFO | Fast switching edges in counters and flip-flops inject power-rail glitches that cause false clocking or random resets on breadboards. | Place a 100 nF (0.1 µF) ceramic decoupling capacitor directly across the VCC and GND pins of every logic IC. |

### 5.2. Digital Logic & Display Seed Data (9 Additional Lab Components)

| ID & Component Name | Category / Type | Supply / Logic | Package / Interface | Current / Qty | Lab Notes |
|---|---|---|---|---|---|
| LOG-01 74HC00 Quad 2-In NAND | Logic IC, Reusable | 2.0–6.0V, CMOS | DIP-14, 4x NAND Gates | ±25 mA/pin • Qty: 30 | Universal gate; tie all unused inputs to GND/VCC. |
| LOG-02 74LS00 Quad 2-In NAND | Logic IC, Reusable | 4.75–5.25V, TTL (5V ONLY) | DIP-14, 4x NAND Gates | 8 mA sink • Qty: 25 | Fails at 3.3V; incompatible directly with 74HC inputs. |
| LOG-03 74HC74 Dual D Flip-Flop | Sequential IC, Reusable | 2.0–6.0V, CMOS | DIP-14, Pos-Edge CLK | ±25 mA/pin • Qty: 20 | Tie unused PRE_N / CLR_N to VCC; debounce button CLK. |
| LOG-04 74LS76 Dual JK Flip-Flop | Sequential IC, Reusable | 4.75–5.25V, TTL (5V ONLY) | DIP-16, Neg-Edge CLK | 8 mA sink • Qty: 15 | Non-standard power pins: VCC=Pin 5, GND=Pin 13! |
| LOG-05 74LS47 BCD-to-7-Seg Decoder | IC, Reusable | 4.75–5.25V, TTL (Active-LOW) | DIP-16, Open-Collector | 24 mA/seg • Qty: 15 | Common Anode ONLY; tie LT_N / BI_N / RBI_N HIGH. |
| LOG-06 CD4511 BCD-to-7-Seg Decoder | IC, Reusable | 3.0–15V, CMOS (Active-HIGH) | DIP-16, Latched Driver | 25 mA/seg • Qty: 15 | Common Cathode ONLY; tie LT_N / BL_N HIGH, LE LOW. |
| LOG-07 NE555 Precision Timer | Timing IC, Reusable | 4.5–16V, TTL/CMOS | DIP-8, Astable / Mono | 200 mA out • Qty: 25 | Generates clean clock pulses for Flip-Flop demos; 10 nF on Pin 5. |
| DSP-05 7-Segment Display (CC) | Display, Reusable | 1.8–2.2V (Vf), Common Cathode | 10-Pin DIP, a–g, dp, 2xCOM | 15–20 mA/seg • Qty: 25 | COM pins to GND; requires 7x 220–330 Ω resistors + CD4511. |
| DSP-06 7-Segment Display (CA) | Display, Reusable | 1.8–2.2V (Vf), Common Anode | 10-Pin DIP, a–g, dp, 2xCOM | 15–20 mA/seg • Qty: 25 | COM pins to VCC; requires 7x 220–330 Ω resistors + 74LS47. |

### 5.3. Digital Logic Substitution Rules

| ID | Out of Stock → Substitute | Class | Hardware & Pin Caveats | Functional / Logic Impact |
|---|---|---|---|---|
| SUB-13 | 74HC00 → 74LS00 | `HARDWARE_MOD_REQUIRED` | Pinout is identical (DIP-14), but the 74LS00 strictly requires 5V (fails at 3.3V) and cannot reliably drive downstream 74HC inputs without a pull-up. | Higher static power draw; 3.3V ESP32/Pico compatibility is lost. |
| SUB-14 | 74HC74 (D FF) → 74LS76 (JK FF) | `HARDWARE_MOD_REQUIRED` | Completely different pinout (DIP-14 → DIP-16; the 74LS76 has VCC=Pin 5, GND=Pin 13). Add an inverter between J and K (K = J̅) to emulate a D Flip-Flop. | Triggers on the falling clock edge instead of the rising edge; requires a 5V supply. |
| SUB-15 | 7-Seg (CA) + 74LS47 → 7-Seg (CC) + CD4511 | `HARDWARE_MOD_REQUIRED` | The common pin moves from VCC to GND. Control pins differ: tie the CD4511 LE (Latch Enable) to GND for transparent operation. | Gains 3.3V–15V wide voltage support and a built-in BCD latch; blanks invalid BCD codes (10–15) cleanly. |

### 5.4. Kiro-Ready Sample Rules for Digital Logic (JSON)

```json
{
  "rule_id": "SEVEN_SEG_POLARITY_MISMATCH",
  "category": "DIGITAL_LOGIC_COMPAT",
  "severity": "CRITICAL",
  "condition": {
    "any_of": [
      { "driver_id": "LOG-05", "display_id": "DSP-05" },
      { "driver_id": "LOG-06", "display_id": "DSP-06" }
    ]
  },
  "message_en": "7-Segment display polarity does not match the BCD decoder output type (74LS47 requires Common Anode; CD4511 requires Common Cathode).",
  "fix_suggestion": "Pair 74LS47 (LOG-05) with Common Anode (DSP-06), or pair CD4511 (LOG-06) with Common Cathode (DSP-05)."
}
```

```json
{
  "rule_id": "FF_FLOATING_ASYNC_CTRL",
  "category": "DIGITAL_LOGIC_SAFETY",
  "applies_to_components": ["LOG-03", "LOG-04"],
  "severity": "CRITICAL",
  "condition": {
    "pin_in": ["PRE_N", "CLR_N"],
    "connection_state": "UNCONNECTED"
  },
  "message_en": "Active-LOW asynchronous Preset/Clear pins on a Flip-Flop cannot be left floating; they will lock or randomly reset Q/Q' outputs.",
  "fix_suggestion": "Tie unused PRE_N and CLR_N pins to VCC (5V or 3.3V) so the Flip-Flop responds to CLK edges."
}
```

*CIRCIFLOW — Electronics Domain Expert Specification (Kiro-Ready Spec)*
