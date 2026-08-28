#include <Arduino.h>
#include <WiFi.h>
#include <esp_now.h>

#define RESET_BTN_PIN 15   // External reset button: wire between GPIO 15 and GND
#define SOUND_BUTTON_COUNT 4
const uint8_t SOUND_BUTTON_PINS[SOUND_BUTTON_COUNT] = {25, 26, 27, 33};
const uint8_t SOUND_LED_PINS[SOUND_BUTTON_COUNT] = {21, 22, 23, 32};
const unsigned long BUTTON_DEBOUNCE_MS = 40UL;
const unsigned long SOUND_LED_FAILSAFE_MS = 15000UL;

// ── Battery / power config ────────────────────────────────────
// The HUB is normally USB-powered (needed for serial).
// If it also has a LiPo, wire battery+ → 100kΩ → ADC → 100kΩ → GND.
// Set BATTERY_ADC_PIN to -1 if no battery (USB-only HUB).
#define BATTERY_ADC_PIN  -1   // change to e.g. 35 if HUB has a LiPo
#define USB_DETECT_PIN   -1   // change to GPIO if you have USB detect hardware

// Report HUB power every 30 seconds
#define BATTERY_REPORT_MS  30000UL
// ─────────────────────────────────────────────────────────────

uint8_t broadcastMAC[] = {0xFF, 0xFF, 0xFF, 0xFF, 0xFF, 0xFF};
esp_now_peer_info_t broadcastPeer;

// buzzPrinted: set true after first print, cleared on RESET.
volatile bool buzzPrinted   = false;
volatile bool buzzReceived  = false;
char buzzPayload[128] = "";
char winnerMac[18] = "";
char hubMac[18] = "";

// Heartbeat queue — holds up to 8 simultaneous heartbeats from different pods
#define HB_QUEUE_SIZE 8
struct HbEntry { char payload[128]; };
static HbEntry   hbQueue[HB_QUEUE_SIZE];
static volatile uint8_t hbHead = 0;  // next slot to write
static volatile uint8_t hbTail = 0;  // next slot to read
inline bool hbFull()  { return ((hbHead + 1) % HB_QUEUE_SIZE) == hbTail; }
inline bool hbEmpty() { return hbHead == hbTail; }

unsigned long lastBatteryReport = 0;
bool soundButtonReadings[SOUND_BUTTON_COUNT] = {HIGH, HIGH, HIGH, HIGH};
bool soundButtonStates[SOUND_BUTTON_COUNT] = {HIGH, HIGH, HIGH, HIGH};
unsigned long soundButtonChangedAt[SOUND_BUTTON_COUNT] = {0, 0, 0, 0};
unsigned long soundLedTurnedOnAt[SOUND_BUTTON_COUNT] = {0, 0, 0, 0};
bool soundLedStates[SOUND_BUTTON_COUNT] = {false, false, false, false};

void setSoundLed(uint8_t index, bool on, unsigned long now) {
  if (index >= SOUND_BUTTON_COUNT) return;
  soundLedStates[index] = on;
  soundLedTurnedOnAt[index] = on ? now : 0;
  digitalWrite(SOUND_LED_PINS[index], on ? HIGH : LOW);
}

// ── Battery helpers ───────────────────────────────────────────
int getHubBatteryPct() {
  if (BATTERY_ADC_PIN < 0) return -1;
  long sum = 0;
  for (int i = 0; i < 16; i++) sum += analogRead(BATTERY_ADC_PIN);
  float raw = sum / 16.0f;
  float battery_v = (raw / 4095.0f) * 3.3f * 2.0f;
  if (battery_v >= 4.2f) return 100;
  if (battery_v <= 3.0f) return 0;
  return (int)((battery_v - 3.0f) / 1.2f * 100.0f);
}

bool isHubCharging() {
  // If USB_DETECT_PIN configured, use it; otherwise assume USB-powered (HUB
  // must be connected via serial, so it's always plugged in).
  if (USB_DETECT_PIN >= 0) return digitalRead(USB_DETECT_PIN) == HIGH;
  return true;  // HUB is USB-powered by default
}

void onDataReceived(const uint8_t *mac, const uint8_t *data, int len) {
  // Heartbeat / telemetry events — forward unconditionally (not buzz events)
  if (strstr((const char *)data, "\"event\":\"heartbeat\"")) {
    if (!hbFull()) {
      strncpy(hbQueue[hbHead].payload, (const char *)data, sizeof(hbQueue[hbHead].payload) - 1);
      hbQueue[hbHead].payload[sizeof(hbQueue[hbHead].payload) - 1] = '\0';
      hbHead = (hbHead + 1) % HB_QUEUE_SIZE;
    }
    return;
  }
  // Buzz event — only keep the first one (lock mechanism)
  if (!buzzPrinted) {
    // Lock immediately in the receive callback so a near-simultaneous second
    // packet cannot overwrite the first winner before loop() processes it.
    buzzPrinted = true;
    strncpy(buzzPayload, (const char *)data, sizeof(buzzPayload) - 1);
    buzzPayload[sizeof(buzzPayload) - 1] = '\0';
    snprintf(winnerMac, sizeof(winnerMac), "%02X:%02X:%02X:%02X:%02X:%02X",
      mac[0], mac[1], mac[2], mac[3], mac[4], mac[5]);
    buzzReceived = true;
  }
}

void sendReset() {
  buzzPrinted = false;
  buzzReceived = false;
  winnerMac[0] = '\0';
  const char *msg = "RESET";
  esp_now_send(broadcastMAC, (uint8_t *)msg, strlen(msg) + 1);
  Serial.println("{\"event\":\"reset\"}");
}

