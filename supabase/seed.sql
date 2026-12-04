-- ============================================================
-- CIRCIFLOW Ghost Lab — Seed Data (electronics-spec-en.md)
-- 36 components from Section 2, substitutes from Section 3,
-- 2 demo projects, 3 diagnostic sessions (one per rule type).
-- Run AFTER schema.sql.
-- ============================================================

-- ── Truncate in child → parent order (idempotent re-runs) ───
truncate table diagnostics         restart identity cascade;
truncate table reservations        restart identity cascade;
truncate table project_components  restart identity cascade;
truncate table projects            restart identity cascade;
truncate table substitutes         restart identity cascade;
truncate table stock_movements     restart identity cascade;
truncate table components          restart identity cascade;

-- ============================================================
-- INSERT: components (36 rows — Section 2 of spec)
-- UUID scheme: 00000000-0000-0000-CCCC-NNNNNNNNNNNN
--   CCCC = category group (0001–0008), NNNN = sequential
-- Columns: id, name, category, type, description, unit,
--          lab_code, logic_voltage, five_v_tolerant,
--          i2c_addresses, has_onboard_pullup, interfaces,
--          max_current_ma
-- ============================================================
insert into components (
  id, name, category, type, description, unit,
  lab_code, logic_voltage, five_v_tolerant,
  i2c_addresses, has_onboard_pullup, interfaces, max_current_ma
) values

-- ── Microcontrollers (group 0001) ─────────────────────────
('00000000-0000-0000-0001-000000000001',
 'ESP32-C6 DevKitC-1', 'MCU', 'reusable',
 'RISC-V, Wi-Fi 6, Zigbee; strapping GPIO8/9.',
 'pcs', 'MCU-01', 3.3, false,
 '{}', false, ARRAY['GPIO','I2C','SPI','UART','ADC1'], 350),

('00000000-0000-0000-0001-000000000002',
 'ESP32-S3 DevKitC-1 (N8R8)', 'MCU', 'reusable',
 '8MB Octal PSRAM (GPIO33–37 occupied); GPIO45 critical.',
 'pcs', 'MCU-02', 3.3, false,
 '{}', false, ARRAY['GPIO','I2C','SPI','UART','USB_OTG'], 400),

('00000000-0000-0000-0001-000000000003',
 'ESP32-WROOM-32 DevKit V1', 'MCU', 'reusable',
 'GPIO34–39 input-only; GPIO12 strapping; GPIO6–11 flash.',
 'pcs', 'MCU-03', 3.3, false,
 '{}', false, ARRAY['GPIO','I2C','SPI','UART','DAC'], 400),

('00000000-0000-0000-0001-000000000004',
 'Arduino Uno R3', 'MCU', 'reusable',
 '3.3V output max 50 mA; D0/D1 upload line.',
 'pcs', 'MCU-04', 5.0, true,
 '{}', false, ARRAY['GPIO','I2C','SPI','UART'], 45),

('00000000-0000-0000-0001-000000000005',
 'Arduino Nano (ATmega328P)', 'MCU', 'reusable',
 'Breadboard compatible; A6/A7 analog input only.',
 'pcs', 'MCU-05', 5.0, true,
 '{}', false, ARRAY['GPIO','I2C','SPI','UART'], 35),

('00000000-0000-0000-0001-000000000006',
 'Raspberry Pi Pico (RP2040)', 'MCU', 'reusable',
 'Only 3 ADCs (GP26–28); strictly 3.3V.',
 'pcs', 'MCU-06', 3.3, false,
 '{}', false, ARRAY['GPIO','I2C','SPI','PIO'], 100),

-- ── Sensors (group 0002) ──────────────────────────────────
('00000000-0000-0000-0002-000000000001',
 'MPU6050 (GY-521 IMU)', 'Sensor', 'reusable',
 'Conflicts with DS3231 at 0x68 (AD0=HIGH → 0x69).',
 'pcs', 'SNS-01', 3.3, false,
 ARRAY['0x68','0x69'], true, ARRAY['I2C'], 4),

('00000000-0000-0000-0002-000000000002',
 'BMP280 Pressure & Temp', 'Sensor', 'reusable',
 'Does not measure humidity; SDO must not be left floating.',
 'pcs', 'SNS-02', 3.3, false,
 ARRAY['0x76','0x77'], true, ARRAY['I2C','SPI'], 1),

