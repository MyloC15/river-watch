// Riverwatch receiver (board 2).
// Listens for messages from the detector (board 1) over ESP-NOW and
// plays a siren on the passive buzzer while the detector says "alarm".
//
// Wiring (classic ESP32): buzzer + -> 100 ohm -> GPIO 25, buzzer - -> GPIO 26.
// Wiring (ESP32-C3):      buzzer + -> 100 ohm -> GPIO 4,  buzzer - -> GPIO 3.
// (Buzzer - on GND also works, just quieter.)

#include <WiFi.h>
#include <esp_now.h>
#include <Preferences.h>

const uint8_t MESSAGE_VERSION = 4;

// LOUDER TRICK: instead of wiring the buzzer between one pin and GND,
// we wire it between two pins and drive them in opposite directions.
// When pin A is high, pin B is low, and then they swap. The buzzer sees
// the voltage flip from +3.3V to -3.3V, twice the swing it got before,
// which makes it about 4x as powerful.
#if CONFIG_IDF_TARGET_ESP32C3
// The ESP32-C3 has no GPIO 25/26.
const int BUZZER_PIN_A = 4;
const int BUZZER_PIN_B = 3;
#else
const int BUZZER_PIN_A = 25;
const int BUZZER_PIN_B = 26;
#endif
const int BUZZER_CHANNEL = 0;  // both pins share one PWM channel

// Passive buzzers are loudest around 2-4 kHz (their "resonant" pitch).
const int SIREN_LOW_HZ = 2000;
const int SIREN_HIGH_HZ = 4000;

// If the detector goes silent in the middle of an alarm, keep the siren
// going this long, because a flood might have knocked it out.
const unsigned long LOST_ALARM_MS = 30000;

// Only listen to our own detector (board 1), not other teams' ESP32s.
const uint8_t DETECTOR_MAC[] = {0x38, 0x3E, 0x51, 0x47, 0x9E, 0x40};

// If nothing arrives for this long, print LINK LOST.
const unsigned long OFFLINE_AFTER_MS = 6000;

// RANGE TEST: press the BOOT button to switch it on or off. While it's on,
// Squawky gives a short beep every time a heartbeat arrives (every 2 s), so
// you can walk the boards apart: when the beeps stop, you're out of range.
#if CONFIG_IDF_TARGET_ESP32C3
const int BOOT_BUTTON_PIN = 9;  // the C3's BOOT button
#else
const int BOOT_BUTTON_PIN = 0;
#endif

// Must match the detector's Message exactly.
struct Message {
  uint32_t count;
  float cm;
  bool alarm;
  bool fault;
  uint8_t version;  // must be MESSAGE_VERSION, so mixed-up code is ignored
  bool learning;
  bool heartbeat;
  bool waiting;     // detector is waiting for CALIBRATE on the website
};

// These are changed by the radio code, which runs separately from loop(),
// so they're marked volatile.
volatile bool alarmOn = false;
volatile bool sensorFault = false;
volatile bool learning = true;
volatile bool waitingCal = false;
// QUIET AT PLUG-IN: the siren only sounds for an alarm that starts after
// Squawky has heard the sensor say "no alarm" at least once. An alarm that
// was already on when Squawky was plugged in (left over from an earlier
// test) stays quiet until that alarm ends (or you press CALIBRATE).
// (Not after a power dip or crash: see setup().)
volatile bool armed = false;
volatile float lastCm = -1;
volatile unsigned long lastHeardMs = 0;
volatile bool gotMessage = false;
volatile bool heartbeatWaiting = false;
volatile uint32_t lastCount = 0;
bool rangeTest = false;
bool buttonWasDown = false;

void onReceive(const esp_now_recv_info_t *info, const uint8_t *data, int len) {
  if (memcmp(info->src_addr, DETECTOR_MAC, 6) != 0) return;  // not ours
  if (len != sizeof(Message)) return;                       // wrong shape
  Message msg;
  memcpy(&msg, data, sizeof(msg));
  if (msg.version != MESSAGE_VERSION) return;               // old code
  alarmOn = msg.alarm;
  if (!msg.alarm) armed = true;
  sensorFault = msg.fault;
  lastCount = msg.count;
  if (msg.heartbeat) heartbeatWaiting = true;
  learning = msg.learning;
  waitingCal = msg.waiting;
  lastCm = msg.cm;
  lastHeardMs = millis();
  gotMessage = true;
}

void buzzerOn(int freq) {
  // Pin B is set to output the opposite of pin A, so both flip together.
  ledcOutputInvert(BUZZER_PIN_B, true);
  ledcWriteTone(BUZZER_PIN_A, freq);
}

void buzzerOff() {
  // Both pins low. (If we left pin B inverted it would sit HIGH and push
  // a steady current through the buzzer, which wastes power and heats it.)
  ledcWrite(BUZZER_PIN_A, 0);
  ledcOutputInvert(BUZZER_PIN_B, false);
}

// One siren sweep, up then down, about half a second. Stops straight away
// when the alarm is over.
void sirenOnce() {
  for (int freq = SIREN_LOW_HZ; freq <= SIREN_HIGH_HZ && alarmOn; freq += 40) { buzzerOn(freq); delay(5); }
  for (int freq = SIREN_HIGH_HZ; freq >= SIREN_LOW_HZ && alarmOn; freq -= 40) { buzzerOn(freq); delay(5); }
}

// A short beep every few seconds: "I can't tell you it's safe".
const unsigned long TROUBLE_BEEP_MS = 5000;
const unsigned long LEARNING_TOO_LONG_MS = 20000;
unsigned long lastBeepMs = 0;
unsigned long learningSinceMs = 0;

