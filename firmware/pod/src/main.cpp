#include <Arduino.h>
#include <WiFi.h>
#include <esp_now.h>
#include <Wire.h>
#include <hd44780.h>
#include <hd44780ioClass/hd44780_I2Cexp.h>
#include <Preferences.h>
#include <esp_task_wdt.h>
#include "soc/soc.h"
#include "soc/rtc_cntl_reg.h"

// ── CONFIG ───────────────────────────────────────────────────
// Pod identity is the factory WiFi STA MAC address — globally unique,
// no flashing changes needed. Flash the same binary to every pod.
// ─────────────────────────────────────────────────────────────

#define BUTTON_PIN   4
#define LED_PIN      5
#define LCD_COLUMNS  20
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
// Connect battery+ → 100kΩ → BATTERY_ADC_PIN → 100kΩ → GND
// Set to -1 to disable battery reading (no hardware attached).
#define BATTERY_ADC_PIN  -1

// Optional: GPIO connected to USB 5V via 100kΩ/100kΩ divider.
// HIGH = USB power present (charging). Set to -1 to disable.
#define USB_DETECT_PIN   -1   // no hardware detect — pods are always USB-powered

#define HEARTBEAT_MS        10000UL  // normal interval once hub is confirmed reachable
#define DISCOVERY_RETRY_MS   5000UL  // retry interval until hub acknowledges
// ─────────────────────────────────────────────────────────────

// Default retained for backwards compatibility. The web flasher provisions
// each pod's actual parent HUB into Preferences after installing firmware.
uint8_t hubMAC[] = {0x8C, 0x94, 0xDF, 0x61, 0x65, 0x14};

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
esp_now_peer_info_t peerInfo;
Preferences prefs;

bool locked = false;
bool awaitingDecision = false;
bool hubFound = false;    // true after first successful delivery to the HUB
char podMac[18];
char playerName[32];
unsigned long lastHeartbeat = 0;

bool parseMacAddress(const String &value, uint8_t target[6]) {
  unsigned int bytes[6];
  if (sscanf(value.c_str(), "%02x:%02x:%02x:%02x:%02x:%02x",
      &bytes[0], &bytes[1], &bytes[2], &bytes[3], &bytes[4], &bytes[5]) != 6) {
    return false;
  }
  for (int i = 0; i < 6; i++) target[i] = (uint8_t)bytes[i];
  return true;
}

void formatMacAddress(const uint8_t mac[6], char output[18]) {
  snprintf(output, 18, "%02X:%02X:%02X:%02X:%02X:%02X",
    mac[0], mac[1], mac[2], mac[3], mac[4], mac[5]);
}

void printDeviceInfo(const char *eventName = "device_info") {
  char parentMac[18];
  formatMacAddress(hubMAC, parentMac);
  Serial.printf("{\"event\":\"%s\",\"role\":\"pod\",\"mac\":\"%s\",\"parent\":\"%s\"}\n",
    eventName, podMac, parentMac);
}

// ── Battery helpers ───────────────────────────────────────────
// Returns 0-100%, or -1 if battery sensing is not configured.
int getBatteryPct() {
  if (BATTERY_ADC_PIN < 0) return -1;
  // Average 16 samples to reduce ADC noise
  long sum = 0;
  for (int i = 0; i < 16; i++) sum += analogRead(BATTERY_ADC_PIN);
  float raw = sum / 16.0f;
  // Equal resistor divider → battery_v = adc_v * 2; adc_v = raw/4095 * 3.3
  float battery_v = (raw / 4095.0f) * 3.3f * 2.0f;
  if (battery_v >= 4.2f) return 100;
  if (battery_v <= 3.0f) return 0;
  return (int)((battery_v - 3.0f) / 1.2f * 100.0f);
}