('00000000-0000-0000-0002-000000000003',
 'BME280 Temp/Hum/Press', 'Sensor', 'reusable',
 'Same pinout as the BMP280; Chip ID 0x60.',
 'pcs', 'SNS-03', 3.3, false,
 ARRAY['0x76','0x77'], true, ARRAY['I2C','SPI'], 1),

('00000000-0000-0000-0002-000000000004',
 'DHT22 (AM2302)', 'Sensor', 'reusable',
 '2 s read interval; 4.7 kΩ pull-up on the bare sensor.',
 'pcs', 'SNS-04', 3.3, true,
 '{}', true, ARRAY['1-Wire'], 3),

('00000000-0000-0000-0002-000000000005',
 'DS18B20 Waterproof', 'Sensor', 'reusable',
 'An external 4.7 kΩ pull-up is mandatory.',
 'pcs', 'SNS-05', 3.3, true,
 '{}', false, ARRAY['1-Wire'], 2),

('00000000-0000-0000-0002-000000000006',
 'HC-SR04 Ultrasonic', 'Sensor', 'reusable',
 'The ECHO pin returns 5V; a 1k+2k divider is required for 3.3V MCUs.',
 'pcs', 'SNS-06', 5.0, true,
 '{}', false, ARRAY['Digital'], 15),

('00000000-0000-0000-0002-000000000007',
 'VL53L0X ToF Laser', 'Sensor', 'reusable',
 '3.3V laser distance sensor (~1.2–2 m); weak in sunlight.',
 'pcs', 'SNS-07', 3.3, false,
 ARRAY['0x29'], true, ARRAY['I2C'], 20),

('00000000-0000-0000-0002-000000000008',
 'BH1750 Ambient Light', 'Sensor', 'reusable',
 'Digital lux meter; no external ADC needed.',
 'pcs', 'SNS-08', 3.3, false,
 ARRAY['0x23','0x5C'], true, ARRAY['I2C'], 1),

('00000000-0000-0000-0002-000000000009',
 'INA219 Current/Power', 'Sensor', 'reusable',
 'Measures current up to 26V; conflicts with PCA9685 at 0x40.',
 'pcs', 'SNS-09', 3.3, true,
 ARRAY['0x40','0x41','0x42','0x43'], true, ARRAY['I2C'], 1),

('00000000-0000-0000-0002-000000000010',
 'MQ-2 Gas & Smoke', 'Sensor', 'reusable',
 'High heater current + 5V analog output (3.3V ADC hazard).',
 'pcs', 'SNS-10', 5.0, false,
 '{}', false, ARRAY['Analog','Digital'], 160),

-- ── Displays (group 0003) ─────────────────────────────────
('00000000-0000-0000-0003-000000000001',
 'SSD1306 0.96" OLED', 'Display', 'reusable',
 'The back print may say 0x78 (8-bit) → use 0x3C in code.',
 'pcs', 'DSP-01', 3.3, false,
 ARRAY['0x3C','0x3D'], true, ARRAY['I2C'], 20),

('00000000-0000-0000-0003-000000000002',
 '16x2 LCD + PCF8574', 'Display', 'reusable',
 'Contrast does not work at 3.3V; needs 5V + an I2C level shifter.',
 'pcs', 'DSP-02', 5.0, true,
 ARRAY['0x27','0x3F'], true, ARRAY['I2C'], 40),

('00000000-0000-0000-0003-000000000003',
 'WS2812B 8-LED Strip', 'Display', 'reusable',
 '3.3V data is below spec; 330–470 Ω series + 1000 µF recommended.',
 'pcs', 'DSP-03', 5.0, false,
 '{}', false, ARRAY['1-Wire'], 480),

('00000000-0000-0000-0003-000000000004',
 '5mm LED Assortment', 'Passive', 'consumable',
 'Burns without a resistor (220 Ω / 330 Ω series is mandatory).',
 'pcs', 'DSP-04', 3.3, false,
 '{}', false, ARRAY['Digital_GPIO'], 20),

-- ── Timing / Communication (group 0004) ───────────────────
('00000000-0000-0000-0004-000000000001',
 'DS3231 Precision RTC', 'Timing', 'reusable',
 'Conflicts with MPU6050 at 0x68; CR2032 charging diode trap.',
 'pcs', 'COM-01', 3.3, true,
 ARRAY['0x68','0x57'], true, ARRAY['I2C'], 1),