void setup() {
  Serial.begin(115200);
  uint8_t mac[6];
  esp_read_mac(mac, ESP_MAC_WIFI_STA);
  snprintf(hubMac, sizeof(hubMac), "%02X:%02X:%02X:%02X:%02X:%02X",
    mac[0], mac[1], mac[2], mac[3], mac[4], mac[5]);
  pinMode(RESET_BTN_PIN, INPUT_PULLUP);
  for (uint8_t i = 0; i < SOUND_BUTTON_COUNT; i++) {
    pinMode(SOUND_BUTTON_PINS[i], INPUT_PULLUP);
    pinMode(SOUND_LED_PINS[i], OUTPUT);
    digitalWrite(SOUND_LED_PINS[i], LOW);
  }

  WiFi.mode(WIFI_STA);
  esp_now_init();
  esp_now_register_recv_cb(onDataReceived);
  memcpy(broadcastPeer.peer_addr, broadcastMAC, 6);
  broadcastPeer.channel = 0;
  broadcastPeer.encrypt = false;
  esp_now_add_peer(&broadcastPeer);

  if (USB_DETECT_PIN >= 0) pinMode(USB_DETECT_PIN, INPUT);
  if (BATTERY_ADC_PIN >= 0) {
    analogSetAttenuation(ADC_11db);
    analogRead(BATTERY_ADC_PIN);
  }

  Serial.println("{\"event\":\"ready\"}");
  Serial.printf("{\"event\":\"device_info\",\"role\":\"hub\",\"mac\":\"%s\"}\n", hubMac);
}

void loop() {
  unsigned long now = millis();

  // ── Forward queued heartbeats to server ─────────────────────
  while (!hbEmpty()) {
    Serial.println(hbQueue[hbTail].payload);
    hbTail = (hbTail + 1) % HB_QUEUE_SIZE;
  }

  // ── Buzz event ─────────────────────────────────────────────
  if (buzzReceived) {
    buzzReceived = false;
    Serial.println(buzzPayload);

    // Tell every pod which MAC won. All pods lock; only the matching pod
    // turns on its LED.
    char acceptedMsg[32];
    snprintf(acceptedMsg, sizeof(acceptedMsg), "ACCEPTED:%s", winnerMac);
    esp_now_send(broadcastMAC, (uint8_t *)acceptedMsg, strlen(acceptedMsg) + 1);
  }

  // ── HUB battery / power report ────────────────────────────
  if (now - lastBatteryReport >= BATTERY_REPORT_MS) {
    lastBatteryReport = now;
    int batt      = getHubBatteryPct();
    bool charging = isHubCharging();
    char msg[128];
    snprintf(msg, sizeof(msg),
      "{\"event\":\"battery\",\"id\":\"hub\",\"battery\":%d,\"charging\":%s}",
      batt, charging ? "true" : "false");
    Serial.println(msg);
  }

  // ── Serial commands from server ────────────────────────────
  if (Serial.available()) {
    String cmd = Serial.readStringUntil('\n');
    cmd.trim();
    if (cmd == "RESET") {
      sendReset();
    } else if (cmd == "INFO") {
      Serial.printf("{\"event\":\"device_info\",\"role\":\"hub\",\"mac\":\"%s\"}\n", hubMac);
    } else if (cmd == "SCAN") {
      // Broadcast REPORT to all pods — they respond with a heartbeat immediately
      const char *scanMsg = "REPORT";
      esp_now_send(broadcastMAC, (uint8_t *)scanMsg, strlen(scanMsg) + 1);
    } else if (cmd.startsWith("SOUND_LED:")) {
      int firstSeparator = cmd.indexOf(':');
      int secondSeparator = cmd.indexOf(':', firstSeparator + 1);
      if (secondSeparator > firstSeparator) {
        int button = cmd.substring(firstSeparator + 1, secondSeparator).toInt();
        String state = cmd.substring(secondSeparator + 1);
        if (button >= 1 && button <= SOUND_BUTTON_COUNT &&
            (state == "ON" || state == "OFF")) {
          setSoundLed(button - 1, state == "ON", now);
        }
      }
    } else if (cmd.startsWith("NAME:")) {
      char msg[80];
      cmd.toCharArray(msg, sizeof(msg));
      esp_now_send(broadcastMAC, (uint8_t *)msg, strlen(msg) + 1);
    }
  }

  // ── Physical reset button (GPIO 15) ───────────────────────
  if (digitalRead(RESET_BTN_PIN) == LOW) {
    delay(50);
    if (digitalRead(RESET_BTN_PIN) == LOW) {
      sendReset();
      delay(500);
    }
  }

  // Each sound switch connects its GPIO to the shared ground terminal. Emit
  // once on the debounced press edge; holding a button does not repeat it.
  for (uint8_t i = 0; i < SOUND_BUTTON_COUNT; i++) {
    bool reading = digitalRead(SOUND_BUTTON_PINS[i]);
    if (reading != soundButtonReadings[i]) {
      soundButtonReadings[i] = reading;
      soundButtonChangedAt[i] = now;
    }
    if (now - soundButtonChangedAt[i] >= BUTTON_DEBOUNCE_MS &&
        reading != soundButtonStates[i]) {
      soundButtonStates[i] = reading;
      if (reading == LOW) {
        Serial.printf("{\"event\":\"sound_button\",\"button\":%u}\n", i + 1);
      }
    }

    // Never leave an LED stuck on if the dashboard or serial link disconnects.
    if (soundLedStates[i] &&
        now - soundLedTurnedOnAt[i] >= SOUND_LED_FAILSAFE_MS) {
      setSoundLed(i, false, now);
    }
  }

  delay(10);
}
