// Riverwatch detector (board 1).
// Learns the normal water level at switch-on, then tells the receiver
// (board 2) by radio when the water rises above it. Uses ESP-NOW: the ESP32's built-in Wi-Fi radio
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
// the water level, and the alarm goes off as soon as the water is ABOVE_CM
// higher than that, however slowly it got there. The sensor sees in steps
// of about 0.4 cm, so 0.3 means "one step higher" (a few millimetres).
// (Up to ABOVE_MAX_CM if the readings wobble when you calibrate.)
// The "rising fast" two-check rule is only in hardware/detector-river.
const float ABOVE_CM = 0.3;
const float ABOVE_MAX_CM = 0.8;          // if readings are a bit wobbly

// Once the alarm goes off it stays on until you press CALIBRATE again.
const bool LATCH_ALARM = true;
// The level never moves after calibrating: anything higher alarms.
const bool FOLLOW_WATER_DOWN = false;

// AUTO-RESET: the alarm clears once the water has been back near normal
// (less than half of ABOVE_CM higher) for this long.
const unsigned long RESET_MS = 3000;

// HEARTBEAT: an "I'm alive" message to the Squawky board this often.
const unsigned long HEARTBEAT_MS = 2000;

// Wait between readings. The HC-SR04 needs about 60 ms so that it doesn't
// hear the previous ping's echo.
const int READ_EVERY_MS = 60;

// LEARNING: at switch-on we take this many readings (about 3 s). If they
// are steady, their middle value becomes the normal level.
const int LEARN_READINGS = 45;
// The demo needs steady readings to notice a small rise. If they wobble more
// than this, it keeps learning (website: CALIBRATING, Squawky beeps after
// 20 s) instead of quietly needing a bigger rise.
const float LEARN_STEADY_CM = 1.2;

// AFTERWARDS: if the water stays lower than normal for a while, normal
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

// The sensor sometimes gives one bad number, so we ping again right away.
// Every check must also look risen, at about the same distance.
const int CHECK_PINGS = 2;
const int CHECK_GAP_MS = 25;
const float CHECK_AGREE_CM = 15.0;

// Closer than this the sensor can't be trusted: water may be touching it.
const float TOO_CLOSE_CM = 8.0;
const float FAR_JUMP_CM = 20.0;

// This many missing echoes in a row (about 2 s) means a sensor fault.
const int FAULT_READINGS = 20;
// A few missing echoes in a row (about 0.3 s) keep an alarm on: the water
// may be touching the sensor. A single one now and then is just the sensor.
const int MISSED_HOLD = 5;

const int HISTORY = 9;
// The small-rise check must pass this many readings in a row (about 0.5 s),
// so random sensor wobble or ripples can't set it off by chance.
const int ABOVE_READINGS = 8;

// Board 2's MAC address: messages go only to that board.
uint8_t RECEIVER_MAC[] = {0xD4, 0xE9, 0xF4, 0x04, 0x5C, 0xE8};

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
unsigned long lastHeartbeatMs = 0;
float normalCm = -1;  // learned distance to the normal water level
float learn[LEARN_READINGS];
int learnCount = 0;
int lowerInARow = 0;
bool following = false;  // normal is moving down to a lower water level
int learnTries = 0;
float riseCm = RISE_CM;        // these two grow if the water is choppy
float aboveCm = ABOVE_CM;
unsigned long learnedMs = 0;
unsigned long bigDropMs = 0;   // when a big drop started, 0 = none
float lastCm = -1;
bool underwater = false;
int backToNormal = 0;
int aboveInARow = 0;
Preferences saved;
float history[HISTORY];
int historyCount = 0;

void forgetRecent() {
  historyCount = 0;
  aboveInARow = 0;
}

void sortFloats(float *s, int n) {
  for (int i = 1; i < n; i++) {
    for (int j = i; j > 0 && s[j] < s[j - 1]; j--) {
      float x = s[j]; s[j] = s[j - 1]; s[j - 1] = x;
    }
  }
}

// The middle value of the recent readings. Unlike an average, one or two
// crazy numbers can't move it.
float recentMiddle() {
  float s[HISTORY];
  memcpy(s, history, sizeof(s));
  sortFloats(s, HISTORY);
  return s[HISTORY / 2];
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
}

void setNormal(float cm, float spread) {
  normalCm = cm;
  riseCm = max(RISE_CM, spread * 2.0f);
  aboveCm = min(max(ABOVE_CM, spread), ABOVE_MAX_CM);  // never more than ABOVE_MAX_CM
  learnedMs = millis();
  forgetRecent();
  lowerInARow = 0;
  following = false;
  bigDropMs = 0;
  saveNormal();
  Serial.printf("Normal level learned: %.1f cm (alarm at %.1f cm rise)\n", normalCm, aboveCm);
}

