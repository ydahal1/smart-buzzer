#include <Arduino.h>
#include <WiFi.h>
#include <esp_now.h>
#include <Wire.h>
#include <hd44780.h>
#include <hd44780ioClass/hd44780_I2Cexp.h>

#define RESET_BTN_PIN 15   // External reset button: wire between GPIO 15 and GND

#define LCD_COLUMNS 20
#define LCD_ROWS     4
#define LCD_INNER_COLUMNS (LCD_COLUMNS - 2)

enum BorderCharacter : uint8_t {
  BORDER_TOP_LEFT = 0,
  BORDER_TOP,
  BORDER_TOP_RIGHT,
  BORDER_LEFT,
  BORDER_RIGHT,
  BORDER_BOTTOM_LEFT,
  BORDER_BOTTOM,
  BORDER_BOTTOM_RIGHT
};

// ── Battery / power config ────────────────────────────────────
// The HUB is normally USB-powered (needed for serial).
// If it also has a LiPo, wire battery+ → 100kΩ → ADC → 100kΩ → GND.
// Set BATTERY_ADC_PIN to -1 if no battery (USB-only HUB).
#define BATTERY_ADC_PIN  -1   // change to e.g. 35 if HUB has a LiPo
#define USB_DETECT_PIN   -1   // change to GPIO if you have USB detect hardware

// Report HUB power every 30 seconds
#define BATTERY_REPORT_MS  30000UL
// ─────────────────────────────────────────────────────────────

hd44780_I2Cexp lcd;
bool lcdAvailable = false;

uint8_t borderTopLeft[8]     = {0x1F, 0x10, 0x10, 0x10, 0x10, 0x10, 0x10, 0x10};
uint8_t borderTop[8]         = {0x1F, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00};
uint8_t borderTopRight[8]    = {0x1F, 0x01, 0x01, 0x01, 0x01, 0x01, 0x01, 0x01};
uint8_t borderLeft[8]        = {0x10, 0x10, 0x10, 0x10, 0x10, 0x10, 0x10, 0x10};
uint8_t borderRight[8]       = {0x01, 0x01, 0x01, 0x01, 0x01, 0x01, 0x01, 0x01};
uint8_t borderBottomLeft[8]  = {0x10, 0x10, 0x10, 0x10, 0x10, 0x10, 0x10, 0x1F};
uint8_t borderBottom[8]      = {0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x1F};
uint8_t borderBottomRight[8] = {0x01, 0x01, 0x01, 0x01, 0x01, 0x01, 0x01, 0x1F};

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

void drawBorder() {
  if (!lcdAvailable) return;
  lcd.setCursor(0, 0);
  lcd.write(BORDER_TOP_LEFT);
  for (uint8_t column = 1; column < LCD_COLUMNS - 1; column++) lcd.write(BORDER_TOP);
  lcd.write(BORDER_TOP_RIGHT);
  for (uint8_t row = 1; row < LCD_ROWS - 1; row++) {
    lcd.setCursor(0, row);
    lcd.write(BORDER_LEFT);
    lcd.print("                  ");
    lcd.write(BORDER_RIGHT);
  }
  lcd.setCursor(0, LCD_ROWS - 1);
  lcd.write(BORDER_BOTTOM_LEFT);
  for (uint8_t column = 1; column < LCD_COLUMNS - 1; column++) lcd.write(BORDER_BOTTOM);
  lcd.write(BORDER_BOTTOM_RIGHT);
}

void printCenteredInside(uint8_t row, const String &text) {
  if (!lcdAvailable || row == 0 || row >= LCD_ROWS - 1) return;
  String visible = text.substring(0, LCD_INNER_COLUMNS);
  uint8_t padding = (LCD_INNER_COLUMNS - visible.length()) / 2;
  lcd.setCursor(1, row);
  lcd.print("                  ");
  lcd.setCursor(1 + padding, row);
  lcd.print(visible);
}

void drawWaitingDots() {
  if (!lcdAvailable) return;
  String dots = "   ";
  for (uint8_t i = 0; i <= activeWaitingDot; i++) dots.setCharAt(i, '.');
  printCenteredInside(1, dots);
  printCenteredInside(2, "");
}

void lcdReady() {
  if (!lcdAvailable) return;
  activeWaitingDot = 0;
  lastWaitingAnimation = millis();
  lcd.clear();
  drawBorder();
  drawWaitingDots();
}

void lcdWinner(const char *name) {
  if (!lcdAvailable) return;
  String playerName(name);
  lcd.clear();
  drawBorder();
  if (playerName.length() <= LCD_INNER_COLUMNS) {
    printCenteredInside(1, playerName);
    printCenteredInside(2, "");
  } else {
    printCenteredInside(1, playerName.substring(0, LCD_INNER_COLUMNS));
    printCenteredInside(2, playerName.substring(LCD_INNER_COLUMNS, LCD_INNER_COLUMNS * 2));
  }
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

  if (lcd.begin(LCD_COLUMNS, LCD_ROWS) == 0) {
    lcdAvailable = true;
    lcd.backlight();
    lcd.createChar(BORDER_TOP_LEFT, borderTopLeft);
    lcd.createChar(BORDER_TOP, borderTop);
    lcd.createChar(BORDER_TOP_RIGHT, borderTopRight);
    lcd.createChar(BORDER_LEFT, borderLeft);
    lcd.createChar(BORDER_RIGHT, borderRight);
    lcd.createChar(BORDER_BOTTOM_LEFT, borderBottomLeft);
    lcd.createChar(BORDER_BOTTOM, borderBottom);
    lcd.createChar(BORDER_BOTTOM_RIGHT, borderBottomRight);
    lcdReady();
    Serial.println("{\"event\":\"lcd_ready\"}");
  } else {
    Serial.println("{\"event\":\"lcd_not_found\"}");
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

    // Extract name from JSON and show on the 20x4 LCD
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