('00000000-0000-0000-0004-000000000002',
 'MicroSD Card SPI Module', 'Storage', 'reusable',
 'On cheap modules MISO is not tri-state → it locks up SPI.',
 'pcs', 'COM-02', 3.3, false,
 '{}', true, ARRAY['SPI'], 100),

('00000000-0000-0000-0004-000000000003',
 'nRF24L01+ 2.4GHz', 'Wireless', 'reusable',
 'VCC at 5V burns it instantly; a 10–100 µF bypass capacitor is mandatory.',
 'pcs', 'COM-03', 3.3, false,
 '{}', false, ARRAY['SPI'], 115),

-- ── Actuators (group 0005) ────────────────────────────────
('00000000-0000-0000-0005-000000000001',
 'SG90 Micro Servo', 'Actuator', 'reusable',
 'External 5V + common GND; Uno D9/D10 occupy Timer1.',
 'pcs', 'ACT-01', 3.3, false,
 '{}', false, ARRAY['PWM'], 650),

('00000000-0000-0000-0005-000000000002',
 '5V 1-Ch Opto Relay', 'Actuator', 'reusable',
 'At 3.3V the optocoupler may not close fully; AC isolation warning.',
 'pcs', 'ACT-02', 5.0, false,
 '{}', false, ARRAY['Digital_GPIO'], 70),

('00000000-0000-0000-0005-000000000003',
 'L298N Dual H-Bridge', 'Driver', 'reusable',
 '~2–3V BJT voltage drop (7.4V → ~5V).',
 'pcs', 'ACT-03', 5.0, false,
 '{}', false, ARRAY['Digital_PWM'], 2000),

('00000000-0000-0000-0005-000000000004',
 'Piezo Buzzer (Active)', 'Actuator', 'reusable',
 'At the 30 mA limit, an NPN transistor is recommended.',
 'pcs', 'ACT-04', 3.3, false,
 '{}', false, ARRAY['Digital_PWM'], 30),

('00000000-0000-0000-0005-000000000005',
 'IRLZ44N N-MOSFET', 'Power', 'consumable',
 'Turns fully on at 3.3V; a 10 kΩ G-S pull-down is mandatory.',
 'pcs', 'ACT-05', 3.3, false,
 '{}', false, ARRAY['Digital_PWM'], null),

-- ── Interface modules (group 0006) ────────────────────────
('00000000-0000-0000-0006-000000000001',
 '4-Ch Level Shifter (BSS138)', 'Interface', 'reusable',
 'Does not work unless the HV and LV references are connected.',
 'pcs', 'INT-01', 3.3, false,
 '{}', true, ARRAY['I2C','UART','SPI'], 1),

('00000000-0000-0000-0006-000000000002',
 'TCA9548A 8-Ch I2C Mux', 'Interface', 'reusable',
 'Solves fixed I2C address conflicts; can isolate voltages.',
 'pcs', 'INT-02', 3.3, false,
 ARRAY['0x70','0x71','0x72','0x73','0x74','0x75','0x76','0x77'],
 false, ARRAY['I2C'], 2),

-- ── Power modules (group 0007) ────────────────────────────
('00000000-0000-0000-0007-000000000001',
 'LM2596 DC-DC Buck', 'Power', 'reusable',
 'Set the output with a multimeter before connecting a load.',
 'pcs', 'PWR-01', 3.3, false,
 '{}', false, ARRAY['Power'], 2000),

('00000000-0000-0000-0007-000000000002',
 'MB102 Breadboard PSU', 'Power', 'reusable',
 'Check the jumper position (3.3V/OFF/5V) beforehand.',
 'pcs', 'PWR-02', 3.3, false,
 '{}', false, ARRAY['Power'], 700),

-- ── Prototyping & passives (group 0008) ───────────────────
('00000000-0000-0000-0008-000000000001',
 '830-Point Breadboard', 'Proto', 'reusable',
 'Models with a split power rail need a jumper bridge.',
 'pcs', 'PRT-01', 3.3, false,
 '{}', false, ARRAY['Mechanical'], null),

('00000000-0000-0000-0008-000000000002',
 'Jumper Wire Bundle', 'Proto', 'consumable',
 'Broken/cheap wires are the #1 cause of I2C/SPI errors.',
 'set', 'PRT-02', 3.3, false,
 '{}', false, ARRAY['Interconnect'], null),

