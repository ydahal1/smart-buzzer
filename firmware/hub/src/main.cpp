#include <Arduino.h>
#include <WiFi.h>
#include <esp_now.h>
#include <Wire.h>
#include <Adafruit_GFX.h>
#include <Adafruit_SSD1306.h>

#define RESET_BTN_PIN 15   // External reset button: wire between GPIO 15 and GND

#define SCREEN_WIDTH  128
#define SCREEN_HEIGHT 32
#define OLED_RESET    -1

// ── Battery / power config ────────────────────────────────────
// The HUB is normally USB-powered (needed for serial).
// If it also has a LiPo, wire battery+ → 100kΩ → ADC → 100kΩ → GND.
// Set BATTERY_ADC_PIN to -1 if no battery (USB-only HUB).
#define BATTERY_ADC_PIN  -1   // change to e.g. 35 if HUB has a LiPo
#define USB_DETECT_PIN   -1   // change to GPIO if you have USB detect hardware

// Report HUB power every 30 seconds
#define BATTERY_REPORT_MS  30000UL
// ─────────────────────────────────────────────────────────────

Adafruit_SSD1306 display(SCREEN_WIDTH, SCREEN_HEIGHT, &Wire, OLED_RESET);
bool displayAvailable = false;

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
unsigned long lastWaitingAnimation = 0;
uint8_t activeWaitingDot = 0;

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

void drawWaitingDots() {
  if (!displayAvailable) return;
  display.clearDisplay();
  display.drawRect(0, 0, SCREEN_WIDTH, SCREEN_HEIGHT, SSD1306_WHITE);
  const int16_t centerX = SCREEN_WIDTH / 2;
  const int16_t centerY = SCREEN_HEIGHT / 2;
  const int16_t spacing = 18;
  for (uint8_t i = 0; i < 3; i++) {
    int16_t x = centerX + ((int16_t)i - 1) * spacing;
    if (i <= activeWaitingDot) display.fillCircle(x, centerY, 3, SSD1306_WHITE);
    else display.drawCircle(x, centerY, 3, SSD1306_WHITE);
  }
  display.display();
}

void lcdReady() {
  if (!displayAvailable) return;
  activeWaitingDot = 0;
  lastWaitingAnimation = millis();
  drawWaitingDots();
}

void lcdWinner(const char *name) {
  if (!displayAvailable) return;
  display.clearDisplay();
  display.setTextSize(2);
  display.setTextColor(SSD1306_WHITE);
  display.setTextWrap(false);
  int16_t x1, y1;
  uint16_t textWidth, textHeight;
  display.getTextBounds(name, 0, 0, &x1, &y1, &textWidth, &textHeight);
  if (textWidth > SCREEN_WIDTH - 8) {
    display.setTextSize(1);
    display.getTextBounds(name, 0, 0, &x1, &y1, &textWidth, &textHeight);
  }
  display.drawRect(0, 0, SCREEN_WIDTH, SCREEN_HEIGHT, SSD1306_WHITE);
  display.setCursor((SCREEN_WIDTH - textWidth) / 2 - x1,
                    (SCREEN_HEIGHT - textHeight) / 2 - y1);
  display.print(name);
  display.display();
}

void sendReset() {
  buzzPrinted = false;
  buzzReceived = false;
  winnerMac[0] = '\0';
  const char *msg = "RESET";
  esp_now_send(broadcastMAC, (uint8_t *)msg, strlen(msg) + 1);
  Serial.println("{\"event\":\"reset\"}");
  lcdReady();
}

void setup() {
  Serial.begin(115200);
  uint8_t mac[6];
  esp_read_mac(mac, ESP_MAC_WIFI_STA);
  snprintf(hubMac, sizeof(hubMac), "%02X:%02X:%02X:%02X:%02X:%02X",
    mac[0], mac[1], mac[2], mac[3], mac[4], mac[5]);
  pinMode(RESET_BTN_PIN, INPUT_PULLUP);

  if (display.begin(SSD1306_SWITCHCAPVCC, 0x3C)) {
    displayAvailable = true;
    lcdReady();
    Serial.println("{\"event\":\"oled_ready\"}");
  } else {
    Serial.println("{\"event\":\"oled_not_found\"}");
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

  // ── Waiting animation ───────────────────────────────────────
  if (!buzzPrinted && now - lastWaitingAnimation >= 300UL) {
    lastWaitingAnimation = now;
    activeWaitingDot = (activeWaitingDot + 1) % 3;
    drawWaitingDots();
  }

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

    // Extract name from JSON and show on the OLED
    String payload = String(buzzPayload);
    int nameIdx = payload.indexOf("\"name\":\"");
    if (nameIdx >= 0) {
      int start = nameIdx + 8;
      int end = payload.indexOf("\"", start);
      String name = payload.substring(start, end);
      lcdWinner(name.c_str());
    }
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
