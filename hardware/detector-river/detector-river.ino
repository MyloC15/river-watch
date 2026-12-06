// Riverwatch detector, RIVER VERSION (saved for later, not for the demo).
// Two HC-SR04 sensors on one board. The alarm needs an obvious rise that
// BOTH sensors see, so driftwood or a rock under one can't set it off.
//
// Sensor 1: TRIG GPIO 5,  ECHO -> 1k -> GPIO 18 (2k from GPIO 18 to GND)
// Sensor 2: TRIG GPIO 22, ECHO -> 1k -> GPIO 23 (2k from GPIO 23 to GND)
// Both: VCC -> VIN, GND -> GND. Mount them well apart.

#include <WiFi.h>
#include <esp_now.h>
#include <Preferences.h>

const uint8_t MESSAGE_VERSION = 4;

const int TRIG_PINS[2] = {5, 22};
const int ECHO_PINS[2] = {18, 23};
const int LED_PIN = 2;

// TWO-CHECK ALARM (river only). Each sensor must see BOTH:
//   1. the water at least RISE_CM above its normal level, AND
//   2. rising at least RISE_RATE_CM_PER_MIN, measured over RATE_WINDOW_MS.
// A big enough rise (BACKUP_TIMES x RISE_CM) alarms even if it was slow.
// These are first guesses: test them at the river.
const float RISE_CM = 5.0;
const float RISE_RATE_CM_PER_MIN = 2.0;
const unsigned long RATE_WINDOW_MS = 60000;
const float BACKUP_TIMES = 3.0;
const int RISE_ROUNDS = 10;            // both must agree this long (~1.5 s)
// If one sensor is broken, the other may raise the alarm by itself, but
// only after a much longer rise (~10 s).
const int ONE_SENSOR_ROUNDS = 70;
const unsigned long HOLD_MS = 30000;   // keep warning this long
const int HISTORY = 9;
const int LEARN_READINGS = 25;
const float LEARN_STEADY_CM = 4.0;     // rivers are choppy
const int FAULT_READINGS = 20;
const int LEARN_TRIES = 3;             // then accept choppy water
const float LEARN_MAX_CM = 15.0;
const float BIG_DROP_CM = 10.0;        // steady this much lower: learn again
const int RELEARN_READINGS = 450;      // ~60 s
const float TOO_CLOSE_CM = 8.0;        // water may be touching the sensor
const float FAR_JUMP_CM = 20.0;

uint8_t RECEIVER_MAC[] = {0x44, 0x7B, 0x30, 0x88, 0x20, 0x98};  // ESP32-C3 board 2
const float CM_PER_US = 0.0343 / 2.0;
const unsigned long ECHO_TIMEOUT_US = 30000;  // about 5 m

// Must match the receiver's Message exactly.
struct Message {
  uint32_t count;
  float cm;
  bool alarm;
  bool fault;
  uint8_t version;  // must be MESSAGE_VERSION, so mixed-up code is ignored
  bool learning;
  bool heartbeat;
  bool waiting;     // always false here: this version learns at switch-on
};
Message msg = {0, -1, false, false, MESSAGE_VERSION, true, false, false};

struct Sensor {
  float normal = -1;
  float learn[LEARN_READINGS];
  int learnCount = 0;
  float history[HISTORY];
  int count = 0;
  int missed = 0;
  int tries = 0;
  int lower = 0;
  float lastCm = -1;
  bool underwater = false;
  int back = 0;
  float rise = RISE_CM;
  float level = -1;  // middle of the recent readings
  float oldLevel = -1;            // level about RATE_WINDOW_MS ago
  float levels[16];               // a level every few seconds, for the rate
  unsigned long levelMs[16];
  int levelCount = 0;
};
Sensor sensors[2];
Preferences saved;
int risenRounds = 0;
bool holding = false;
unsigned long lastHeartbeatMs = 0;
unsigned long lastTriggerMs = 0;

