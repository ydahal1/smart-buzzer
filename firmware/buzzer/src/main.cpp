#include <Arduino.h>
#include <WiFi.h>
#include <esp_now.h>
#include <Wire.h>
#include <Adafruit_GFX.h>
#include <Adafruit_SSD1306.h>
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
#define SCREEN_WIDTH 128
#define SCREEN_HEIGHT 64
#define OLED_RESET   -1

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

uint8_t masterMAC[] = {0x8C, 0x94, 0xDF, 0x61, 0x65, 0x14};

Adafruit_SSD1306 display(SCREEN_WIDTH, SCREEN_HEIGHT, &Wire, OLED_RESET);
esp_now_peer_info_t peerInfo;
Preferences prefs;

bool locked = false;
bool hubFound = false;    // true after first successful delivery to master
char buzzerMac[18];
char playerName[32];
unsigned long lastHeartbeat = 0;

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

void showName() {
  display.clearDisplay();
  display.setTextSize(2);
  display.setTextColor(SSD1306_WHITE);
  display.setCursor(0, 20);
  display.println(playerName);
  display.display();
}

void showSearching() {
  display.clearDisplay();
  display.setTextSize(1);
  display.setTextColor(SSD1306_WHITE);
  display.setCursor(10, 20);
  display.println("Searching for hub");
  display.setCursor(48, 36);
  display.println("...");
  display.display();
}

void showBuzzed() {
  display.clearDisplay();
  display.setTextSize(2);
  display.setTextColor(SSD1306_WHITE);
  display.setCursor(0, 10);
  display.println("BUZZED!");
  display.setTextSize(1);
  display.setCursor(0, 40);
  display.println("Waiting for reset...");
  display.display();
}

void sendHeartbeat() {
  int batt     = getBatteryPct();
  bool charging = isCharging();
  char hb[128];
  snprintf(hb, sizeof(hb),
    "{\"event\":\"heartbeat\",\"id\":\"%s\",\"battery\":%d,\"charging\":%s}",
    buzzerMac, batt, charging ? "true" : "false");
  esp_now_send(masterMAC, (uint8_t *)hb, strlen(hb) + 1);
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
    digitalWrite(LED_PIN, LOW);
    showName();
  } else if (msg == "REPORT") {
    // Hub requested immediate heartbeat (triggered by SCAN from server)
    sendHeartbeat();
    lastHeartbeat = millis();
  } else if (msg.startsWith("NAME:")) {
    // Format: NAME:8C:94:DF:61:65:14:Alice  (MAC is always 17 chars)
    String targetMac = msg.substring(5, 22);
    if (targetMac == buzzerMac) {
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
      showSearching();
    }
  }
}

void setup() {
  Serial.begin(115200);
  WRITE_PERI_REG(RTC_CNTL_BROWN_OUT_REG, 0);  // disable brownout detector
  esp_task_wdt_deinit();  // disable Task Watchdog — buzzer loop is intentionally tight

  uint8_t mac[6];
  esp_read_mac(mac, ESP_MAC_WIFI_STA);
  snprintf(buzzerMac, sizeof(buzzerMac), "%02X:%02X:%02X:%02X:%02X:%02X",
    mac[0], mac[1], mac[2], mac[3], mac[4], mac[5]);

  prefs.begin("buzzer", false);
  // Wipe stale name if NVS was written by a different pod identity
  if (prefs.getString("mac", "") != buzzerMac) {
    prefs.putString("mac", buzzerMac);
    prefs.remove("name");
  }
  String savedName = prefs.getString("name", "Pod-" + String(buzzerMac).substring(12));
  savedName.toCharArray(playerName, sizeof(playerName));

  pinMode(BUTTON_PIN, INPUT_PULLUP);
  pinMode(LED_PIN, OUTPUT);
  digitalWrite(LED_PIN, LOW);

  if (display.begin(SSD1306_SWITCHCAPVCC, 0x3C)) {
    showSearching();
  }

  WiFi.mode(WIFI_STA);
  esp_now_init();
  esp_now_register_send_cb(onDataSent);
  esp_now_register_recv_cb(onDataReceived);

  memcpy(peerInfo.peer_addr, masterMAC, 6);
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

  // ── Button press (buzz event) ──────────────────────────────
  if (!locked && digitalRead(BUTTON_PIN) == LOW) {
    locked = true;
    digitalWrite(LED_PIN, HIGH);
    showBuzzed();

    int batt      = getBatteryPct();
    bool charging = isCharging();
    char msg[128];
    snprintf(msg, sizeof(msg),
      "{\"id\":\"%s\",\"name\":\"%s\",\"battery\":%d,\"charging\":%s}",
      buzzerMac, playerName, batt, charging ? "true" : "false");
    esp_now_send(masterMAC, (uint8_t *)msg, strlen(msg) + 1);
    delay(300);
  }
  delay(10);  // yield to idle task — prevents Task Watchdog reset
}
