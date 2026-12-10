// Riverwatch detector (board 1).
// Waits for CALIBRATE on the website, learns the water level then, and
// tells the receiver (board 2) by radio when the water rises above it. Uses ESP-NOW: the ESP32's built-in Wi-Fi radio
// talking straight to another ESP32, no router needed.
//
// Wiring is the same as hardware/sensor-test:
//   VCC -> VIN, GND -> GND, TRIG -> GPIO 5,
//   ECHO -> 1k -> GPIO 18, with 2k from GPIO 18 to GND.

#include <WiFi.h>
#include <esp_now.h>
#include <Preferences.h>

const uint8_t MESSAGE_VERSION = 4;

const int TRIG_PIN = 5;
const int ECHO_PIN = 18;
const int LED_PIN = 2;

// Alarm when the water is this much higher than the learned normal level.
// 2.54 cm = 1 inch.
const float RISE_CM = 2.54;

// ===== DEMO ALARM: tune these for your model river =====
// The board waits until you press CALIBRATE on the website. It then learns
// the water level and how much it wobbles by itself, and the alarm goes off
// as soon as the water is higher than that wobble (plus ABOVE_CM), however
// slowly it got there. The sensor sees in steps of about 0.4 cm, so 0.2 cm
// is "half a step" (a couple of millimetres).
// (Never more than ABOVE_MAX_CM, even if the river wobbles a lot.)
const float ABOVE_CM = 0.2;
const float ABOVE_MAX_CM = 0.6;          // if the river wobbles a lot (your real pours are 0.4-0.7 cm)

// The siren plays for at least MIN_ALARM_MS. After that it stops by itself
// once the water is back to normal, but keeps going while it stays high.
// (CALIBRATE also stops it.)
const bool LATCH_ALARM = false;
const unsigned long MIN_ALARM_MS = 20000;
// The old slow follow-down (below) stays off. Instead, FOLLOW DOWN: if the
// water settles lower than normal (it flowed away, or CALIBRATE was pressed
// while it was still high), normal moves down to where the water really is,
// so the next pour is measured from there. Normal never moves up by itself.
const bool FOLLOW_WATER_DOWN = false;
const float SETTLE_BELOW_CM = 0.3;              // this much lower (8 s average)
const unsigned long SETTLE_AFTER_MS = 3000;     // for this long

// AUTO-RESET: the alarm clears once the water has been back near normal
// (less than half the alarm line higher) for this long.
const unsigned long RESET_MS = 1000;

// HEARTBEAT: an "I'm alive" message to the Squawky board this often.
const unsigned long HEARTBEAT_MS = 2000;

// Wait between readings. The HC-SR04 needs about 60 ms so that it doesn't
// hear the previous ping's echo.
const int READ_EVERY_MS = 60;

// CALIBRATING: after CALIBRATE we take this many readings (about 4 s).
// Their trimmed average (see levelOf) becomes the normal level, and how much
// the river wobbles by itself during those 4 s sets how big a rise counts.
// (Shorter than 4 s misses the river's slower wobble, and the simulated
// gentle river then gets false alarms.)
const int LEARN_READINGS = 64;
// If the readings are all over the place (a hand, something in the way),
// it keeps calibrating instead of learning a wrong level.
const float LEARN_STEADY_CM = 4.0;

// AFTERWARDS (only if FOLLOW_WATER_DOWN is true; it is off for the demo):
// if the water stays lower than normal for a while, normal
// slowly follows it down. It never follows the water UP on its own, or a
// slow flood could be learned as "normal" and never sound the alarm.
// The sensor's readings jump in steps of about 0.4 cm and slowly wander up
// and down by a step or two, so only a clear drop counts.
const float FOLLOW_DOWN_CM = 1.0;        // ignore smaller changes (wobble)
// A big drop is not followed slowly. If it is steady, learn it again:
// quickly just after switch-on (something was probably in the way), but
// only after a minute later on (it is probably bad readings).
const float BIG_DROP_CM = 5.0;
const unsigned long SETTLE_MS = 120000;
const unsigned long RELEARN_EARLY_MS = 4000;
const unsigned long RELEARN_LATE_MS = 60000;
const int FOLLOW_DOWN_READINGS = 30;     // must stay lower for about 2 s
const float FOLLOW_STEP_CM = 0.02;       // then move about 0.3 cm a second, right down to the water