float readDistanceCm(int i) {
  digitalWrite(TRIG_PINS[i], LOW);
  delayMicroseconds(2);
  digitalWrite(TRIG_PINS[i], HIGH);
  delayMicroseconds(10);
  digitalWrite(TRIG_PINS[i], LOW);
  unsigned long duration = pulseIn(ECHO_PINS[i], HIGH, ECHO_TIMEOUT_US);
  return duration == 0 ? -1 : duration * CM_PER_US;
}

void sortFloats(float *s, int n) {
  for (int i = 1; i < n; i++)
    for (int j = i; j > 0 && s[j] < s[j - 1]; j--) {
      float x = s[j]; s[j] = s[j - 1]; s[j - 1] = x;
    }
}

void saveNormals() {
  saved.putFloat("n0", sensors[0].normal);
  saved.putFloat("n1", sensors[1].normal);
  saved.putFloat("r0", sensors[0].rise);
  saved.putFloat("r1", sensors[1].rise);
}

void update(Sensor &s, float cm) {
  if (cm <= 0) {
    if (s.missed < FAULT_READINGS) s.missed++;
    return;
  }
  s.missed = 0;
  if (s.normal < 0) {
    s.learn[s.learnCount++] = cm;
    if (s.learnCount < LEARN_READINGS) return;
    s.learnCount = 0;
    sortFloats(s.learn, LEARN_READINGS);
    float spread = s.learn[LEARN_READINGS - 5] - s.learn[4];
    s.tries++;
    if (spread <= LEARN_STEADY_CM || (s.tries >= LEARN_TRIES && spread <= LEARN_MAX_CM)) {
      s.normal = s.learn[LEARN_READINGS / 2];
      s.rise = max(RISE_CM, spread);
      s.count = 0;
      s.level = -1; s.levelCount = 0;
      saveNormals();
    }
    return;
  }
  // From very close to far beyond normal isn't believable: it's underwater.
  if (s.lastCm > 0 && s.lastCm < TOO_CLOSE_CM && cm > s.normal + FAR_JUMP_CM) s.underwater = true;
  s.lastCm = cm;
  if (s.underwater) {
    s.back = fabsf(cm - s.normal) < 10 ? s.back + 1 : 0;
    if (s.back >= 15) { s.underwater = false; s.back = 0; s.count = 0; s.level = -1; s.levelCount = 0; }
    return;
  }
  s.history[s.count % HISTORY] = cm;
  s.count++;
  if (s.count >= HISTORY * 1000) s.count = HISTORY;
  if (s.count < HISTORY) return;
  float sorted[HISTORY];
  memcpy(sorted, s.history, sizeof(sorted));
  sortFloats(sorted, HISTORY);
  s.level = sorted[HISTORY / 2];
  // Keep a level every 4 s, and find the one from about a minute ago.
  unsigned long now = millis();
  int last = (s.levelCount + 15) % 16;
  if (s.levelCount == 0 || now - s.levelMs[last] >= 4000) {
    s.levels[s.levelCount % 16] = s.level;
    s.levelMs[s.levelCount % 16] = now;
    s.levelCount++;
    if (s.levelCount >= 16000) s.levelCount = 16;
  }
  s.oldLevel = -1;
  int n = s.levelCount < 16 ? s.levelCount : 16;
  for (int k = 1; k <= n; k++) {
    int i = (s.levelCount - k) % 16;
    if (now - s.levelMs[i] >= RATE_WINDOW_MS) { s.oldLevel = s.levels[i]; break; }
  }
  s.lower = s.level - s.normal > BIG_DROP_CM ? s.lower + 1 : 0;
  if (s.lower >= RELEARN_READINGS) {
    s.normal = -1;
    s.learnCount = 0;
    s.tries = 0;
    s.lower = 0;
  }
}