('00000000-0000-0000-0008-000000000003',
 '1/4W Resistor Kit', 'Passive', 'consumable',
 'Pull-up (4.7k, 10k), LED (220 Ω), divider (1k+2k).',
 'pcs', 'PRT-03', 3.3, false,
 '{}', false, ARRAY['Passive'], null),

('00000000-0000-0000-0008-000000000004',
 'Button + Cap + 1N4007 Kit', 'Passive', 'consumable',
 'Debounce, 100nF/10µF filter and flyback protection.',
 'pcs', 'PRT-04', 3.3, false,
 '{}', false, ARRAY['Passive'], null);

-- ============================================================
-- INSERT: stock_movements — opening stock (initial_stock)
-- Quantities per Section 2 "Stock" column of spec.
-- ============================================================
insert into stock_movements (component_id, quantity_delta, event_type, reference_id, note) values
-- MCU
('00000000-0000-0000-0001-000000000001',   6, 'initial_stock', null, 'Opening stock — lab restock 2025-01'),
('00000000-0000-0000-0001-000000000002',   8, 'initial_stock', null, 'Opening stock — lab restock 2025-01'),
('00000000-0000-0000-0001-000000000003',  15, 'initial_stock', null, 'Opening stock — lab restock 2025-01'),
('00000000-0000-0000-0001-000000000004',  20, 'initial_stock', null, 'Opening stock — lab restock 2025-01'),
('00000000-0000-0000-0001-000000000005',  15, 'initial_stock', null, 'Opening stock — lab restock 2025-01'),
('00000000-0000-0000-0001-000000000006',  10, 'initial_stock', null, 'Opening stock — lab restock 2025-01'),
-- Sensors
('00000000-0000-0000-0002-000000000001',  12, 'initial_stock', null, 'Opening stock — lab restock 2025-01'),
('00000000-0000-0000-0002-000000000002',  10, 'initial_stock', null, 'Opening stock — lab restock 2025-01'),
('00000000-0000-0000-0002-000000000003',   6, 'initial_stock', null, 'Opening stock — lab restock 2025-01'),
('00000000-0000-0000-0002-000000000004',  12, 'initial_stock', null, 'Opening stock — lab restock 2025-01'),
('00000000-0000-0000-0002-000000000005',  10, 'initial_stock', null, 'Opening stock — lab restock 2025-01'),
('00000000-0000-0000-0002-000000000006',  18, 'initial_stock', null, 'Opening stock — lab restock 2025-01'),
('00000000-0000-0000-0002-000000000007',   6, 'initial_stock', null, 'Opening stock — lab restock 2025-01'),
('00000000-0000-0000-0002-000000000008',   8, 'initial_stock', null, 'Opening stock — lab restock 2025-01'),
('00000000-0000-0000-0002-000000000009',   6, 'initial_stock', null, 'Opening stock — lab restock 2025-01'),
('00000000-0000-0000-0002-000000000010',   8, 'initial_stock', null, 'Opening stock — lab restock 2025-01'),
-- Displays
('00000000-0000-0000-0003-000000000001',  14, 'initial_stock', null, 'Opening stock — lab restock 2025-01'),
('00000000-0000-0000-0003-000000000002',  12, 'initial_stock', null, 'Opening stock — lab restock 2025-01'),
('00000000-0000-0000-0003-000000000003',  10, 'initial_stock', null, 'Opening stock — lab restock 2025-01'),
('00000000-0000-0000-0003-000000000004', 200, 'initial_stock', null, 'Opening stock — lab restock 2025-01'),
-- Timing / Communication
('00000000-0000-0000-0004-000000000001',   8, 'initial_stock', null, 'Opening stock — lab restock 2025-01'),
('00000000-0000-0000-0004-000000000002',  10, 'initial_stock', null, 'Opening stock — lab restock 2025-01'),
('00000000-0000-0000-0004-000000000003',  10, 'initial_stock', null, 'Opening stock — lab restock 2025-01'),
-- Actuators
('00000000-0000-0000-0005-000000000001',  16, 'initial_stock', null, 'Opening stock — lab restock 2025-01'),
('00000000-0000-0000-0005-000000000002',  14, 'initial_stock', null, 'Opening stock — lab restock 2025-01'),
('00000000-0000-0000-0005-000000000003',  10, 'initial_stock', null, 'Opening stock — lab restock 2025-01'),
('00000000-0000-0000-0005-000000000004',  15, 'initial_stock', null, 'Opening stock — lab restock 2025-01'),
('00000000-0000-0000-0005-000000000005',  25, 'initial_stock', null, 'Opening stock — lab restock 2025-01'),
-- Interface
('00000000-0000-0000-0006-000000000001',  20, 'initial_stock', null, 'Opening stock — lab restock 2025-01'),
('00000000-0000-0000-0006-000000000002',   5, 'initial_stock', null, 'Opening stock — lab restock 2025-01'),
-- Power
('00000000-0000-0000-0007-000000000001',  10, 'initial_stock', null, 'Opening stock — lab restock 2025-01'),
('00000000-0000-0000-0007-000000000002',  14, 'initial_stock', null, 'Opening stock — lab restock 2025-01'),
-- Prototyping
('00000000-0000-0000-0008-000000000001',  30, 'initial_stock', null, 'Opening stock — lab restock 2025-01'),
('00000000-0000-0000-0008-000000000002',  50, 'initial_stock', null, 'Opening stock — lab restock 2025-01'),
('00000000-0000-0000-0008-000000000003', 500, 'initial_stock', null, 'Opening stock — lab restock 2025-01'),
('00000000-0000-0000-0008-000000000004', 150, 'initial_stock', null, 'Opening stock — lab restock 2025-01');

