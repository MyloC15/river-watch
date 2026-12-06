// HC-SR04 test for Riverwatch.
// Prints the distance from the sensor to whatever is in front of it,
// a few times a second, on the serial monitor (115200 baud).
//
// Wiring (see hardware/sensor-test/README.md):
//   HC-SR04 VCC  -> ESP32 VIN (5V from USB)
//   HC-SR04 GND  -> ESP32 GND
//   HC-SR04 TRIG -> ESP32 GPIO 5
//   HC-SR04 ECHO -> 1k resistor -> ESP32 GPIO 18, with 2k from GPIO 18 to GND
//                   (ECHO puts out 5V; the ESP32 pins only take 3.3V)

const int TRIG_PIN = 5;
const int ECHO_PIN = 18;
const int LED_PIN = 2;  // blue LED on most ESP32 dev boards

// Sound travels about 0.0343 cm per microsecond. The echo time covers
// the trip there and back, so we halve it.
const float CM_PER_US = 0.0343 / 2.0;

// If no echo comes back within 30 ms, nothing is in range (~5 m).
const unsigned long ECHO_TIMEOUT_US = 30000;

void setup() {
  Serial.begin(115200);
  pinMode(TRIG_PIN, OUTPUT);
  pinMode(ECHO_PIN, INPUT);
  pinMode(LED_PIN, OUTPUT);
  digitalWrite(TRIG_PIN, LOW);
  delay(500);
  Serial.println();
  Serial.println("Riverwatch HC-SR04 test starting");
}

// Returns distance in cm, or -1 if nothing came back.
float readDistanceCm() {
  // A 10 microsecond pulse on TRIG tells the sensor to send a ping.
  digitalWrite(TRIG_PIN, LOW);
  delayMicroseconds(2);
  digitalWrite(TRIG_PIN, HIGH);
  delayMicroseconds(10);
  digitalWrite(TRIG_PIN, LOW);

  // ECHO stays HIGH for as long as the sound took to come back.
  unsigned long duration = pulseIn(ECHO_PIN, HIGH, ECHO_TIMEOUT_US);
  if (duration == 0) return -1;
  return duration * CM_PER_US;
}

void loop() {
  float cm = readDistanceCm();
  if (cm < 0) {
    Serial.println("no echo (nothing in range, or check wiring)");
    digitalWrite(LED_PIN, LOW);
  } else {
    Serial.print("distance: ");
    Serial.print(cm, 1);
    Serial.println(" cm");
    // Light the LED when something is closer than 20 cm, so you can
    // test it without looking at the computer.
    digitalWrite(LED_PIN, cm < 20 ? HIGH : LOW);
  }
  delay(250);
}