// BIG JUMP (a hand, a big pour): this many readings in a row (about 0.25 s)
// must all be at least riseCm higher AND agree with each other (within
// JUMP_AGREE_CM). Splash readings from a drip are scattered; a hand or a
// real pour gives the same distance every time.
const int JUMP_READINGS = 4;
const float JUMP_AGREE_CM = 1.5;

// Closer than this the sensor can't be trusted: water may be touching it.
// (The HC-SR04 can't measure much under about 3 cm.)
const float TOO_CLOSE_CM = 3.0;
const float FAR_JUMP_CM = 20.0;

// This many missing echoes in a row (about 2 s) means a sensor fault.
const int FAULT_READINGS = 20;
// A few missing echoes in a row (about 0.3 s) keep an alarm on: the water
// may be touching the sensor. A single one now and then is just the sensor.
const int MISSED_HOLD = 5;

// HOW A SMALL RISE IS RECOGNISED (and told apart from a drip or a ripple):
// 1. The water level is the trimmed average of the last HISTORY readings
//    (about 1 s): sort them, drop the lowest and highest TRIM share (drip
//    splashes, stray echoes), and average the rest. A real rise moves every
//    reading; a splash only moves one or two.
// 2. The rise must stay above the alarm line for ABOVE_READINGS readings in
//    a row (about 1 s). A drip's ripple dies away quicker than that.
// 3. The alarm line is ABOVE_CM (2 mm) plus WOBBLE_MARGIN times how much the
//    level wobbled by itself while calibrating ("what it's used to"), but
//    never above ABOVE_MAX_CM.
// 4. A second, slower check averages the last SLOW_HISTORY readings (about
//    8 s). The river's own up-and-down cancels out over 8 s, but a real rise
//    doesn't, so this check can use a lower line (SLOW_MARGIN) and catches
//    slow fills and small pours on a wobbly river.
// 5. QUICK RISE: a clear rise (at least QUICK_CM, and at least QUICK_TIMES
//    the alarm line) is believed sooner: the average of the middle of just
//    the last QUICK_HISTORY readings (about 0.6 s, QUICK_DROP thrown away at
//    each end) must stay that high for QUICK_READINGS readings in a row
//    (about 0.6 s). A 2 cm pour sounds the alarm about 0.4 s sooner. A short
//    burst of odd readings (a drip, a fingertip) is thrown away, so it fools
//    this check no more often than the others.
const int HISTORY = 16;
const float TRIM = 0.2;
const int ABOVE_READINGS = 18;
const float WOBBLE_MARGIN = 1.5;
const int SLOW_HISTORY = 120;
const float SLOW_MARGIN = 0.5;
const int SLOW_ABOVE_READINGS = 30;
const int QUICK_HISTORY = 10;
const int QUICK_READINGS = 10;
const int QUICK_DROP = 3;        // readings thrown away at each end, so a short burst of odd readings can't count
const float QUICK_CM = 1.0;
const float QUICK_TIMES = 2.0;

// The Squawky boards' MAC addresses: messages go only to these boards.
// Both are listed, so whichever Squawky is switched on gets the alarm.
const int RECEIVERS = 2;
uint8_t RECEIVER_MAC[RECEIVERS][6] = {
  {0x44, 0x7B, 0x30, 0x88, 0x20, 0x98},  // ESP32-C3 board 2
  {0xD4, 0xE9, 0xF4, 0x04, 0x5C, 0xE8},  // classic ESP32 board 2 (the older one)
};

const float CM_PER_US = 0.0343 / 2.0;
const unsigned long ECHO_TIMEOUT_US = 30000;

// What we send. The receiver has an identical copy of this.
struct Message {
  uint32_t count;   // goes up by one every message, handy for spotting gaps
  float cm;         // latest distance, or -1 if no echo
  bool alarm;       // true = make a sound
  bool fault;       // true = the sensor has stopped reading
  uint8_t version;  // must be MESSAGE_VERSION, so mixed-up code is ignored
  bool learning;    // true = normal level not known yet, so not "safe"
  bool heartbeat;   // true = this message is the "I'm alive" one
  bool waiting;     // true = waiting for CALIBRATE, so not watching yet
};

