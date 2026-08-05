#include <Arduino.h>
#include <WiFi.h>
#include <esp_now.h>
#include <Wire.h>
#include <Adafruit_GFX.h>
#include <Adafruit_SSD1306.h>

#define RESET_BTN_PIN 15   // External reset button: wire between GPIO 15 and GND

#define SCREEN_WIDTH  128
#define SCREEN_HEIGHT 64
#define OLED_RESET    -1

// ── Battery / power config ────────────────────────────────────
// The master is normally USB-powered (needed for serial).
// If it also has a LiPo, wire battery+ → 100kΩ → ADC → 100kΩ → GND.
// Set BATTERY_ADC_PIN to -1 if no battery (USB-only master).
#define BATTERY_ADC_PIN  -1   // change to e.g. 35 if master has a LiPo
#define USB_DETECT_PIN   -1   // change to GPIO if you have USB detect hardware

// Report master power every 30 seconds
#define BATTERY_REPORT_MS  30000UL
// ─────────────────────────────────────────────────────────────

Adafruit_SSD1306 display(SCREEN_WIDTH, SCREEN_HEIGHT, &Wire, OLED_RESET);

uint8_t broadcastMAC[] = {0xFF, 0xFF, 0xFF, 0xFF, 0xFF, 0xFF};
esp_now_peer_info_t broadcastPeer;

// buzzPrinted: set true after first print, cleared on RESET.
volatile bool buzzPrinted   = false;
volatile bool buzzReceived  = false;
char buzzPayload[128] = "";

// Heartbeat queue — holds up to 8 simultaneous heartbeats from different pods
#define HB_QUEUE_SIZE 8
struct HbEntry { char payload[128]; };
static HbEntry   hbQueue[HB_QUEUE_SIZE];
static volatile uint8_t hbHead = 0;  // next slot to write
static volatile uint8_t hbTail = 0;  // next slot to read
inline bool hbFull()  { return ((hbHead + 1) % HB_QUEUE_SIZE) == hbTail; }
inline bool hbEmpty() { return hbHead == hbTail; }

unsigned long lastBatteryReport = 0;

// ── Battery helpers ───────────────────────────────────────────
int getMasterBatteryPct() {
  if (BATTERY_ADC_PIN < 0) return -1;
  long sum = 0;
  for (int i = 0; i < 16; i++) sum += analogRead(BATTERY_ADC_PIN);
  float raw = sum / 16.0f;
  float battery_v = (raw / 4095.0f) * 3.3f * 2.0f;
  if (battery_v >= 4.2f) return 100;
  if (battery_v <= 3.0f) return 0;
  return (int)((battery_v - 3.0f) / 1.2f * 100.0f);
}

bool isMasterCharging() {
  // If USB_DETECT_PIN configured, use it; otherwise assume USB-powered (master
  // must be connected via serial, so it's always plugged in).
  if (USB_DETECT_PIN >= 0) return digitalRead(USB_DETECT_PIN) == HIGH;
  return true;  // master is USB-powered by default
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
    strncpy(buzzPayload, (const char *)data, sizeof(buzzPayload) - 1);
    buzzPayload[sizeof(buzzPayload) - 1] = '\0';
    buzzReceived = true;
  }
}

void oledReady() {
  display.clearDisplay();
  display.setTextSize(1);
  display.setTextColor(SSD1306_WHITE);
  display.setCursor(20, 28);
  display.println("Waiting for buzz...");
  display.display();
}

void oledWinner(const char *name) {
  display.clearDisplay();
  display.setTextSize(1);
  display.setTextColor(SSD1306_WHITE);
  display.setCursor(30, 4);
  display.println("BUZZED IN!");
  display.drawFastHLine(0, 16, 128, SSD1306_WHITE);
  display.setTextSize(2);
  // Center the name
  int16_t x, y; uint16_t w, h;
  display.getTextBounds(name, 0, 0, &x, &y, &w, &h);
  display.setCursor((128 - w) / 2, 30);
  display.println(name);
  display.display();
}

void sendReset() {
  buzzPrinted = false;
  const char *msg = "RESET";
  esp_now_send(broadcastMAC, (uint8_t *)msg, strlen(msg) + 1);
  Serial.println("{\"event\":\"reset\"}");
  oledReady();
}

void setup() {
  Serial.begin(115200);
  pinMode(RESET_BTN_PIN, INPUT_PULLUP);

  if (display.begin(SSD1306_SWITCHCAPVCC, 0x3C)) {
    oledReady();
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
}

void loop() {
  unsigned long now = millis();

  // ── Forward queued heartbeats to server ─────────────────────
  while (!hbEmpty()) {
    Serial.println(hbQueue[hbTail].payload);
    hbTail = (hbTail + 1) % HB_QUEUE_SIZE;
  }

  // ── Buzz event ─────────────────────────────────────────────
  if (buzzReceived && !buzzPrinted) {
    buzzPrinted = true;
    buzzReceived = false;
    Serial.println(buzzPayload);
    // Extract name from JSON and show on OLED
    String payload = String(buzzPayload);
    int nameIdx = payload.indexOf("\"name\":\"");
    if (nameIdx >= 0) {
      int start = nameIdx + 8;
      int end = payload.indexOf("\"", start);
      String name = payload.substring(start, end);
      oledWinner(name.c_str());
    }
  }


  // ── Master battery / power report ─────────────────────────
  if (now - lastBatteryReport >= BATTERY_REPORT_MS) {
    lastBatteryReport = now;
    int batt      = getMasterBatteryPct();
    bool charging = isMasterCharging();
    char msg[128];
    snprintf(msg, sizeof(msg),
      "{\"event\":\"battery\",\"id\":\"master\",\"battery\":%d,\"charging\":%s}",
      batt, charging ? "true" : "false");
    Serial.println(msg);
  }

  // ── Serial commands from server ────────────────────────────
  if (Serial.available()) {
    String cmd = Serial.readStringUntil('\n');
    cmd.trim();
    if (cmd == "RESET") {
      sendReset();
    } else if (cmd == "SCAN") {
      // Broadcast REPORT to all pods — they respond with a heartbeat immediately
      const char *scanMsg = "REPORT";
      esp_now_send(broadcastMAC, (uint8_t *)scanMsg, strlen(scanMsg) + 1);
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

  delay(10);
}
