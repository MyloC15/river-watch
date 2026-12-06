// Passive buzzer test for Riverwatch (board 2).
// A passive buzzer has no sound of its own: we have to wiggle the pin
// on and off at the pitch we want. tone() does that for us.
//
// Wiring (see hardware/buzzer-test/README.md):
//   buzzer +  -> 100 ohm resistor -> ESP32 GPIO 25
//   buzzer -  -> ESP32 GND

const int BUZZER_PIN = 25;

void setup() {
  Serial.begin(115200);
  delay(500);
  Serial.println();
  Serial.println("Riverwatch buzzer test starting");
}

// Sweep the pitch up and back down, like a siren.
void sirenOnce() {
  for (int freq = 600; freq <= 1800; freq += 20) {
    tone(BUZZER_PIN, freq);
    delay(8);
  }
  for (int freq = 1800; freq >= 600; freq -= 20) {
    tone(BUZZER_PIN, freq);
    delay(8);
  }
}

void loop() {
  Serial.println("beep beep");
  for (int i = 0; i < 2; i++) {
    tone(BUZZER_PIN, 2000);
    delay(150);
    noTone(BUZZER_PIN);
    delay(150);
  }
  delay(700);

  Serial.println("siren");
  for (int i = 0; i < 3; i++) sirenOnce();
  noTone(BUZZER_PIN);

  // Quiet gap so the test isn't too annoying.
  delay(3000);
}