void troubleBeep() {
  if (millis() - lastBeepMs < TROUBLE_BEEP_MS) return;
  lastBeepMs = millis();
  buzzerOn(2500);
  delay(80);
  buzzerOff();
}

// Short beeps: two = range test on, one long = off.
void beep(int freq, int ms) {
  buzzerOn(freq);
  delay(ms);
  buzzerOff();
}

void checkButton() {
  bool down = digitalRead(BOOT_BUTTON_PIN) == LOW;
  if (down && !buttonWasDown) {
    rangeTest = !rangeTest;
    Serial.println(rangeTest ? "RANGE TEST ON" : "RANGE TEST OFF");
    if (rangeTest) { beep(3000, 60); delay(80); beep(3000, 60); } else { beep(2000, 300); }
    delay(50);  // ignore the button bouncing
  }
  buttonWasDown = down;
}

void handleHeartbeat() {
  if (!heartbeatWaiting) return;
  heartbeatWaiting = false;
  Serial.printf("HEARTBEAT %lu\n", (unsigned long)lastCount);
  if (rangeTest && !(alarmOn && armed)) beep(3000, 40);  // not over the siren
}

void setup() {
  Serial.begin(115200);
#if CONFIG_IDF_TARGET_ESP32C3 && ARDUINO_USB_CDC_ON_BOOT
  // Never wait for the computer to read our messages: if Squawky is plugged
  // into a computer that isn't listening, waiting would stall the siren.
  // (Unread messages are just dropped.)
  Serial.setTxTimeoutMs(0);
#endif
  delay(500);
  Serial.println();
  Serial.println("Riverwatch receiver starting");
  pinMode(BOOT_BUTTON_PIN, INPUT_PULLUP);

  if (!ledcAttachChannel(BUZZER_PIN_A, SIREN_LOW_HZ, 10, BUZZER_CHANNEL)) Serial.println("buzzer pin A failed");
  if (!ledcAttachChannel(BUZZER_PIN_B, SIREN_LOW_HZ, 10, BUZZER_CHANNEL)) Serial.println("buzzer pin B failed");
  buzzerOff();

  // POWER CHECK: if the power supply can't keep up, the board switches itself
  // off and on again ("brownout"). We count those, so the next time it's
  // plugged into the laptop the website log says if it happened.
  esp_reset_reason_t why = esp_reset_reason();
  Preferences saved;
  saved.begin("squawky");
  int brownouts = saved.getInt("brownouts", 0);
  if (why == ESP_RST_BROWNOUT) saved.putInt("brownouts", ++brownouts);
  saved.end();
  Serial.printf("Power check: %d brownout restarts so far (0 = power OK)\n", brownouts);

  // QUIET AT PLUG-IN is only for a real plug-in, the reset button or a new
  // upload. If Squawky restarted by itself (a power dip from the siren, or a
  // crash), an alarm that is on is a real one: sound it straight away.
  if (why != ESP_RST_POWERON && why != ESP_RST_EXT && why != ESP_RST_USB) {
    armed = true;
    Serial.println("Restarted by itself: any alarm will sound");
  }

  WiFi.mode(WIFI_STA);
  // Squawky only listens; it never needs a strong signal of its own. A lower
  // transmit power means smaller current spikes, which a weak power supply handles
  // better. (It also cures the C3 mini boards' weak-radio problem.)
  WiFi.setTxPower(WIFI_POWER_8_5dBm);
  if (esp_now_init() != ESP_OK) {
    Serial.println("ESP-NOW failed to start, restarting");
    delay(1000);
    ESP.restart();
  }
  esp_now_register_recv_cb(onReceive);
}

unsigned long lastPrintMs = 0;
bool wasOffline = false;

void loop() {
  checkButton();
  handleHeartbeat();

  // Copy this first: if a message landed between the two halves of the sum,
  // the answer could wrap round to a huge number and look "offline".
  unsigned long heardMs = lastHeardMs;
  // Just after switch-on, give the sensor the same 6 s before saying LINK LOST.
  bool offline = gotMessage ? millis() - heardMs > OFFLINE_AFTER_MS : millis() > OFFLINE_AFTER_MS;
  if (!gotMessage && !offline) { delay(20); return; }

  if (offline) {
    // No news from the detector: the website shows LINK LOST (TRD test 4).
    if (!wasOffline) Serial.println("LINK LOST");
    wasOffline = true;
    if (gotMessage && alarmOn && armed && millis() - heardMs < LOST_ALARM_MS) {
      sirenOnce();  // it was alarming when we lost it
    } else {
      buzzerOff();
      troubleBeep();
      delay(50);
    }
    return;
  }
  if (wasOffline) {
    Serial.println("LINK OK");
    learningSinceMs = millis();
  }
  wasOffline = false;

  if (alarmOn && armed) {
    sirenOnce();
  } else if (alarmOn) {
    buzzerOff();  // old alarm from before plug-in: stay quiet
    delay(20);
  } else {
    buzzerOff();
    if (!learning) learningSinceMs = millis();
    // Waiting for CALIBRATE is normal: stay quiet.
    if (!waitingCal && (sensorFault || millis() - learningSinceMs > LEARNING_TOO_LONG_MS)) troubleBeep();
    delay(20);
  }

  if (millis() - lastPrintMs > 500) {
    lastPrintMs = millis();
    Serial.printf("%.1f cm  %s\n", lastCm, alarmOn ? (armed ? "ALARM" : "ALARM  (quiet: it was already on when Squawky started)") : sensorFault ? "SENSOR FAULT" : waitingCal ? "waiting" : learning ? "learning" : "ok");
  }
}
