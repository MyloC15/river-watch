# Passive buzzer test (board 2)

Plays two beeps, then three siren sweeps, then stays quiet for 3 seconds, over and over.

## Wiring

| Buzzer pin | Goes to on the ESP32 |
|---|---|
| + (often the longer leg, or marked +) | 100 Ω resistor, then GPIO 4 on the ESP32-C3 (GPIO 25 on a classic ESP32) |
| − | GND |

The 100 Ω resistor limits the current so the pin doesn't get overloaded.
No resistor handy? It will still work for a quick test, just don't leave it like that.

This is fine for testing, but too quiet for the river. The real siren will need
a transistor or a driver module so it can get more power than a pin can give.

## Upload

```bash
arduino-cli compile --upload hardware/buzzer-test
```