bool hasRisen(const Sensor &s) {
  if (s.underwater) return true;
  if (s.normal <= 0 || s.level <= 0 || s.missed != 0) return false;
  float above = s.normal - s.level;
  if (above >= s.rise * BACKUP_TIMES) return true;  // slow flood backup
  float perMin = s.oldLevel > 0 ? (s.oldLevel - s.level) * 60000.0f / RATE_WINDOW_MS : 0;
  return above >= s.rise && perMin >= RISE_RATE_CM_PER_MIN;
}

void setup() {
  Serial.begin(115200);
  pinMode(LED_PIN, OUTPUT);
  for (int i = 0; i < 2; i++) {
    pinMode(TRIG_PINS[i], OUTPUT);
    pinMode(ECHO_PINS[i], INPUT);
    digitalWrite(TRIG_PINS[i], LOW);
  }
  delay(500);
  Serial.println("Riverwatch river detector starting");
  // After a crash or battery dip keep the old level (see detector.ino).
  saved.begin("rwriver");
  esp_reset_reason_t why = esp_reset_reason();
  if (why != ESP_RST_POWERON && why != ESP_RST_EXT) {
    sensors[0].normal = saved.getFloat("n0", -1);
    sensors[1].normal = saved.getFloat("n1", -1);
    sensors[0].rise = saved.getFloat("r0", RISE_CM);
    sensors[1].rise = saved.getFloat("r1", RISE_CM);
  }
  WiFi.mode(WIFI_STA);
  if (esp_now_init() != ESP_OK) {
    Serial.println("ESP-NOW failed to start, restarting");
    delay(1000);
    ESP.restart();
  }
  esp_now_peer_info_t peer = {};
  memcpy(peer.peer_addr, RECEIVER_MAC, 6);
  if (esp_now_add_peer(&peer) != ESP_OK) Serial.println("Could not add receiver");
}

void loop() {
  // One at a time, with a gap, so a sensor can't hear the other's ping.
  float cm[2];
  for (int i = 0; i < 2; i++) {
    cm[i] = readDistanceCm(i);
    update(sensors[i], cm[i]);
    delay(60);
  }

  bool broken0 = sensors[0].missed >= FAULT_READINGS;
  bool broken1 = sensors[1].missed >= FAULT_READINGS;
  bool risen;
  int needed = RISE_ROUNDS;
  if (broken0 != broken1) {
    risen = hasRisen(sensors[broken0 ? 1 : 0]);
    needed = ONE_SENSOR_ROUNDS;
  } else {
    risen = hasRisen(sensors[0]) && hasRisen(sensors[1]);
  }
  risenRounds = risen ? min(risenRounds + 1, ONE_SENSOR_ROUNDS) : 0;
  bool lost = cm[0] <= 0 && cm[1] <= 0;  // can't see anything at all
  if (risenRounds >= needed || (holding && lost)) {
    holding = true;
    lastTriggerMs = millis();
  } else if (millis() - lastTriggerMs > HOLD_MS) {
    holding = false;
  }

  msg.count++;
  msg.cm = cm[0];
  msg.alarm = holding;
  msg.fault = sensors[0].missed >= FAULT_READINGS || sensors[1].missed >= FAULT_READINGS;
  msg.learning = sensors[0].normal < 0 || sensors[1].normal < 0;
  msg.heartbeat = millis() - lastHeartbeatMs >= 2000;  // "I'm alive" every 2 s
  if (msg.heartbeat) lastHeartbeatMs = millis();
  esp_now_send(RECEIVER_MAC, (uint8_t *)&msg, sizeof(msg));

  digitalWrite(LED_PIN, msg.alarm ? HIGH : LOW);
  Serial.printf("1: %.1f (normal %.1f)  2: %.1f (normal %.1f)  %s\n",
                cm[0], sensors[0].normal, cm[1], sensors[1].normal,
                msg.alarm ? "ALARM" : msg.fault ? "SENSOR FAULT" : msg.learning ? "learning" : "ok");
}