-- ============================================================
-- INSERT: projects
-- ============================================================
insert into projects (id, name, description, status) values
('00000000-0000-0000-0009-000000000001',
 'Ghost Detector v1',
 'ESP32-C6 based presence detector using HC-SR04 and SSD1306 OLED readout.',
 'active'),
('00000000-0000-0000-0009-000000000002',
 'Weather Station',
 'BME280 + DHT22 environmental monitor on Arduino Uno, displayed on SSD1306 OLED.',
 'active');

-- ============================================================
-- INSERT: project_components (bill of materials)
-- ============================================================
insert into project_components (project_id, component_id, required_quantity) values
-- Ghost Detector v1
('00000000-0000-0000-0009-000000000001', '00000000-0000-0000-0001-000000000001', 1),  -- ESP32-C6
('00000000-0000-0000-0009-000000000001', '00000000-0000-0000-0002-000000000006', 1),  -- HC-SR04
('00000000-0000-0000-0009-000000000001', '00000000-0000-0000-0003-000000000001', 1),  -- SSD1306 OLED
('00000000-0000-0000-0009-000000000001', '00000000-0000-0000-0008-000000000003', 5),  -- Resistor Kit
('00000000-0000-0000-0009-000000000001', '00000000-0000-0000-0003-000000000004', 3),  -- LED Assortment
('00000000-0000-0000-0009-000000000001', '00000000-0000-0000-0008-000000000001', 1),  -- Breadboard
('00000000-0000-0000-0009-000000000001', '00000000-0000-0000-0008-000000000002', 1),  -- Jumper Wires
-- Weather Station
('00000000-0000-0000-0009-000000000002', '00000000-0000-0000-0001-000000000004', 1),  -- Arduino Uno
('00000000-0000-0000-0009-000000000002', '00000000-0000-0000-0002-000000000003', 1),  -- BME280
('00000000-0000-0000-0009-000000000002', '00000000-0000-0000-0002-000000000004', 1),  -- DHT22
('00000000-0000-0000-0009-000000000002', '00000000-0000-0000-0003-000000000001', 1),  -- SSD1306 OLED
('00000000-0000-0000-0009-000000000002', '00000000-0000-0000-0008-000000000003', 4),  -- Resistor Kit
('00000000-0000-0000-0009-000000000002', '00000000-0000-0000-0008-000000000001', 1),  -- Breadboard
('00000000-0000-0000-0009-000000000002', '00000000-0000-0000-0008-000000000002', 1);  -- Jumper Wires