Message msg = {0, -1, false, false, MESSAGE_VERSION, false, false, true};
int missedInARow = 0;
bool holding = false;
bool waiting = true;  // until CALIBRATE is pressed on the website
String command;       // text arriving from the website, one line at a time
unsigned long nearSinceMs = 0;  // when the water got back near normal, 0 = not yet
unsigned long alarmSinceMs = 0; // when the alarm started
unsigned long lowerSinceMs = 0; // when the water settled lower than normal, 0 = not
unsigned long lastHeartbeatMs = 0;
float normalCm = -1;  // learned distance to the normal water level
float learn[LEARN_READINGS];
int learnCount = 0;
int lowerInARow = 0;
int risenInARow = 0;
float lastRisenCm = -1;
bool following = false;  // normal is moving down to a lower water level
float riseCm = RISE_CM;        // these two grow if the water is choppy
float aboveCm = ABOVE_CM;
unsigned long learnedMs = 0;
unsigned long bigDropMs = 0;   // when a big drop started, 0 = none
float lastCm = -1;
bool underwater = false;
int backToNormal = 0;
int aboveInARow = 0;
int quickInARow = 0;
Preferences saved;
float history[HISTORY];
float slowHistory[SLOW_HISTORY];
int slowCount = 0;
int slowAboveInARow = 0;
float slowAboveCm = ABOVE_CM;
int historyCount = 0;

void forgetRecent() {
  lowerSinceMs = 0;
  historyCount = 0;
  risenInARow = 0;
  aboveInARow = 0;
  quickInARow = 0;
  slowCount = 0;
  slowAboveInARow = 0;
}

void sortFloats(float *s, int n) {
  for (int i = 1; i < n; i++) {
    for (int j = i; j > 0 && s[j] < s[j - 1]; j--) {
      float x = s[j]; s[j] = s[j - 1]; s[j - 1] = x;
    }
  }
}

// Trimmed average: sort, drop the lowest and highest TRIM share, average
// the rest. Odd numbers (splashes, stray echoes) can't move it, but unlike a
// plain middle value it doesn't jump between the sensor's 0.4 cm steps.
// (Sorts the array it is given.)
float levelOf(float *s, int n, int drop) {
  sortFloats(s, n);
  float sum = 0;
  for (int i = drop; i < n - drop; i++) sum += s[i];
  return sum / (n - 2 * drop);
}

float levelOf(float *s, int n) {
  return levelOf(s, n, (int)(n * TRIM));
}

// The water level over the last 8 s or so.
float slowLevel() {
  static float s[SLOW_HISTORY];
  memcpy(s, slowHistory, sizeof(s));
  return levelOf(s, SLOW_HISTORY);
}

// The water level over just the last QUICK_HISTORY readings (about 0.6 s).
float quickLevel() {
  float s[QUICK_HISTORY];
  for (int k = 0; k < QUICK_HISTORY; k++) s[k] = history[(historyCount - 1 - k) % HISTORY];
  return levelOf(s, QUICK_HISTORY, QUICK_DROP);
}

// The water level now, from the last HISTORY readings.
float recentLevel() {
  float s[HISTORY];
  memcpy(s, history, sizeof(s));
  return levelOf(s, HISTORY);
}

float readDistanceCm() {
  digitalWrite(TRIG_PIN, LOW);
  delayMicroseconds(2);
  digitalWrite(TRIG_PIN, HIGH);
  delayMicroseconds(10);
  digitalWrite(TRIG_PIN, LOW);
  unsigned long duration = pulseIn(ECHO_PIN, HIGH, ECHO_TIMEOUT_US);
  if (duration == 0) return -1;
  return duration * CM_PER_US;
}

void saveNormal() {
  saved.putFloat("normal", normalCm);
  saved.putFloat("rise", riseCm);
  saved.putFloat("demo", aboveCm);
  saved.putFloat("slow", slowAboveCm);
}

