# Smart Buzzer Wiring Guide

This document describes the standard wiring for every Smart Buzzer HUB and POD.

Always disconnect USB power before connecting or moving wires.

## Standard wire colors

| Purpose                 | Color  |
| ----------------------- | ------ |
| 5V power                | Red    |
| Ground                  | Black  |
| I2C SDA                 | Blue   |
| I2C SCL                 | Yellow |
| Button or lever signal  | Green  |
| POD button LED positive | Orange |

Use the same colors on every HUB and POD to make assembly and troubleshooting easier.

### Wire reuse rule

A single conductor may be used more than once only when both ends are on the same electrical net. In practice, a single black ground wire can be split and connected to multiple GND points, and a single red 3V3 wire can be split to multiple 3V3 inputs. Different signals must never share the same wire.

For example, one black wire can go to the POD OLED GND and the HUB reset lever GND at the same time, because both are ground. But one wire cannot carry both a button signal and a joystick signal, because those are different GPIO inputs.

### 5-wire limit

A 5-wire bundle is not enough to run every feature on the HUB at once. A full hub with 4 sound buttons and a joystick needs separate signal conductors for each button and each joystick axis/input. The ground is shared, but the signals are not. The ground wire can be reused, but each unique GPIO still needs its own wire.

This means the realistic 5-wire minimum is only a subset of the full hub, such as reset lever + shared ground, or a single button with ground reused. To include all 4 sound buttons, you need more than 5 conductors.

## POD wiring

### Small SSD1306 I2C OLED

| OLED terminal | ESP32 POD pin   | Wire color |
| ------------- | --------------- | ---------- |
| `VCC`         | `3V3` (3.3V)    | Red        |
| `GND`         | `GND`           | Black      |
| `SDA`         | `D21` / GPIO 21 | Blue       |
| `SCL`         | `D22` / GPIO 22 | Yellow     |

Power the small OLED from the ESP32's `3V3` pin.

### Four-terminal illuminated buzz button

The POD button has two independent pairs of terminals:

1. Two switch terminals that close together when the button is pressed.
2. Two LED terminals, normally marked `+` and `-`.

| Button terminal   | ESP32 POD pin | Wire color |
| ----------------- | ------------- | ---------- |
| Switch terminal 1 | `D4` / GPIO 4 | Green      |
| Switch terminal 2 | `GND`         | Black      |
| LED `+`           | `D5` / GPIO 5 | Orange     |
| LED `-`           | `GND`         | Black      |

The two switch terminals have no polarity and can be swapped. Pressing the button connects `D4` to ground. The firmware uses the ESP32's internal pull-up resistor, so the switch does not need an external resistor.

The LED terminals do have polarity. Connect LED `+` to `D5` and LED `-` to ground. The firmware turns `D5` on only when that POD wins.

Only connect the LED directly to `D5` if the button contains a suitable resistor and its LED is rated for 3.3V operation within the ESP32 GPIO current limit. A higher-voltage or higher-current illuminated button requires an appropriate resistor and transistor/MOSFET driver.

## HUB wiring

### Two-terminal reset lever

| Lever terminal | ESP32 HUB pin   | Wire color |
| -------------- | --------------- | ---------- |
| Terminal 1     | `D15` / GPIO 15 | Green      |
| Terminal 2     | `GND`           | Black      |

Pressing the lever closes the connection between `D15` and ground and resets the current buzzer round.

The two lever terminals have no polarity and can be swapped. No external resistor is required because the firmware enables the ESP32's internal pull-up resistor.

### Four sound buttons

Label the buttons `S1`, `S2`, `S3`, and `S4`. Connect one terminal from every
button to the same ground terminal block. Each remaining terminal needs its own
GPIO so the HUB can identify which sound the mini PC should play.

| Button | Signal terminal | Ground terminal | Suggested signal color |
| ------ | --------------- | --------------- | ---------------------- |
| `S1`   | `D25` / GPIO 25 | Shared `GND`    | Yellow                 |
| `S2`   | `D26` / GPIO 26 | Shared `GND`    | White                  |
| `S3`   | `D27` / GPIO 27 | Shared `GND`    | Green                  |
| `S4`   | `D33` / GPIO 33 | Shared `GND`    | Blue                   |

No external resistors are required. The firmware enables the ESP32's internal
pull-up resistor on every input and sends one serial event per button press.

### Sound button LEDs

The four LED positive terminals may share one suitable power rail in parallel.
The correct rail depends on the voltage rating printed on the illuminated
buttons. Do not connect 12V LEDs to an ESP32 power pin.

Each LED negative terminal connects to its own channel of a transistor/MOSFET
driver. The driver inputs connect to the HUB as follows:

| Button LED | Driver input | LED positive |
| ---------- | ------------ | ------------ |
| `S1`       | `D21` / GPIO 21 | Shared rated supply |
| `S2`       | `D22` / GPIO 22 | Shared rated supply |
| `S3`       | `D23` / GPIO 23 | Shared rated supply |
| `S4`       | `D32` / GPIO 32 | Shared rated supply |

Connect the driver's ground to ESP32 `GND`. Do not connect the LED negative
terminals directly to ESP32 ground, because that would leave the LEDs on
continuously. Do not power the LEDs directly from the GPIO pins.

## Quick reference

### POD

```text
OLED VCC -> ESP32 3V3   (red)
OLED GND -> ESP32 GND   (black)
OLED SDA -> ESP32 D21   (blue)
OLED SCL -> ESP32 D22   (yellow)
Button switch terminal 1 -> ESP32 D4  (green)
Button switch terminal 2 -> ESP32 GND (black)
Button LED +             -> ESP32 D5  (orange)
Button LED -             -> ESP32 GND (black)
```

### HUB

```text
Reset lever terminal 1 -> ESP32 D15 (green)
Reset lever terminal 2 -> ESP32 GND (black)
Sound button S1 terminal 1 -> ESP32 D25 (yellow)
Sound button S2 terminal 1 -> ESP32 D26 (white)
Sound button S3 terminal 1 -> ESP32 D27 (green)
Sound button S4 terminal 1 -> ESP32 D33 (blue)
Sound buttons S1-S4 terminal 2 -> shared ESP32 GND (black)
Sound LEDs S1-S4 positive -> shared rated power supply
Sound LED S1 negative -> driver channel controlled by GPIO 21
Sound LED S2 negative -> driver channel controlled by GPIO 22
Sound LED S3 negative -> driver channel controlled by GPIO 23
Sound LED S4 negative -> driver channel controlled by GPIO 32
Driver GND -> shared ESP32 GND
```

A single black ground wire may be split and reused across all GND connections because they are all on the same electrical net. Different GPIO signals still need their own separate wire.

## Troubleshooting the hub

- Verify the reset lever is between `D15` and `GND`.
- Verify all sound button signal wires are connected to the correct GPIOs and that all grounds are commoned together.
- Disconnect the buzzer dashboard and all serial monitors before using the browser-based firmware flasher.
