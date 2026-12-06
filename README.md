# RiverWatch · Team 18 · Physical build

> **Hecho en Osa 2026** · Track: Built by Hand · Social Impact Tool · Maker: Mylo (@MyloC15) · Mentor: Matthias

RiverWatch is a flash flood alarm for people swimming in rivers. A sensor upriver warns a very loud horn at the swimming spot before the flood gets there.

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

- **Tools:** two ESP32 boards, an HC-SR04 ultrasonic sensor, a passive buzzer, Arduino (arduino-cli), Python, Claude, GitHub.
- **What we gave the AI:** my PRD, TRD and PROMPT (in this repo), and then my ideas one part at a time: the sensor, the radio, the alarm and the website.
- **One thing the AI got wrong:** once the AI screwed up the code, so I had to spend an hour getting another chat to comb through it. It also kept getting answers wrong and not understanding me. That was quite funny, but really irritating.

Each set costs around $20 in parts.

## How it works inside
I designed RiverWatch by answering five questions.

- **Where?** Upriver, because distance buys warning time.
- **How?** An ultrasonic sensor on an ESP32, mounted above the water. It times each echo to measure the level, so it never touches the water, rocks or logs a flood carries.
- **When?** Only on a real surge. It calibrates a baseline for the river's normal level, and only raises the alarm when the water rises too high, too fast.
- **How does the warning travel?** Over its own network, board to board (ESP-NOW), with no Wi-Fi and no phone signal. It should reach hundreds of metres, and relay nodes could carry it further.
- **Who hears it?** The swimmers, through the **Squawky**, a very loud horn right at the swimming spot. What do all alarms do? Make loads of noise!

**What people see → the rules → the data:**
- **What people see:** the Squawky siren at the swimming spot, and a website that shows the sensor's readings in real time, a window into the system.
- **The rules:** the detector learns the normal level when you press CALIBRATE, then raises the alarm when the water goes above it. If the Squawky stops hearing the sensor (no heartbeat), it shows a warning.
- **The data:** the distance from the sensor down to the water, about 15 readings a second.

| File or folder | What it does |
|---|---|
| `hardware/detector/` | The sensor board (board 1): measures the water, decides when to alarm, sends it by radio |
| `hardware/receiver/` | The Squawky (board 2): listens to the sensor and plays the siren |
| `hardware/detector-river/` | The river version of the detector, with two sensors (saved for later, not for the demo) |
| `hardware/sensor-test/` · `hardware/buzzer-test/` | Small tests I used to check the sensor and the buzzer worked |
| `index.html` | The website: live readings, the alarm, the CALIBRATE button and a demo mode |
| `bridge.py` · `start-riverwatch.sh` | Reads the boards over the USB cable and sends the readings to the website |
| `PRD.md` · `TRD.md` · `PROMPT.md` | What I'm building, how I'm building it, and my first prompt for the AI |

**Where it lives:** the hardware sits on the model river. The website is at the live link below (demo mode), or on my laptop with the boards plugged in (live mode).

## What we learned and next steps
- **Who tried it and what we changed:** I tried it, and my dad tried it with me using the demo. My brother and sister tried it, and so did my mentor. I changed the code a bit after.
- **What works:** the sensor detects a surge on the model river and the Squawky goes off. The website shows the readings live.
- **What's still broken:** for the demo, the laptop powers the units, because my battery trials were unreliable. I haven't measured the full radio range or tested it on a real river yet.
- **What's next:** proper batteries with built-in solar power. Wi-Fi to stream real river data to the website, so people can check conditions at local bathing spots. Weatherproof cases, so it survives the floods it warns about. Flashing lights for people who can't hear the alarm.

## Try it
**Live link:** https://myloc15.github.io/river-watch/ (press **Demo mode**, then **Simulate surge**)

**How to run it on your computer:**
1. Download this repo.
2. Upload the code to the two ESP32 boards:
   ```bash
   arduino-cli compile --upload hardware/detector
   arduino-cli compile --upload hardware/receiver
   ```
3. Plug both boards into the laptop with USB cables.
4. Start the bridge: `python3 bridge.py`
5. Open http://localhost:8765 and press **CALIBRATE**.
6. Raise the water under the sensor and the Squawky goes off.

No boards? Open `index.html` and press **Demo mode**.

---

### ✅ Checklist before code freeze (Thu 10 Dec, 8 pm)
- [x] Photo of the build in the README
- [ ] `presentation/final.pdf` is in the repo
- [ ] No passwords, keys, phone numbers, emails or faces anywhere in the repo
- [ ] Final submission form sent