void setNormal(float cm, float spread, float wobble) {
  normalCm = cm;
  riseCm = max(RISE_CM, spread * 2.0f);
  aboveCm = min(ABOVE_CM + WOBBLE_MARGIN * wobble, ABOVE_MAX_CM);
  slowAboveCm = min(ABOVE_CM + SLOW_MARGIN * wobble, ABOVE_MAX_CM);
  learnedMs = millis();
  forgetRecent();
  lowerInARow = 0;
  following = false;
  bigDropMs = 0;
  saveNormal();
  Serial.printf("Normal level learned: %.1f cm (river wobbles %.1f cm, alarm at %.1f cm rise)\n", normalCm, wobble, aboveCm);
}

// Collect readings until we have a steady set, then set the normal level.
void learnNormal(float cm) {
  // Too close to measure a rise properly: keep learning (CALIBRATING).
  if (cm <= 0 || cm < TOO_CLOSE_CM) return;
  learn[learnCount++] = cm;
  if (learnCount < LEARN_READINGS) return;
  learnCount = 0;
  // How much the level wobbles by itself: the level of every run of HISTORY
  // readings in a row (the same check the alarm uses), highest minus lowest.
  float lo = 1e9, hi = -1e9;
  for (int b = 0; b + HISTORY <= LEARN_READINGS; b++) {
    float piece[HISTORY];
    memcpy(piece, learn + b, sizeof(piece));
    float lv = levelOf(piece, HISTORY);
    lo = min(lo, lv);
    hi = max(hi, lv);
  }
  float level = levelOf(learn, LEARN_READINGS);  // sorts learn
  // Ignore the lowest and highest few; the rest must roughly agree.
  float spread = learn[LEARN_READINGS * 5 / 6] - learn[LEARN_READINGS / 6];
  if (spread > LEARN_STEADY_CM) {
    Serial.printf("Not steady (readings wobble %.1f cm), learning again\n", spread);
    return;
  }
  setNormal(level, spread, hi - lo);
}

void saveAlarm(bool on) {
  saved.putFloat("alarm", on ? 1 : 0);
}

// CALIBRATE from the website: forget everything and learn the level now.
// This also switches off an alarm that was left on.
void startCalibrating() {
  waiting = false;
  normalCm = -1;
  learnCount = 0;
  holding = false;
  nearSinceMs = 0;
  underwater = false;
  backToNormal = 0;
  following = false;
  lowerInARow = 0;
  bigDropMs = 0;
  forgetRecent();
  saveAlarm(false);
  Serial.println("Calibrating: keep clear for 4 seconds");
}

// The website sends "CAL" (and a new line) down the USB cable.
void checkCommands() {
  while (Serial.available() > 0) {
    char c = Serial.read();
    if (c == '\n' || c == '\r') {
      if (command == "CAL") startCalibrating();
      command = "";
    } else if (command.length() < 20) {
      command += c;
    }
  }
}

bool isRisen(float cm) {
  return cm > 0 && normalCm > 0 && normalCm - cm >= riseCm;
}

void setup() {
  Serial.begin(115200);
  pinMode(TRIG_PIN, OUTPUT);
  pinMode(ECHO_PIN, INPUT);
  pinMode(LED_PIN, OUTPUT);
  digitalWrite(TRIG_PIN, LOW);
  delay(500);
  Serial.println();
  Serial.println("Riverwatch detector starting");

  // Switching on or pressing EN waits for CALIBRATE. If the board crashed or
  // its battery dipped, carry on with the old level (and alarm): learning
  // again now could mistake flood water for normal.
  saved.begin("riverwatch");
  esp_reset_reason_t why = esp_reset_reason();
  if (why != ESP_RST_POWERON && why != ESP_RST_EXT) {
    normalCm = saved.getFloat("normal", -1);
    riseCm = saved.getFloat("rise", RISE_CM);
    aboveCm = min(saved.getFloat("demo", ABOVE_CM), ABOVE_MAX_CM);
    slowAboveCm = min(saved.getFloat("slow", aboveCm), ABOVE_MAX_CM);
    if (normalCm > 0) {
      waiting = false;
      holding = saved.getFloat("alarm", 0) > 0;  // an alarm stays on
      alarmSinceMs = millis();
    }
    Serial.printf("Restarted by itself, keeping normal %.1f cm\n", normalCm);
  }
  if (waiting) Serial.println("Waiting: press CALIBRATE on the website");

  WiFi.mode(WIFI_STA);  // ESP-NOW needs the Wi-Fi radio on
  if (esp_now_init() != ESP_OK) {
    Serial.println("ESP-NOW failed to start, restarting");
    delay(1000);
    ESP.restart();
  }
  for (int i = 0; i < RECEIVERS; i++) {
    esp_now_peer_info_t peer = {};
    memcpy(peer.peer_addr, RECEIVER_MAC[i], 6);
    peer.channel = 0;  // whatever channel we're on
    peer.encrypt = false;
    if (esp_now_add_peer(&peer) != ESP_OK) Serial.printf("Could not add receiver %d\n", i + 1);
  }
}

