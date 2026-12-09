# RiverWatch · Mentor Room 18 · Physical build

> **Hecho en Osa 2026** · Track: Built by Hand · Social Impact Tool · Maker: Mylo (@MyloC15) · Mentor: Matthias

RiverWatch is a flash flood alarm for people swimming in rivers. A sensor upriver tells a very loud horn at the swimming spot to go off before the flood gets there.

| The sensor | The Squawky |
|---|---|
| <img src="photos/sensor.jpg" width="280" alt="The RiverWatch sensor: a white waterproof box with the two round eyes of the ultrasonic sensor on the front"> | <img src="photos/squawky.jpg" width="280" alt="The Squawky: a white waterproof box with a black horn on top"> |
| Goes upriver, above the water. The two holes are the ultrasonic sensor. | Goes at the swimming spot. The horn on top is the alarm. |

## What we solve
RiverWatch solves flash floods with no warning for people swimming in rivers around Uvita.

For example: a few months ago, just before the hackathon launched, our friends Cal and Augustina were swimming in the bamboo forest river when a flash flood hit. Cal saw it coming, but only seconds before it reached them, and they were swept downstream. Thankfully, a search party found them relatively unscathed. They were very lucky.

Cal and Augustina had seconds. I built RiverWatch to give people minutes.

## How we built it
Before this project, I had never built anything physical. But I'd spent a lot of time vibe coding, so I got on my computer and started talking to Claude about my ideas.

- **Tools:** two ESP32 boards (an ESP32 for the sensor, an ESP32-C3 for the Squawky), an HC-SR04 ultrasonic sensor, a loud buzzer horn, Arduino (arduino-cli), Python, Claude, GitHub.
- **What we gave the AI:** my PRD, TRD and PROMPT (in this repo), and then my ideas one part at a time: the sensor, the radio, the alarm and the website.
- **One thing the AI got wrong:** once the AI screwed up the code, so I had to spend an hour getting another chat to comb through it. It also kept getting answers wrong and not understanding me. That was quite funny, but really irritating.

Each set costs around $20 in parts.

## How it works inside
I designed RiverWatch by answering five questions.

- **Where?** Upriver, because distance buys warning time.
- **How?** An ultrasonic sensor on an ESP32, mounted above the water. It times each echo to measure the level, so it never touches the water, rocks or logs a flood carries.
- **When?** Only on a real surge. It calibrates a baseline for the river's normal level, and raises the alarm when the water rises above it. The water must stay up for about a second (18 readings in a row), so one splash can't set it off, and a slower 8-second check catches gentle rises. The river version (saved for later) uses two sensors and also checks how fast the water is rising.
- **How does the warning travel?** Over its own network, board to board (ESP-NOW), with no Wi-Fi and no phone signal. It should reach hundreds of metres, and relay nodes could carry it further.
- **Who hears it?** The swimmers, through the **Squawky**, a very loud horn right at the swimming spot. What do all alarms do? Make loads of noise!

**What people see → the rules → the data:**
- **What people see:** the Squawky siren at the swimming spot, and a website that shows the sensor's readings in real time, a window into the system.
- **The rules:** the detector learns the normal level when you press CALIBRATE, then raises the alarm when the water goes above it. The siren plays for at least 20 seconds, and keeps going until the water is back to normal. The sensor sends the Squawky an "I'm alive" heartbeat every 2 seconds. If the heartbeats stop, the Squawky beeps every few seconds and the website shows LINK LOST, so a broken sensor never looks safe.
- **The data:** the distance from the sensor down to the water, about 15 readings a second.

| File or folder | What it does |
|---|---|
| `hardware/detector/` | The sensor board (board 1): measures the water, decides when to alarm, sends it by radio |
| `hardware/receiver/` | The Squawky (board 2): listens to the sensor and plays the siren |
| `hardware/detector-river/` | The river version of the detector, with two sensors (saved for later, not for the demo) |
| `hardware/sensor-test/` · `hardware/buzzer-test/` | Small tests I used to check the sensor and the buzzer worked |
| `index.html` | The website: live readings, the alarm and the CALIBRATE button |
| `about/` | The page the QR code opens: everything about RiverWatch, the eye animation and a flood simulator (`info.html` sends old QR codes there) |
| `bridge.py` · `start-riverwatch.sh` | Reads the boards over the USB cable and sends the readings to the website |
| `presentation/` | My Demo Day slides (`slides.html`, and `final.pdf` made from it) and `riverwatch-eye.mp4`, the logo closing its eye |
| `PRD.md` · `TRD.md` · `PROMPT.md` | What I'm building, how I'm building it, and my first prompt for the AI |

**Where it lives:** the hardware sits on the model river. The website runs on my laptop with the boards plugged in.

## What we learned and next steps
- **Who tried it and what we changed:** I tried it, and my dad tried it with me using the demo. My brother and sister tried it, and so did my mentor. I changed the code a bit after.
- **What works:** the sensor detects a surge on the model river and the Squawky goes off. The website shows the readings live.
- **What's still broken:** for the demo, the laptop powers the units, because my battery trials were unreliable. I haven't measured the full radio range or tested it on a real river yet.
- **What's next:** proper batteries with built-in solar power. Wi-Fi to stream real river data to the website, so people can check conditions at local bathing spots. Fully weatherproof cases, so it survives the floods it warns about. Flashing lights for people who can't hear the alarm.

## Try it
**Live link:** https://myloc15.github.io/river-watch/ (shows live readings only when the boards and bridge are running on the same computer)

**Slides:** [presentation/final.pdf](presentation/final.pdf) · present them live at https://myloc15.github.io/river-watch/presentation/slides.html (arrow keys to move, F for full screen)

**QR code:** scan it with a phone camera to open the [RiverWatch page](https://myloc15.github.io/river-watch/about/): everything about RiverWatch, the eye animation and a flood simulator you can try.

<img src="presentation/assets/qr.png" width="160" alt="QR code that opens myloc15.github.io/river-watch/about">

**How to run it on your computer:**
1. Download this repo.
2. Plug both ESP32 boards into the laptop with USB cables, and upload the code. Each folder's `sketch.yaml` says which USB port its board is on; change it if yours is different.
   ```bash
   arduino-cli compile --upload hardware/detector
   arduino-cli compile --upload hardware/receiver
   ```
3. Keep both boards plugged in.
4. Start the bridge: `python3 bridge.py`
5. Open http://localhost:8765 and press **CALIBRATE**.
6. Raise the water under the sensor and the Squawky goes off.

---

### ✅ Checklist before code freeze (Thu 10 Dec, 8 pm)
- [x] Photo of the build in the README
- [x] `presentation/final.pdf` is in the repo
- [x] No passwords, keys, phone numbers, emails or faces anywhere in the repo
- [ ] Final submission form sent