-- ============================================================
-- INSERT: substitutes (12 rows from Section 3 of spec)
-- ============================================================
insert into substitutes (component_name, substitute_name, compatibility_note) values
('ESP32-C6 DevKitC-1',       'ESP32-S3 DevKitC-1 (N8R8)',     'CODE_AND_PIN_CHANGE: GPIO0/45/46 strapping change; Octal PSRAM GPIO33–37 reserved; ADC2 unusable with Wi-Fi. Lost: Wi-Fi 6, Zigbee. Gained: dual core, 8 MB PSRAM, USB OTG.'),
('ESP32-C6 DevKitC-1',       'ESP32-WROOM-32 DevKit V1',      'CODE_AND_PIN_CHANGE: GPIO34–39 input-only/no pull-up; GPIO12 strapping trap; ADC2 unusable with Wi-Fi. Lost: Wi-Fi 6, Zigbee, BLE 5. Gained: Bluetooth Classic, 2× DAC.'),
('Arduino Uno R3',            'Arduino Nano (ATmega328P)',      'DROP_IN: Same MCU and 5V logic; shields do not fit. CH340 3.3V ~30 mA. Lost: shield compatibility. Gained: breadboard-compatible, A6/A7.'),
('Arduino Uno R3',            'Raspberry Pi Pico (RP2040)',    'HARDWARE_MOD_REQUIRED: CRITICAL 5V→3.3V; level shifter mandatory for all 5V peripherals; only 3 ADCs. Lost: 5V compatibility. Gained: 133 MHz dual core, PIO.'),
('BME280 Temp/Hum/Press',     'BMP280 Pressure & Temp',        'PARTIAL_FEATURE_LOSS: Same pinout and I2C address; library must change (Chip ID 0x60→0x58). Lost: humidity measurement.'),
('HC-SR04 Ultrasonic',        'VL53L0X ToF Laser',             'CODE_AND_PIN_CHANGE: 5V ECHO divider not needed; I2C 0x29; replace pulseIn() with Adafruit_VL53L0X. Lost: 4 m range; drops in sunlight.'),
('DHT22 (AM2302)',            'DS18B20 Waterproof',            'HARDWARE_MOD_REQUIRED: external 4.7 kΩ pull-up mandatory; replace DHT.h with OneWire+DallasTemperature. Lost: humidity. Gained: waterproof, ±0.5 °C.'),
('SSD1306 0.96" OLED',        'SH1106 OLED',                   'CODE_AND_PIN_CHANGE: same I2C 0x3C; switch to U8g2 or SH110X library to fix 2px offset. Gained: 35% larger screen.'),
('SSD1306 0.96" OLED',        '16x2 LCD + PCF8574',            'HARDWARE_MOD_REQUIRED: needs 5V + BSS138 level shifter on 3.3V boards; address 0x3C→0x27; switch to LiquidCrystal_I2C. Lost: graphics.'),
('L298N Dual H-Bridge',       'IRLZ44N N-MOSFET',              'PARTIAL_FEATURE_LOSS: single direction only; 10 kΩ G-S pull-down + 220 Ω series + 1N4007 flyback mandatory. Lost: motor reversal.'),
('5V 1-Ch Opto Relay',        'IRLZ44N N-MOSFET',              'PARTIAL_FEATURE_LOSS: DC loads ONLY — cannot control 220V AC; flyback diode mandatory; Active-HIGH logic. Lost: galvanic isolation.'),
('4-Ch Level Shifter (BSS138)','1/4W Resistor Kit',            'PARTIAL_FEATURE_LOSS: 1 kΩ+2 kΩ divider is one-way 5V→3.3V only; does NOT work on bidirectional I2C. Lost: bidirectional support.');

-- ============================================================
-- INSERT: diagnostics (3 demo sessions — one per rule type)
-- ============================================================
insert into diagnostics (
  id, board, components_used, pin_config,
  code_snippet, error_description, gemini_response
) values

-- Session 1: I2C address conflict — MPU6050 + DS3231 at 0x68
('00000000-0000-0000-0010-000000000001',
 'Arduino Uno R3',
 ARRAY['MPU6050 (GY-521 IMU)', 'DS3231 Precision RTC'],
 '{"SDA": "A4", "SCL": "A5", "MPU6050_addr": "0x68", "DS3231_addr": "0x68"}'::jsonb,
 'Wire.begin(); mpu.begin(0x68); rtc.begin(0x68);',
 'RTC never initialises and MPU reads return garbage after the RTC init call.',
 '{
   "findings": [
     {
       "rule": "I2C_CONFLICT",
       "severity": "CRITICAL",
       "explanation": "Both MPU6050 and DS3231 share I2C address 0x68. Only the first device that ACKs the address will respond; the second device will appear absent. The DS3231 address is fixed and cannot be changed. Connect the MPU6050 AD0 pin to 3.3V to shift it to 0x69, then update Wire.begin(0x69) in your MPU setup call."
     }
   ],
   "disclaimer": "This analysis was produced by an AI model. It has not been tested on physical hardware. Always verify on your actual circuit before powering up."
 }'::jsonb),