void loop() {
  checkCommands();
  float cm = readDistanceCm();

  if (!waiting && normalCm < 0) learnNormal(cm);

  // BIG JUMP: an inch higher on JUMP_READINGS readings in a row that agree
  // with each other goes off straight away. (Missing echoes don't count.)
  if (cm > 0) {
    if (!isRisen(cm)) risenInARow = 0;
    else if (risenInARow > 0 && fabsf(cm - lastRisenCm) > JUMP_AGREE_CM) risenInARow = 1;  // start again from this one
    else risenInARow++;
    if (risenInARow > 0) lastRisenCm = cm;
  }
  bool trigger = risenInARow >= JUMP_READINGS;

  // Water touching the sensor can make it read far away. A jump from very
  // close to far beyond normal isn't believable, so stay in alarm until we
  // see the normal level again.
  if (cm > 0) {
    if (holding && lastCm > 0 && lastCm < TOO_CLOSE_CM && cm > normalCm + FAR_JUMP_CM) underwater = true;
    if (underwater) {
      backToNormal = fabsf(cm - normalCm) < 10 ? backToNormal + 1 : 0;
      if (backToNormal >= 15) { underwater = false; backToNormal = 0; forgetRecent(); }
    }
    lastCm = cm;
  }

  if (normalCm > 0 && cm > 0) {
    history[historyCount % HISTORY] = cm;
    historyCount++;
    if (historyCount >= HISTORY * 1000) historyCount = HISTORY;
    // SMALL-RISE CHECK (see "HOW A SMALL RISE IS RECOGNISED" above).
    bool above = historyCount >= HISTORY && normalCm - recentLevel() >= aboveCm;
    aboveInARow = above ? aboveInARow + 1 : 0;
    if (aboveInARow >= ABOVE_READINGS) trigger = true;
    // QUICK RISE (see point 5 above).
    bool quick = historyCount >= HISTORY && normalCm - quickLevel() >= max(QUICK_CM, QUICK_TIMES * aboveCm);
    quickInARow = quick ? quickInARow + 1 : 0;
    if (quickInARow >= QUICK_READINGS) trigger = true;
    slowHistory[slowCount % SLOW_HISTORY] = cm;
    slowCount++;
    if (slowCount >= SLOW_HISTORY * 1000) slowCount = SLOW_HISTORY;
    float slow = slowCount >= SLOW_HISTORY ? slowLevel() : normalCm;
    bool slowAbove = slowCount >= SLOW_HISTORY && normalCm - slow >= slowAboveCm;
    // FOLLOW DOWN (see SETTLE_BELOW_CM). The new normal is the higher water of
    // the 8 s average and the last second, never below the water right now:
    // the 8 s average lags, and using it alone made the water look risen.
    float settled = historyCount >= HISTORY ? min(slow, recentLevel()) : normalCm;
    if (holding || underwater || slowCount < SLOW_HISTORY || settled - normalCm < SETTLE_BELOW_CM) {
      lowerSinceMs = 0;
    } else if (lowerSinceMs == 0) {
      lowerSinceMs = millis();
    } else if (millis() - lowerSinceMs >= SETTLE_AFTER_MS) {
      Serial.printf("Water settled lower: normal %.1f -> %.1f cm\n", normalCm, settled);
      normalCm = settled;
      saveNormal();
      lowerSinceMs = 0;
    }
    slowAboveInARow = slowAbove ? slowAboveInARow + 1 : 0;
    // (The slow check only starts an alarm: it remembers 8 s of water, so it
    // would keep the siren going for a while after the water is back down.)
    if (slowAboveInARow >= SLOW_ABOVE_READINGS && !holding) trigger = true;
    float middle = historyCount >= HISTORY ? recentLevel() : normalCm;
    float drop = middle - normalCm;
    bool calm = !holding && !underwater;
    bool lower = calm && drop > FOLLOW_DOWN_CM && drop < BIG_DROP_CM;
    lowerInARow = lower ? lowerInARow + 1 : 0;
    if (FOLLOW_WATER_DOWN && lowerInARow >= FOLLOW_DOWN_READINGS) following = true;
    if (!calm || drop <= 0 || drop >= BIG_DROP_CM) {
      if (following) saveNormal();
      following = false;
    }
    if (following) {
      // Once it's clearly lower, follow it all the way down to the water
      // (never past it), so a small rise afterwards is measured from the
      // real level.
      normalCm = min(normalCm + FOLLOW_STEP_CM, middle);
    }

    if (!FOLLOW_WATER_DOWN || !calm || drop < BIG_DROP_CM) {
      bigDropMs = 0;
    } else if (bigDropMs == 0) {
      bigDropMs = millis();
    } else if (millis() - bigDropMs >
               (millis() - learnedMs < SETTLE_MS ? RELEARN_EARLY_MS : RELEARN_LATE_MS)) {
      normalCm = -1;  // learn again
      learnCount = 0;
      bigDropMs = 0;
    }
  }

  missedInARow = cm > 0 ? 0 : missedInARow + 1;
  if (missedInARow > FAULT_READINGS) missedInARow = FAULT_READINGS;

  if (trigger) {
    if (!holding) {
      saveAlarm(true);
      alarmSinceMs = millis();
    }
    holding = true;
    nearSinceMs = 0;
  } else if (holding && !LATCH_ALARM) {
    // AUTO-RESET: only when we can see the water back near normal. Several
    // missing echoes in a row, or "underwater", keep the alarm on, because
    // the water may have reached the sensor. (One odd missing echo doesn't.)
    bool nearNormal = missedInARow < MISSED_HOLD && !underwater && normalCm > 0 && historyCount >= HISTORY &&
                      normalCm - recentLevel() < aboveCm / 2;
    if (!nearNormal) {
      nearSinceMs = 0;
    } else if (nearSinceMs == 0) {
      nearSinceMs = millis();
    } else if (millis() - nearSinceMs >= RESET_MS && millis() - alarmSinceMs >= MIN_ALARM_MS) {
      holding = false;
      nearSinceMs = 0;
      saveAlarm(false);
      slowCount = 0;  // the slow check forgets the high water it remembers
      slowAboveInARow = 0;
    }
  }

  msg.count++;
  msg.cm = cm;
  msg.alarm = holding;
  msg.fault = missedInARow >= FAULT_READINGS;
  msg.learning = !waiting && normalCm < 0;
  msg.waiting = waiting;
  msg.heartbeat = millis() - lastHeartbeatMs >= HEARTBEAT_MS;
  if (msg.heartbeat) lastHeartbeatMs = millis();

  // We send every reading, so a lost message gets fixed by the next one a
  // moment later. Every 2 s one of them is also marked as the heartbeat.
  // (A Squawky that's switched off just misses it; the other still gets it.)
  esp_err_t result = ESP_OK;
  for (int i = 0; i < RECEIVERS; i++) {
    if (esp_now_send(RECEIVER_MAC[i], (uint8_t *)&msg, sizeof(msg)) != ESP_OK) result = ESP_FAIL;
  }

  digitalWrite(LED_PIN, msg.alarm ? HIGH : LOW);
  Serial.printf("%.1f cm  normal %.1f  %s  %s\n", cm, normalCm,
                msg.alarm ? "ALARM" : msg.fault ? "SENSOR FAULT" : waiting ? "waiting" : normalCm < 0 ? "learning" : "ok",
                result == ESP_OK ? "" : "(send failed)");
  delay(READ_EVERY_MS);
}
