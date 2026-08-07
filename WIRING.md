# Smart Buzzer Wiring Guide

This document describes the standard wiring for every Smart Buzzer HUB and POD.

Always disconnect USB power before connecting or moving wires.

## Standard wire colors

| Purpose | Color |
|---|---|
| 5V power | Red |
| Ground | Black |
| I2C SDA | Blue |
| I2C SCL | Yellow |
| Button or lever signal | Green |
| POD button LED positive | Orange |

Use the same colors on every HUB and POD to make assembly and troubleshooting easier.

## POD wiring

### 20x4 I2C LCD

| LCD terminal | ESP32 POD pin | Wire color |
|---|---|---|
| `VCC` | `VIN` (5V) | Red |
| `GND` | `GND` | Black |
| `SDA` | `D21` / GPIO 21 | Blue |
| `SCL` | `D22` / GPIO 22 | Yellow |

Do not connect the LCD's `VCC` terminal to the ESP32's `3V3` pin. The LCD is powered from `VIN` while the ESP32 is USB-powered.

### Four-terminal illuminated buzz button

The POD button has two independent pairs of terminals:

1. Two switch terminals that close together when the button is pressed.
2. Two LED terminals, normally marked `+` and `-`.

| Button terminal | ESP32 POD pin | Wire color |
|---|---|---|
| Switch terminal 1 | `D4` / GPIO 4 | Green |
| Switch terminal 2 | `GND` | Black |
| LED `+` | `D5` / GPIO 5 | Orange |
| LED `-` | `GND` | Black |

The two switch terminals have no polarity and can be swapped. Pressing the button connects `D4` to ground. The firmware uses the ESP32's internal pull-up resistor, so the switch does not need an external resistor.

The LED terminals do have polarity. Connect LED `+` to `D5` and LED `-` to ground. The firmware turns `D5` on only when that POD wins.

Only connect the LED directly to `D5` if the button contains a suitable resistor and its LED is rated for 3.3V operation within the ESP32 GPIO current limit. A higher-voltage or higher-current illuminated button requires an appropriate resistor and transistor/MOSFET driver.

## HUB wiring

### 20x4 I2C LCD

| LCD terminal | ESP32 HUB pin | Wire color |
|---|---|---|
| `VCC` | `VIN` (5V) | Red |
| `GND` | `GND` | Black |
| `SDA` | `D21` / GPIO 21 | Blue |
| `SCL` | `D22` / GPIO 22 | Yellow |

Do not connect the LCD's `VCC` terminal to the ESP32's `3V3` pin. The LCD is powered from `VIN` while the ESP32 is USB-powered.

### Two-terminal reset lever

| Lever terminal | ESP32 HUB pin | Wire color |
|---|---|---|
| Terminal 1 | `D15` / GPIO 15 | Green |
| Terminal 2 | `GND` | Black |

Pressing the lever closes the connection between `D15` and ground and resets the current buzzer round.

The two lever terminals have no polarity and can be swapped. No external resistor is required because the firmware enables the ESP32's internal pull-up resistor.

## Quick reference

### POD

```text
LCD VCC  -> ESP32 VIN   (red)
LCD GND  -> ESP32 GND   (black)
LCD SDA  -> ESP32 D21   (blue)
LCD SCL  -> ESP32 D22   (yellow)
Button switch terminal 1 -> ESP32 D4  (green)
Button switch terminal 2 -> ESP32 GND (black)
Button LED +             -> ESP32 D5  (orange)
Button LED -             -> ESP32 GND (black)
```

### HUB

```text
LCD VCC  -> ESP32 VIN   (red)
LCD GND  -> ESP32 GND   (black)
LCD SDA  -> ESP32 D21   (blue)
LCD SCL  -> ESP32 D22   (yellow)
Reset lever terminal 1 -> ESP32 D15 (green)
Reset lever terminal 2 -> ESP32 GND (black)
```

## Troubleshooting the LCD

- Backlight on with solid boxes: the LCD has power but has not initialized. Verify `SDA`, `SCL`, and the installed firmware.
- Backlight on with no visible characters: slowly adjust the contrast screw on the I2C backpack.
- No backlight: verify `VCC -> VIN` and `GND -> GND`.
- Disconnect the buzzer dashboard and all serial monitors before using the browser-based firmware flasher.