-- Session 2: Voltage mismatch — HC-SR04 5V ECHO into ESP32-C6 GPIO
('00000000-0000-0000-0010-000000000002',
 'ESP32-C6 DevKitC-1',
 ARRAY['HC-SR04 Ultrasonic'],
 '{"TRIG": "GPIO4", "ECHO": "GPIO5", "sensor_supply": "5V", "echo_voltage": "5V"}'::jsonb,
 'pinMode(TRIG_PIN, OUTPUT); pulseIn(ECHO_PIN, HIGH);',
 'Intermittent readings and occasional resets. Sometimes the ESP32-C6 locks up entirely.',
 '{
   "findings": [
     {
       "rule": "VOLT_3V3_MCU_5V_OUTPUT",
       "severity": "CRITICAL",
       "explanation": "The HC-SR04 ECHO pin outputs 5V logic when the sensor is powered from 5V. The ESP32-C6 GPIO maximum input voltage is 3.6V; a 5V signal clamps the ESD protection diodes into conduction, causing the observed resets and can permanently damage the GPIO. Add a voltage divider on the ECHO line: connect a 1 kΩ resistor from ECHO to GPIO5, then a 2 kΩ resistor from GPIO5 to GND. This divides 5V to 3.33V. The TRIG line (output from ESP32) can remain direct as ATmega/CMOS accepts 3.3V logic as HIGH."
     }
   ],
   "disclaimer": "This analysis was produced by an AI model. It has not been tested on physical hardware. Always verify on your actual circuit before powering up."
 }'::jsonb),

-- Session 3: Pin safety — Classic ESP32, GPIO34 used as OUTPUT
('00000000-0000-0000-0010-000000000003',
 'ESP32-WROOM-32 DevKit V1',
 ARRAY['5mm LED Assortment'],
 '{"LED_pin": "GPIO34", "mode": "OUTPUT"}'::jsonb,
 'pinMode(34, OUTPUT); digitalWrite(34, HIGH);',
 'LED never turns on; pin reads LOW regardless of digitalWrite calls. No error in serial.',
 '{
   "findings": [
     {
       "rule": "ESP32_CLASSIC_INPUT_ONLY_OUTPUT",
       "severity": "CRITICAL",
       "explanation": "GPIO34 on the ESP32-WROOM-32 is an input-only pin. It has no output driver circuitry in the silicon — pinMode(OUTPUT) silently fails and digitalWrite has no effect. These pins (GPIO34, 35, 36, 39) also lack internal pull-up and pull-down resistors, so INPUT_PULLUP does not work either. Move the LED to any pin in GPIO16–GPIO33 (GPIO16–17, 18–23, 25–27, 32–33 are all safe general-purpose outputs). Add a 220 Ω current-limiting resistor in series with the LED."
     }
   ],
   "disclaimer": "This analysis was produced by an AI model. It has not been tested on physical hardware. Always verify on your actual circuit before powering up."
 }'::jsonb);

-- ============================================================
-- SEED ADDITION — electronics-spec-v2.md Section 5.2
-- 9 new digital logic / 7-segment components
-- UUID group 0009 = Logic ICs, 000A = new displays
-- ============================================================

-- New components
insert into components (
  id, name, category, type, description, unit,
  lab_code, logic_voltage, five_v_tolerant,
  i2c_addresses, has_onboard_pullup, interfaces, max_current_ma
) values

('00000000-0000-0000-0009-000000000001',
 '74HC00 Quad 2-In NAND', 'Logic IC', 'reusable',
 'Universal gate; tie all unused inputs to GND/VCC.',
 'pcs', 'LOG-01', 3.3, false,
 '{}', false, ARRAY['Digital'], 25),

('00000000-0000-0000-0009-000000000002',
 '74LS00 Quad 2-In NAND', 'Logic IC', 'reusable',
 'Fails at 3.3V; incompatible directly with 74HC inputs without a pull-up.',
 'pcs', 'LOG-02', 5.0, false,
 '{}', false, ARRAY['Digital'], 8),

('00000000-0000-0000-0009-000000000003',
 '74HC74 Dual D Flip-Flop', 'Sequential IC', 'reusable',
 'Tie unused PRE_N / CLR_N to VCC; debounce button CLK.',
 'pcs', 'LOG-03', 3.3, false,
 '{}', false, ARRAY['Digital'], 25),

