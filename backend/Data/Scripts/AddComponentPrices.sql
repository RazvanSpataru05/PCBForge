-- Unit prices in EUR (VAT included) for every component in the library, valid from 2026-12-07.
-- The list below keeps the prices in RON, as found in the shops, so each one can be checked
-- against its source. They are converted to EUR on insert with the BNR rate of 2026-12-04:
-- 1 EUR = 5.3489 RON, rounded to 2 decimals.
-- Researched on 2026-12-07 on Romanian shops, one piece, retail price:
--   O = optimusdigital.ro, S = sigmanortec.ro, A = ardushop.ro
--   E = estimate: the part is not sold as a single bare piece by those shops
--       (mostly SMD parts), so the price is a typical single-unit distributor price.
-- When several shops sell the same part, the price is their average.
-- Copper-only features (mounting holes, test pads, copper pour heatsink) cost 0.
-- Safe to run more than once: an existing (component, valid_from) pair is skipped.

BEGIN;

SELECT setval(pg_get_serial_sequence('component_prices', 'id'), (SELECT COALESCE(MAX(id), 1) FROM component_prices));

INSERT INTO component_prices (component_id, price, valid_from)
SELECT c.id, ROUND(v.price_ron / 5.3489, 2), TIMESTAMPTZ '2026-12-07 00:00:00+02'
FROM (VALUES
    -- Antenna
    ('2.4GHz Ceramic Chip Antenna',                       1.50),  -- E
    ('U.FL / IPEX Coaxial RF Connector',                  1.00),  -- E
    ('SMA Edge-Mount RF Connector',                       4.50),  -- O 5.99 (with wire), E

    -- Battery
    ('CR2032 Coin Cell Holder SMD',                       1.13),  -- O 0.89, A 1.36
    ('CR1220 Coin Cell Holder Through-Hole',              1.10),  -- E, close to CR2032
    ('18650 Single Battery Holder PCB Mount',             2.18),  -- A 2.18
    ('2xAA Battery Holder with Leads',                    1.80),  -- A 2.20 (4xAA), E

    -- Buzzer
    ('5V Active Piezo Buzzer SMD',                        2.50),  -- E
    ('3.3V Active Magnetic Buzzer Through-Hole',          2.61),  -- O 1.40, S 3.82
    ('Passive Piezo Transducer 12mm',                     1.22),  -- O 0.99, S 1.45

    -- Capacitor
    ('22pF 50V NP0 Ceramic Capacitor 0603',               0.20),  -- E (O THT 0.39)
    ('100pF 50V C0G Ceramic Capacitor 0603',              0.20),  -- E
    ('1nF 50V X7R Ceramic Capacitor 0603',                0.20),  -- E (O THT 0.39)
    ('10nF 50V X7R Ceramic Capacitor 0603',               0.20),  -- E
    ('100nF 50V X7R Ceramic Capacitor 0603',              0.20),  -- E (O THT 0.39)
    ('1uF 25V X5R Ceramic Capacitor 0603',                0.30),  -- E
    ('4.7uF 25V X5R Ceramic Capacitor 0805',              0.45),  -- E
    ('10uF 25V X5R Ceramic Capacitor 0805',               0.60),  -- E
    ('22uF 16V X5R Ceramic Capacitor 1206',               1.10),  -- E
    ('47uF Tantalum Capacitor 16V Case-B',                4.00),  -- O 4.83 (SMD 10uF), E
    ('100uF Electrolytic Capacitor 25V Radial',           0.40),  -- O 0.59 (1000uF 16V), A 0.27
    ('470uF Electrolytic Capacitor 35V Radial',           1.20),  -- O 1.99 (1000uF 35V), E

    -- Connector
    ('JST-XH 2-Pin Vertical Header',                      0.40),  -- O 0.49 (6p), E
    ('JST-XH 4-Pin Vertical Header',                      0.45),  -- O 0.49 (6p), E
    ('JST-PH 2-Pin Right-Angle Header',                   0.50),  -- E
    ('5.08mm 2-Pin Screw Terminal Block',                 0.76),  -- A 0.76
    ('5.08mm 3-Pin Screw Terminal Block',                 1.10),  -- A 0.76 (2p), E
    ('RJ45 8P8C Ethernet Jack with LEDs',                 6.50),  -- A 7.84 (soclu), E
    ('DC Barrel Jack 5.5x2.1mm PCB Mount',                1.00),  -- O 0.87 (panel), E
    ('MicroSD Card Push-Push Slot',                       1.80),  -- E

    -- Crystal Oscillator
    ('8MHz Crystal HC49-SMD',                             1.21),  -- A 1.21
    ('12MHz Crystal HC49-SMD',                            1.20),  -- E, same family
    ('16MHz Crystal HC49-SMD',                            1.10),  -- S 1.10
    ('25MHz Crystal 3225 SMD',                            1.60),  -- E
    ('32.768kHz RTC Crystal 3215 SMD',                    1.85),  -- O 2.49, A 1.21

    -- Development Board
    ('Arduino Pro Mini 5V 16MHz',                        21.15),  -- O 19.99, S 22.31
    ('Seeed XIAO RP2040',                                84.92),  -- S 84.92
    ('Wemos D1 Mini ESP8266',                            20.98),  -- O 16.99, S 24.97
    ('Raspberry Pi Pico W',                              34.50),  -- O 34.50
    ('NodeMCU ESP8266 v2',                               21.97),  -- O 18.99, S 24.94
    ('ESP32 DevKitC 38-Pin',                             41.99),  -- O 39.99, S 43.85, S 42.12
    ('STM32F103C8T6 Blue Pill',                          30.94),  -- O 30.94
    ('Arduino Uno R3 (Shield Footprint)',                30.75),  -- O 25.40, O 29.66, S 30.93, S 37.39, A 30.38
    ('Raspberry Pi Pico',                                22.49),  -- O 22.49 (official board)
    ('Arduino Mega 2560 (Shield Footprint)',            105.97),  -- O 72.99, O 87.99, S 124.55, S 123.30, A 121.00
    ('Arduino Nano',                                     26.20),  -- O 24.99, S 26.89, S 27.33, A 25.59

    -- Diode
    ('1N4148 Switching Diode DO-35',                      0.49),  -- O 0.49
    ('1N4007 Rectifier Diode DO-41',                      0.49),  -- O 0.49
    ('SS14 Schottky Diode SMA',                           0.30),  -- S 0.30
    ('BAT54C Dual Series Schottky SOT-23',                0.40),  -- E
    ('BZX84C5V1 5.1V Zener Diode SOT-23',                 0.35),  -- E (O THT zener 0.49)
    ('SMBJ5.0A TVS ESD Protection Diode SMB',             1.20),  -- E
    ('USBLC6-2SC6 USB ESD Protection SOT-23-6',           2.20),  -- E

    -- Ferrite Bead
    ('600 Ohm @ 100MHz Ferrite Bead 0603',                0.25),  -- E
    ('1000 Ohm @ 100MHz Ferrite Bead 0805',               0.30),  -- E

    -- Fuse
    ('250mA Resettable PTC Fuse 0805',                    0.60),  -- E
    ('500mA Resettable PTC Fuse 1206',                    0.70),  -- E
    ('1A Resettable PTC Fuse 1812',                       1.20),  -- E
    ('2A Fast-Blow SMD Fuse 1206',                        1.40),  -- E
    ('5x20mm PCB Fuse Holder',                            1.31),  -- A 1.31

    -- Header
    ('2.54mm 1x2 Male Pin Header',                        0.15),  -- E, cut from a 1x40 strip
    ('2.54mm 1x4 Male Pin Header',                        0.25),  -- E
    ('2.54mm 1x6 Male Pin Header',                        0.30),  -- E
    ('2.54mm 1x8 Male Pin Header',                        0.40),  -- E
    ('2.54mm 2x5 SWD/JTAG IDC Header',                    1.20),  -- E
    ('2.54mm 1x6 Female Pin Header',                      0.49),  -- O 0.49
    ('2.54mm 2x20 GPIO Header',                           1.50),  -- O 2.99 (2x40 female), E

    -- Heatsink
    ('TO-220 Clip-On Aluminum Heatsink',                  3.94),  -- O 2.47, A 4.36, A 4.98
    ('SOT-223 Copper Pour Pad Heatsink',                  0.00),  -- copper only
    ('20x20mm Self-Adhesive IC Heatsink',                 2.50),  -- O 2.99 (30x40), E

    -- Inductor
    ('1uH Shielded SMD Power Inductor',                   0.90),  -- A 0.65, S 0.65 (unshielded), E
    ('2.2uH Shielded SMD Power Inductor',                 0.90),  -- same
    ('4.7uH Shielded SMD Power Inductor',                 0.90),  -- same
    ('10uH Shielded SMD Power Inductor',                  0.90),  -- same
    ('22uH Shielded SMD Power Inductor',                  0.70),  -- E
    ('100uH Axial Through-Hole Inductor',                 0.65),  -- A 0.65

    -- Integrated Circuit
    ('ATmega328P-AU TQFP-32',                            18.00),  -- O 20.50 (DIP version), E
    ('STM32F103C8T6 LQFP-48',                            18.00),  -- E
    ('RP2040 Microcontroller QFN-56',                     4.92),  -- O 4.92
    ('ESP32-S3-WROOM-1',                                 22.00),  -- E (O ESP32-WROOM-32 17.99)
    ('CH340G USB-to-UART Bridge SOP-16',                  3.50),  -- E (S module 7.44)
    ('CP2102N USB-to-UART Bridge QFN-24',                 9.00),  -- E
    ('AMS1117-3.3 LDO Regulator SOT-223',                 0.80),  -- E (O module 3.56, S module 3.69)
    ('LM2596S Buck Converter SOP-8',                      4.50),  -- E (S module 6.64)
    ('TPS61023 Boost Converter WSON-6',                   3.50),  -- E
    ('MCP2551 CAN Transceiver SOIC-8',                    6.00),  -- E
    ('MAX485E RS-485 Transceiver SOIC-8',                 2.34),  -- A 2.34
    ('LM358 Dual Op-Amp SOIC-8',                          2.43),  -- O 2.40, A 2.45
    ('NE555 Precision Timer DIP-8',                       0.99),  -- O 0.99
    ('74HC595 8-Bit Shift Register SOIC-16',              2.01),  -- O 1.99, S 2.02
    ('AT24C256 I2C EEPROM SOIC-8',                        2.20),  -- E (A AT24C02 1.20)
    ('W25Q128JV SPI Flash SOIC-8',                        4.50),  -- E (O module 9.99)

    -- LED
    ('0603 Red SMD LED',                                  0.25),  -- E
    ('0603 Green SMD LED',                                0.25),  -- E
    ('0603 Blue SMD LED',                                 0.25),  -- E
    ('0603 Yellow SMD LED',                               0.25),  -- E
    ('0603 White SMD LED',                                0.35),  -- E
    ('WS2812B Addressable RGB LED 5050',                  1.20),  -- S 4.63 (10 cm strip, 3 LEDs), E
    ('5mm Through-Hole Red LED',                          0.20),  -- O 4.99 (set of 25)

    -- Module
    ('ESP32-WROOM-32 Wi-Fi/Bluetooth Module',            17.99),  -- O 17.99
    ('MicroSD Card SPI Module',                           4.92),  -- O 4.39, O 5.99, S 4.38
    ('HC-05 Bluetooth Serial Module',                    27.57),  -- O 28.09, S 27.04
    ('NRF24L01 2.4GHz Transceiver Module',                8.63),  -- O 6.99, S 10.26

    -- Mounting Hole
    ('M2.5 Non-Plated Mounting Hole',                     0.00),  -- drilled hole only
    ('M3 Plated GND Mounting Hole',                       0.00),  -- drilled hole only

    -- Optocoupler
    ('PC817 Photocoupler DIP-4',                          0.99),  -- O 0.99
    ('6N137 High-Speed Optocoupler SOP-8',                2.50),  -- E

    -- Potentiometer
    ('10k Ohm Trimmer Potentiometer Top-Adjust',          1.01),  -- A 1.01 (3296W)
    ('100k Ohm Trimmer Potentiometer',                    1.01),  -- A 1.01 (3296W)
    ('10k Ohm Linear Rotary Potentiometer B10K',          1.96),  -- O 1.49, A 2.42

    -- Relay
    ('5V SPDT Signal Relay',                              4.96),  -- S 4.96 (SRD-05VDC-SL-C)
    ('12V SPDT Power Relay 10A',                          3.84),  -- S 3.84
    ('5V Solid-State Opto Relay',                         9.99),  -- O 9.99

    -- Resistor
    ('0 Ohm Jumper 0603 Resistor',                        0.10),  -- O THT 0.10, A THT 0.13, E
    ('100 Ohm 1% 0603 Resistor',                          0.10),  -- same
    ('330 Ohm 0603 Resistor',                             0.10),  -- same
    ('1k Ohm 1% 0603 Resistor',                           0.10),  -- same
    ('4.7k Ohm 0603 Resistor',                            0.10),  -- same
    ('10k Ohm 1% 0603 Resistor',                          0.10),  -- same
    ('47k Ohm 0603 Resistor',                             0.10),  -- same
    ('100k Ohm 1% 0603 Resistor',                         0.10),  -- same
    ('1M Ohm 0603 Resistor',                              0.10),  -- same
    ('0.1 Ohm Current Sense 1206 Resistor',               0.60),  -- E
    ('10k Ohm 8-Pin Resistor Array',                      0.40),  -- E

    -- Sensor (bare chips, not breakout modules)
    ('BME280 Temp/Humidity/Pressure Sensor',             24.00),  -- E (O module 73.99, S module 49.80)
    ('MPU-6050 6-Axis IMU Gyro/Accel',                   12.00),  -- E (O module 15.49)
    ('INA219 I2C Current/Power Monitor',                  8.00),  -- E (O module 19.99)
    ('DS18B20 1-Wire Digital Thermometer',                8.80),  -- O 9.99, S 7.60

    -- Switch
    ('6x6mm Tactile Push Button SMD',                     0.45),  -- E
    ('6x6mm Tactile Push Button Through-Hole',            0.70),  -- O 0.36, A 1.03
    ('SPDT Slide Switch SMD',                             0.60),  -- A 0.49 (THT), E
    ('4-Way DIP Switch 2.54mm',                           2.41),  -- S 2.41

    -- Test Point
    ('1.0mm SMD Test Pad',                                0.00),  -- copper only
    ('Through-Hole Test Loop Pin',                        0.60),  -- E

    -- Transformer
    ('1:1 Isolation Pulse Transformer SMD',               3.06),  -- A 3.06 (H1601CG)
    ('Flyback Switching Transformer EE16',                4.50),  -- E

    -- Transistor
    ('2N2222A NPN Transistor TO-92',                      0.17),  -- O 0.17
    ('BC847 NPN Transistor SOT-23',                       0.15),  -- E
    ('BC857 PNP Transistor SOT-23',                       0.15),  -- E
    ('2N7002 N-Channel MOSFET SOT-23',                    0.20),  -- E
    ('AO3400A N-Channel MOSFET SOT-23',                   0.30),  -- E
    ('AO3401A P-Channel MOSFET SOT-23',                   0.30),  -- E
    ('SI2302DS N-Channel MOSFET SOT-23',                  0.30),  -- E
    ('IRLZ44N Logic N-MOSFET TO-220',                     4.99),  -- O 4.99

    -- USB Port
    ('USB Type-C 16-Pin Mid-Mount Receptacle',            1.20),  -- E
    ('USB Type-C 24-Pin Full-Feature Receptacle',         2.50),  -- E
    ('Micro-USB Type-B 5-Pin SMD Receptacle',             0.59),  -- O 0.59
    ('USB Type-A Horizontal Receptacle',                  0.49)   -- O 0.49
) AS v(name, price_ron)
JOIN components c ON c.name = v.name
ON CONFLICT (component_id, valid_from) DO NOTHING;

SELECT COUNT(*) AS components_without_price
FROM components c
WHERE NOT EXISTS (SELECT 1 FROM component_prices p WHERE p.component_id = c.id);

COMMIT;