// Collect readings until we have a steady set, then set the normal level.
void learnNormal(float cm) {
  // Too close to measure a rise properly: keep learning (CALIBRATING).
  if (cm <= 0 || cm < TOO_CLOSE_CM) return;
  learn[learnCount++] = cm;
  if (learnCount < LEARN_READINGS) return;
  learnCount = 0;
  sortFloats(learn, LEARN_READINGS);
  // Ignore the lowest and highest few; the rest must agree.
  float spread = learn[LEARN_READINGS * 5 / 6] - learn[LEARN_READINGS / 6];
  learnTries++;
  if (spread > LEARN_STEADY_CM) {
    Serial.printf("Not steady (readings wobble %.1f cm), learning again\n", spread);
    return;
  }
  setNormal(learn[LEARN_READINGS / 2], spread);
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
  learnTries = 0;
  holding = false;
  nearSinceMs = 0;
  underwater = false;
  backToNormal = 0;
  following = false;
  lowerInARow = 0;
  bigDropMs = 0;
  forgetRecent();
  saveAlarm(false);
  Serial.println("Calibrating: keep clear for 3 seconds");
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

  // Switching on or pressing EN learns a new level. If the board crashed or
  // its battery dipped, carry on with the old one: learning now could
  // mistake flood water for normal.
  saved.begin("riverwatch");
  esp_reset_reason_t why = esp_reset_reason();
  if (why != ESP_RST_POWERON && why != ESP_RST_EXT) {
    normalCm = saved.getFloat("normal", -1);
    riseCm = saved.getFloat("rise", RISE_CM);
    aboveCm = min(saved.getFloat("demo", ABOVE_CM), ABOVE_MAX_CM);
    if (normalCm > 0) {
      waiting = false;
      holding = saved.getFloat("alarm", 0) > 0;  // an alarm stays on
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
  esp_now_peer_info_t peer = {};
  memcpy(peer.peer_addr, RECEIVER_MAC, 6);
  peer.channel = 0;  // whatever channel we're on
  peer.encrypt = false;
  if (esp_now_add_peer(&peer) != ESP_OK) Serial.println("Could not add receiver");
}

void loop() {
  checkCommands();
  float cm = readDistanceCm();

  if (!waiting && normalCm < 0) learnNormal(cm);

  // FAST CHECK: a big jump (1 inch) in one reading goes off straight away.
  bool trigger = isRisen(cm);
  if (trigger) {
    // Double-check, so one bad reading can't start the siren.
    for (int i = 0; i < CHECK_PINGS && trigger; i++) {
      delay(CHECK_GAP_MS);
      float check = readDistanceCm();
      trigger = isRisen(check) && fabsf(check - cm) <= CHECK_AGREE_CM;
    }
  }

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
    // SMALL-RISE CHECK: the middle of the last 9 readings, so a single
    // wobble doesn't count.
    bool above = historyCount >= HISTORY && normalCm - recentMiddle() >= aboveCm;
    aboveInARow = above ? aboveInARow + 1 : 0;
    if (aboveInARow >= ABOVE_READINGS) trigger = true;
    float middle = historyCount >= HISTORY ? recentMiddle() : normalCm;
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
      learnTries = 0;
      bigDropMs = 0;
    }
  }

  missedInARow = cm > 0 ? 0 : missedInARow + 1;
  if (missedInARow > FAULT_READINGS) missedInARow = FAULT_READINGS;

  if (trigger) {
    if (!holding) saveAlarm(true);
    holding = true;
    nearSinceMs = 0;
  } else if (holding && !LATCH_ALARM) {
    // AUTO-RESET: only when we can see the water back near normal. Several
    // missing echoes in a row, or "underwater", keep the alarm on, because
    // the water may have reached the sensor. (One odd missing echo doesn't.)
    bool nearNormal = missedInARow < MISSED_HOLD && !underwater && normalCm > 0 && historyCount >= HISTORY &&
                      normalCm - recentMiddle() < aboveCm / 2;
    if (!nearNormal) {
      nearSinceMs = 0;
    } else if (nearSinceMs == 0) {
      nearSinceMs = millis();
    } else if (millis() - nearSinceMs >= RESET_MS) {
      holding = false;
      nearSinceMs = 0;
      saveAlarm(false);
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
  esp_err_t result = esp_now_send(RECEIVER_MAC, (uint8_t *)&msg, sizeof(msg));

  digitalWrite(LED_PIN, msg.alarm ? HIGH : LOW);
  Serial.printf("%.1f cm  normal %.1f  %s  %s\n", cm, normalCm,
                msg.alarm ? "ALARM" : msg.fault ? "SENSOR FAULT" : waiting ? "waiting" : normalCm < 0 ? "learning" : "ok",
                result == ESP_OK ? "" : "(send failed)");
  delay(READ_EVERY_MS);
}