('00000000-0000-0000-0009-000000000004',
 '74LS76 Dual JK Flip-Flop', 'Sequential IC', 'reusable',
 'Non-standard power pins: VCC=Pin 5, GND=Pin 13. 5V only.',
 'pcs', 'LOG-04', 5.0, false,
 '{}', false, ARRAY['Digital'], 8),

('00000000-0000-0000-0009-000000000005',
 '74LS47 BCD-to-7-Seg Decoder', 'IC', 'reusable',
 'Common Anode ONLY; active-LOW open-collector outputs; tie LT_N / BI_N / RBI_N HIGH.',
 'pcs', 'LOG-05', 5.0, false,
 '{}', false, ARRAY['Digital'], 24),

('00000000-0000-0000-0009-000000000006',
 'CD4511 BCD-to-7-Seg Decoder', 'IC', 'reusable',
 'Common Cathode ONLY; active-HIGH outputs; tie LT_N / BL_N HIGH, LE LOW.',
 'pcs', 'LOG-06', 3.3, false,
 '{}', false, ARRAY['Digital'], 25),

('00000000-0000-0000-0009-000000000007',
 'NE555 Precision Timer', 'Timing IC', 'reusable',
 'Generates clean clock pulses for Flip-Flop demos; place 10 nF on Pin 5.',
 'pcs', 'LOG-07', 5.0, false,
 '{}', false, ARRAY['Digital'], 200),

('00000000-0000-0000-000A-000000000001',
 '7-Segment Display (CC)', 'Display', 'reusable',
 'Common Cathode; COM pins to GND; requires 7x 220-330 Ohm resistors + CD4511.',
 'pcs', 'DSP-05', 3.3, false,
 '{}', false, ARRAY['Digital'], 20),

('00000000-0000-0000-000A-000000000002',
 '7-Segment Display (CA)', 'Display', 'reusable',
 'Common Anode; COM pins to VCC; requires 7x 220-330 Ohm resistors + 74LS47.',
 'pcs', 'DSP-06', 3.3, false,
 '{}', false, ARRAY['Digital'], 20);

-- Opening stock for new components
insert into stock_movements (component_id, quantity_delta, event_type, reference_id, note) values
('00000000-0000-0000-0009-000000000001',  30, 'initial_stock', null, 'Opening stock — lab restock v2 2025-01'),
('00000000-0000-0000-0009-000000000002',  25, 'initial_stock', null, 'Opening stock — lab restock v2 2025-01'),
('00000000-0000-0000-0009-000000000003',  20, 'initial_stock', null, 'Opening stock — lab restock v2 2025-01'),
('00000000-0000-0000-0009-000000000004',  15, 'initial_stock', null, 'Opening stock — lab restock v2 2025-01'),
('00000000-0000-0000-0009-000000000005',  15, 'initial_stock', null, 'Opening stock — lab restock v2 2025-01'),
('00000000-0000-0000-0009-000000000006',  15, 'initial_stock', null, 'Opening stock — lab restock v2 2025-01'),
('00000000-0000-0000-0009-000000000007',  25, 'initial_stock', null, 'Opening stock — lab restock v2 2025-01'),
('00000000-0000-0000-000A-000000000001',  25, 'initial_stock', null, 'Opening stock — lab restock v2 2025-01'),
('00000000-0000-0000-000A-000000000002',  25, 'initial_stock', null, 'Opening stock — lab restock v2 2025-01');

-- New substitutes for digital logic components (SUB-13..15)
insert into substitutes (component_name, substitute_name, compatibility_note) values
('74HC00 Quad 2-In NAND',       '74LS00 Quad 2-In NAND',       'HARDWARE_MOD_REQUIRED: same DIP-14 pinout but 74LS requires 5V strictly; add 2.2 kOhm pull-up on output for 74HC interfacing. Lost: 3.3V compatibility.'),
('74HC74 Dual D Flip-Flop',     '74LS76 Dual JK Flip-Flop',    'HARDWARE_MOD_REQUIRED: different pinout (DIP-14 to DIP-16, VCC=Pin5, GND=Pin13); add inverter K=NOT J to emulate D-FF; falls-edge triggered; 5V only.'),
('7-Segment Display (CA)',       '7-Segment Display (CC)',       'HARDWARE_MOD_REQUIRED: common pin moves from VCC to GND; switch decoder from 74LS47 to CD4511; tie CD4511 LE to GND. Gained: 3V-15V supply range.');
