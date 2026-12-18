-- Adds development boards and modules to the component library,
-- and points existing components at the footprint that matches their package.
-- Footprint names must exist in frontend/src/editor/logic/footprints.js.
-- Safe to run more than once.

BEGIN;

SELECT setval(pg_get_serial_sequence('component_types', 'id'), (SELECT COALESCE(MAX(id), 1) FROM component_types));
SELECT setval(pg_get_serial_sequence('components', 'id'), (SELECT COALESCE(MAX(id), 1) FROM components));

INSERT INTO component_types (name)
SELECT v.name
FROM (VALUES ('Development Board'), ('Module')) AS v(name)
WHERE NOT EXISTS (SELECT 1 FROM component_types t WHERE t.name = v.name);

INSERT INTO components (type_id, name, footprint)
SELECT t.id, v.name, v.footprint
FROM (VALUES
    ('Development Board', 'Arduino Uno R3 (Shield Footprint)',     'ARDUINO-UNO-SHIELD'),
    ('Development Board', 'Arduino Mega 2560 (Shield Footprint)',  'ARDUINO-MEGA-SHIELD'),
    ('Development Board', 'Arduino Nano',                          'ARDUINO-NANO'),
    ('Development Board', 'Arduino Pro Mini 5V 16MHz',             'ARDUINO-PRO-MINI'),
    ('Development Board', 'ESP32 DevKitC 38-Pin',                  'ESP32-DEVKITC-38'),
    ('Development Board', 'NodeMCU ESP8266 v2',                    'NODEMCU-ESP8266'),
    ('Development Board', 'Wemos D1 Mini ESP8266',                 'WEMOS-D1-MINI'),
    ('Development Board', 'Raspberry Pi Pico',                     'RPI-PICO'),
    ('Development Board', 'Raspberry Pi Pico W',                   'RPI-PICO'),
    ('Development Board', 'Seeed XIAO RP2040',                     'XIAO'),
    ('Development Board', 'STM32F103C8T6 Blue Pill',               'STM32-BLUEPILL'),
    ('Module',            'ESP32-WROOM-32 Wi-Fi/Bluetooth Module', 'ESP32-WROOM-32'),
    ('Module',            'HC-05 Bluetooth Serial Module',         'HC-05'),
    ('Module',            'NRF24L01 2.4GHz Transceiver Module',    'NRF24L01'),
    ('Module',            'MicroSD Card SPI Module',               'MICROSD-MODULE')
) AS v(type_name, name, footprint)
JOIN component_types t ON t.name = v.type_name
WHERE NOT EXISTS (SELECT 1 FROM components c WHERE c.name = v.name);

UPDATE components c
SET footprint = v.footprint
FROM (VALUES
    ('47uF Tantalum Capacitor 16V Case-B',       'CASE-B-3528'),
    ('100uH Axial Through-Hole Inductor',        'AXIAL-10.16'),
    ('ATmega328P-AU TQFP-32',                    'TQFP-32'),
    ('RP2040 Microcontroller QFN-56',            'QFN-56'),
    ('ESP32-S3-WROOM-1',                         'ESP32-S3-WROOM-1'),
    ('CP2102N USB-to-UART Bridge QFN-24',        'QFN-24'),
    ('TPS61023 Boost Converter WSON-6',          'WSON-6'),
    ('1N4148 Switching Diode DO-35',             'DO-35'),
    ('BAT54C Dual Series Schottky SOT-23',       'SOT-23'),
    ('BZX84C5V1 5.1V Zener Diode SOT-23',        'SOT-23'),
    ('USBLC6-2SC6 USB ESD Protection SOT-23-6',  'SOT-23-6'),
    ('8MHz Crystal HC49-SMD',                    'HC49-SMD'),
    ('12MHz Crystal HC49-SMD',                   'HC49-SMD'),
    ('16MHz Crystal HC49-SMD',                   'HC49-SMD'),
    ('32.768kHz RTC Crystal 3215 SMD',           '3215'),
    ('250mA Resettable PTC Fuse 0805',           '0805'),
    ('1A Resettable PTC Fuse 1812',              '1812'),
    ('JST-PH 2-Pin Right-Angle Header',          'JST-PH-2'),
    ('MicroSD Card Push-Push Slot',              'MICROSD-PUSH'),
    ('2.54mm 2x20 GPIO Header',                  'HEADER-2x20'),
    ('WS2812B Addressable RGB LED 5050',         'LED-5050'),
    ('BME280 Temp/Humidity/Pressure Sensor',     'LGA-8-2.5'),
    ('MPU-6050 6-Axis IMU Gyro/Accel',           'QFN-24'),
    ('INA219 I2C Current/Power Monitor',         'SOT-23-8'),
    ('6N137 High-Speed Optocoupler SOP-8',       'SOIC-8'),
    ('U.FL / IPEX Coaxial RF Connector',         'U.FL')
) AS v(name, footprint)
WHERE c.name = v.name;

COMMIT;
