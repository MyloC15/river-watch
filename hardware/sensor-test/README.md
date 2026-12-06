# HC-SR04 sensor test

Checks the ultrasonic sensor works before we build the detector.

## Wiring

| HC-SR04 pin | Goes to on the ESP32 |
|---|---|
| VCC  | VIN (5V, from USB) |
| GND  | GND |
| TRIG | GPIO 5 (labelled D5 or P5) |
| ECHO | 1 kΩ resistor, then GPIO 18 (D18). Also a 2 kΩ resistor from GPIO 18 to GND |

The two resistors are a **voltage divider**. The HC-SR04's ECHO pin puts out 5V,
but the ESP32's pins are only safe up to 3.3V. The divider drops 5V to about 3.3V.
(No 2 kΩ? Use two 1 kΩ in series.)

```
HC-SR04 ECHO ──[ 1kΩ ]──┬── ESP32 GPIO 18
                        │
                      [ 2kΩ ]
                        │
                       GND
```

## Upload and watch

From the repo folder (board and port come from `sketch.yaml`):

```bash
arduino-cli compile --upload hardware/sensor-test
```

```bash
arduino-cli monitor -p /dev/cu.usbserial-120 -c baudrate=115200
```

Press Ctrl+C to stop the monitor. Close it before uploading again, because only one program can use the port at a time.

You should see `distance: 34.2 cm` a few times a second. Move your hand closer
and the number drops; under 20 cm the blue LED on the board lights up.
`no echo` means nothing is in range or a wire is loose.