// Returns true when USB power is present (charging or plugged in).
bool isCharging() {
  if (USB_DETECT_PIN < 0) return false;
  return digitalRead(USB_DETECT_PIN) == HIGH;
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

void showName() {
  if (!lcdAvailable) return;
  String label = playerName[0] != '\0' ? String(playerName) : String(podMac);
  lcd.clear();
  drawBorder();
  if (label.length() <= LCD_INNER_COLUMNS) {
    printCenteredInside(1, label);
    printCenteredInside(2, "");
  } else {
    printCenteredInside(1, label.substring(0, LCD_INNER_COLUMNS));
    printCenteredInside(2, label.substring(LCD_INNER_COLUMNS, LCD_INNER_COLUMNS * 2));
  }
}

void sendHeartbeat() {
  int batt     = getBatteryPct();
  bool charging = isCharging();
  char hb[128];
  snprintf(hb, sizeof(hb),
    "{\"event\":\"heartbeat\",\"id\":\"%s\",\"battery\":%d,\"charging\":%s}",
    podMac, batt, charging ? "true" : "false");
  esp_now_send(hubMAC, (uint8_t *)hb, strlen(hb) + 1);
}

void onDataReceived(const uint8_t *mac, const uint8_t *data, int len) {
  String msg = String((char *)data);
  // Any inbound message from hub means it's reachable
  if (!hubFound) {
    hubFound = true;
    showName();
  }
  if (msg == "RESET") {
    locked = false;
    awaitingDecision = false;
    digitalWrite(LED_PIN, LOW);
    showName();
  } else if (msg.startsWith("ACCEPTED:")) {
    // The hub broadcasts the winning pod's MAC. Lock every pod, but only
    // illuminate the pod whose buzz was accepted.
    String winnerMac = msg.substring(9, 26);
    locked = true;
    awaitingDecision = false;
    if (winnerMac == podMac) {
      digitalWrite(LED_PIN, HIGH);
    } else {
      digitalWrite(LED_PIN, LOW);
    }
  } else if (msg == "REPORT") {
    // Hub requested immediate heartbeat (triggered by SCAN from server)
    sendHeartbeat();
    lastHeartbeat = millis();
  } else if (msg.startsWith("NAME:")) {
    // Format: NAME:8C:94:DF:61:65:14:Alice  (MAC is always 17 chars)
    String targetMac = msg.substring(5, 22);
    if (targetMac == podMac) {
      String newName = msg.substring(23);
      newName.toCharArray(playerName, sizeof(playerName));
      prefs.putString("name", newName);
      showName();
    }
  }
}

void onDataSent(const uint8_t *mac, esp_now_send_status_t status) {
  if (status == ESP_NOW_SEND_SUCCESS) {
    if (!hubFound) {
      hubFound = true;
      showName();
    }
  } else {
    if (hubFound) {
      hubFound = false;
    }
  }
}

void setup() {
  Serial.begin(115200);
  WRITE_PERI_REG(RTC_CNTL_BROWN_OUT_REG, 0);  // disable brownout detector
  esp_task_wdt_deinit();  // disable Task Watchdog — POD loop is intentionally tight

  uint8_t mac[6];
  esp_read_mac(mac, ESP_MAC_WIFI_STA);
  snprintf(podMac, sizeof(podMac), "%02X:%02X:%02X:%02X:%02X:%02X",
    mac[0], mac[1], mac[2], mac[3], mac[4], mac[5]);

  // Keep the legacy namespace so existing POD names and parent HUB settings
  // survive a firmware update.
  prefs.begin("buzzer", false);
  // Wipe stale name if NVS was written by a different pod identity
  if (prefs.getString("mac", "") != podMac) {
    prefs.putString("mac", podMac);
    prefs.remove("name");
  }
  String savedName = prefs.getString("name", "");
  savedName.toCharArray(playerName, sizeof(playerName));
  String savedParent = prefs.getString("parent", "");
  if (!savedParent.isEmpty()) parseMacAddress(savedParent, hubMAC);

  pinMode(BUTTON_PIN, INPUT_PULLUP);
  pinMode(LED_PIN, OUTPUT);
  digitalWrite(LED_PIN, LOW);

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
    showName();
    Serial.println("{\"event\":\"lcd_ready\"}");
  } else {
    Serial.println("{\"event\":\"lcd_not_found\"}");
  }

  WiFi.mode(WIFI_STA);
  esp_now_init();
  esp_now_register_send_cb(onDataSent);
  esp_now_register_recv_cb(onDataReceived);

  memcpy(peerInfo.peer_addr, hubMAC, 6);
  peerInfo.channel = 0;
  peerInfo.encrypt = false;
  esp_now_add_peer(&peerInfo);

  if (USB_DETECT_PIN >= 0) {
    pinMode(USB_DETECT_PIN, INPUT);
  }
  if (BATTERY_ADC_PIN >= 0) {
    analogSetAttenuation(ADC_11db);  // 0–3.9 V range
    analogRead(BATTERY_ADC_PIN);     // discard first reading
  }

  // Start discovery — hub confirmation via send callback sets hubFound
  sendHeartbeat();
  lastHeartbeat = millis();
}

void loop() {
  unsigned long now = millis();

  // ── Heartbeat / discovery ─────────────────────────────────
  // Use fast retry until hub is confirmed reachable, then normal interval
  unsigned long interval = hubFound ? HEARTBEAT_MS : DISCOVERY_RETRY_MS;
  if (now - lastHeartbeat >= interval) {
    lastHeartbeat = now;
    sendHeartbeat();
  }

  // ── Web flasher provisioning commands ──────────────────────
  if (Serial.available()) {
    String cmd = Serial.readStringUntil('\n');
    cmd.trim();
    if (cmd == "INFO") {
      printDeviceInfo();
    } else if (cmd.startsWith("PARENT:")) {
      String parent = cmd.substring(7);
      parent.toUpperCase();
      uint8_t parsed[6];
      if (parseMacAddress(parent, parsed)) {
        prefs.putString("parent", parent);
        memcpy(hubMAC, parsed, 6);
        printDeviceInfo("configured");
        Serial.flush();
        delay(150);
        ESP.restart();
      } else {
        Serial.println("{\"event\":\"error\",\"message\":\"Invalid parent MAC\"}");
      }
    }
  }

  // ── Button press (buzz event) ──────────────────────────────
  if (!locked && !awaitingDecision && digitalRead(BUTTON_PIN) == LOW) {
    // Do not light the LED yet. The hub decides which pod won and replies
    // with ACCEPTED:<MAC> after it locks the first buzz.
    awaitingDecision = true;
    int batt      = getBatteryPct();
    bool charging = isCharging();
    char msg[128];
    snprintf(msg, sizeof(msg),
      "{\"id\":\"%s\",\"name\":\"%s\",\"battery\":%d,\"charging\":%s}",
      podMac, playerName, batt, charging ? "true" : "false");
    esp_now_send(hubMAC, (uint8_t *)msg, strlen(msg) + 1);
    delay(300);
  }
  delay(10);  // yield to idle task — prevents Task Watchdog reset
}
