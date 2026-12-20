#include <Arduino.h>
#include <WiFi.h>
#include <WiFiClientSecure.h>
#include <HTTPClient.h>
#include <WiFiManager.h>
#include <Preferences.h>
#include <WebSocketsClient.h>
#include <ArduinoJson.h>
#include <BleGamepad.h>
#include <time.h>

static const char* API_HOST = "phonelink-bridge.onrender.com";
static const char* API_BASE = "https://phonelink-bridge.onrender.com";
static const char* WS_PATH_PREFIX = "/ws?role=bridge&token=";
static const char* ROOT_CA = R"PEM(-----BEGIN CERTIFICATE-----
MIIFazCCA1OgAwIBAgIRAIIQz7DSQONZRGPgu2OCiwAwDQYJKoZIhvcNAQELBQAw
TzELMAkGA1UEBhMCVVMxKTAnBgNVBAoTIEludGVybmV0IFNlY3VyaXR5IFJlc2Vh
cmNoIEdyb3VwMRUwEwYDVQQDEwxJU1JHIFJvb3QgWDEwHhcNMTUwNjA0MTEwNDM4
WhcNMzUwNjA0MTEwNDM4WjBPMQswCQYDVQQGEwJVUzEpMCcGA1UEChMgSW50ZXJu
ZXQgU2VjdXJpdHkgUmVzZWFyY2ggR3JvdXAxFTATBgNVBAMTDElTUkcgUm9vdCBY
MTCCAiIwDQYJKoZIhvcNAQEBBQADggIPADCCAgoCggIBAK3oJHP0FDfzm54rVygc
h77ct984kIxuPOZXoHj3dcKi/vVqbvYATyjb3miGbESTtrFj/RQSa78f0uoxmyF+
0TM8ukj13Xnfs7j/EvEhmkvBioZxaUpmZmyPfjxwv60pIgbz5MDmgK7iS4+3mX6U
A5/TR5d8mUgjU+g4rk8Kb4Mu0UlXjIB0ttov0DiNewNwIRt18jA8+o+u3dpjq+sW
T8KOEUt+zwvo/7V3LvSye0rgTBIlDHCNAymg4VMk7BPZ7hm/ELNKjD+Jo2FR3qyH
B5T0Y3HsLuJvW5iB4YlcNHlsdu87kGJ55tukmi8mxdAQ4Q7e2RCOFvu396j3x+UC
B5iPNgiV5+I3lg02dZ77DnKxHZu8A/lJBdiB3QW0KtZB6awBdpUKD9jf1b0SHzUv
KBds0pjBqAlkd25HN7rOrFleaJ1/ctaJxQZBKT5ZPt0m9STJEadao0xAH0ahmbWn
OlFuhjuefXKnEgV4We0+UXgVCwOPjdAvBbI+e0ocS3MFEvzG6uBQE3xDk3SzynTn
jh8BCNAw1FtxNrQHusEwMFxIt4I7mKZ9YIqioymCzLq9gwQbooMDQaHWBfEbwrbw
qHyGO0aoSCqI3Haadr8faqU9GY/rOPNk3sgrDQoo//fb4hVC1CLQJ13hef4Y53CI
rU7m2Ys6xt0nUW7/vGT1M0NPAgMBAAGjQjBAMA4GA1UdDwEB/wQEAwIBBjAPBgNV
HRMBAf8EBTADAQH/MB0GA1UdDgQWBBR5tFnme7bl5AFzgAiIyBpY9umbbjANBgkq
hkiG9w0BAQsFAAOCAgEAVR9YqbyyqFDQDLHYGmkgJykIrGF1XIpu+ILlaS/V9lZL
ubhzEFnTIZd+50xx+7LSYK05qAvqFyFWhfFQDlnrzuBZ6brJFe+GnY+EgPbk6ZGQ
3BebYhtF8GaV0nxvwuo77x/Py9auJ/GpsMiu/X1+mvoiBOv/2X/qkSsisRcOj/KK
NFtY2PwByVS5uCbMiogziUwthDyC3+6WVwW6LLv3xLfHTjuCvjHIInNzktHCgKQ5
ORAzI4JMPJ+GslWYHb4phowim57iaztXOoJwTdwJx4nLCgdNbOhdjsnvzqvHu7Ur
TkXWStAmzOVyyghqpZXjFaH3pO3JLF+l+/+sKAIuvtd7u+Nxe5AW0wdeRlN8NwdC
jNPElpzVmbUq4JUagEiuTDkHzsxHpFKVK7q4+63SM1N95R1NbdWhscdCb+ZAJzVc
oyi3B43njTOQ5yOf+1CceWxG1bQVs5ZufpsMljq4Ui0/1lvh+wjChP4kqKOJ2qxq
4RgqsahDYVvTH9w7jXbyLeiNdd8XM2w9U/t7y0Ff/9yi0GE44Za4rF2LN9d11TPA
mRGunUHBcnWEvgJBQl9nJEiU0Zsnvgc/ubhPgXRR4Xq37Z0j4r7g1SgEEzwxA57d
emyPxgcYxn/eR44/KJ4EBs+lVDR3veyJm+kXQ99b21/+jh5Xos1AnX5iItreGCc=
-----END CERTIFICATE-----)PEM";

Preferences prefs;
WebSocketsClient webSocket;
BleGamepad bleGamepad("PhoneLink Bridge", "PhoneLink", 100);

String bridgeToken;
bool paired = false;
bool lastJump = false;
bool lastPrimary = false;
bool lastSecondary = false;
bool lastRun = false;
unsigned long lastStatusAt = 0;
unsigned long lastInputAt = 0;
bool connectedToServer = false;
bool hasActiveInput = false;

int16_t clampAxis(int value) {
  return (int16_t)constrain(value, -32767, 32767);
}

bool containsKey(JsonArrayConst arr, const char* key) {
  for (JsonVariantConst item : arr) {
    if (item.is<const char*>() && strcmp(item.as<const char*>(), key) == 0) return true;
  }
  return false;
}

void updateButton(uint8_t button, bool pressed, bool &previous) {
  if (pressed == previous) return;
  if (pressed) bleGamepad.press(button);
  else bleGamepad.release(button);
  previous = pressed;
}

String pairWithServer(const String& code) {
  WiFiClientSecure client;
  client.setCACert(ROOT_CA);
  HTTPClient https;
  if (!https.begin(client, String(API_BASE) + "/api/pair")) return "";
  https.addHeader("Content-Type", "application/json");
  StaticJsonDocument<192> request;
  request["code"] = code;
  request["deviceName"] = "PhoneLink ESP32-S3";
  String body;
  serializeJson(request, body);
  int status = https.POST(body);
  String response = https.getString();
  https.end();
  if (status != 200) {
    Serial.printf("Pairing failed: HTTP %d\n", status);
    return "";
  }
  StaticJsonDocument<384> reply;
  if (deserializeJson(reply, response)) return "";
  return String((const char*)(reply["bridgeToken"] | ""));
}

bool setupNetworkAndPair() {
  const bool forcePortal = digitalRead(0) == LOW;
  WiFiManager wm;
  wm.setConfigPortalTimeout(600);
  wm.setConnectTimeout(35);
  WiFiManagerParameter pairCodeParam("paircode", "PhoneLink code (8 characters)", "", 16);
  wm.addParameter(&pairCodeParam);

  bool connected = false;
  if (forcePortal || bridgeToken.length() == 0) {
    Serial.println("Starting PhoneLink setup hotspot: PhoneLink-Setup");
    connected = wm.startConfigPortal("PhoneLink-Setup", "linksetup");
  } else {
    connected = wm.autoConnect("PhoneLink-Setup", "linksetup");
  }
  if (!connected || WiFi.status() != WL_CONNECTED) return false;

  if (forcePortal || bridgeToken.length() == 0) {
    String code = String(pairCodeParam.getValue());
    code.trim();
    if (code.length() == 8) {
      bridgeToken = pairWithServer(code);
      if (bridgeToken.length() > 20) {
        prefs.putString("bridgeToken", bridgeToken);
        paired = true;
        Serial.println("PhoneLink pairing complete.");
      } else {
        Serial.println("Could not pair. Create a fresh code on the PhoneLink website and restart setup.");
      }
    } else if (bridgeToken.length() == 0) {
      Serial.println("No pairing code entered.");
      return false;
    }
  }
  return bridgeToken.length() > 20;
}

void handleWebSocketEvent(WStype_t type, uint8_t* payload, size_t length) {
  if (type == WStype_CONNECTED) {
    connectedToServer = true;
    Serial.println("Connected to PhoneLink relay.");
  } else if (type == WStype_DISCONNECTED) {
    connectedToServer = false;
    Serial.println("Disconnected from PhoneLink relay.");
  } else if (type == WStype_TEXT) {
    StaticJsonDocument<768> doc;
    if (deserializeJson(doc, payload, length)) return;
    const char* kind = doc["type"] | "";
    if (strcmp(kind, "input") != 0) return;

    JsonArrayConst keys = doc["keys"].as<JsonArrayConst>();
    JsonArrayConst buttons = doc["buttons"].as<JsonArrayConst>();

    int x = 0, y = 0;
    if (containsKey(keys, "a")) x -= 32767;
    if (containsKey(keys, "d")) x += 32767;
    if (containsKey(keys, "w")) y -= 32767;
    if (containsKey(keys, "s")) y += 32767;
    if (x != 0 && y != 0) { x = x * 23170 / 32767; y = y * 23170 / 32767; }

    int dx = doc["dx"] | 0;
    int dy = doc["dy"] | 0;
    int rightX = constrain(dx * 250, -32767, 32767);
    int rightY = constrain(dy * 250, -32767, 32767);

    bleGamepad.setLeftThumb(clampAxis(x), clampAxis(y));
    bleGamepad.setRightThumb(clampAxis(rightX), clampAxis(rightY));

    bool jump = containsKey(keys, "space");
    bool primary = containsKey(buttons, "a");
    bool secondary = containsKey(buttons, "b");
    bool run = containsKey(keys, "shift");

    updateButton(BUTTON_1, jump, lastJump);
    updateButton(BUTTON_2, primary, lastPrimary);
    updateButton(BUTTON_3, secondary, lastSecondary);
    updateButton(BUTTON_4, run, lastRun);
    lastInputAt = millis();
    hasActiveInput = (x != 0 || y != 0 || rightX != 0 || rightY != 0 || jump || primary || secondary || run);
  }
}

void connectRelay() {
  if (!paired || WiFi.status() != WL_CONNECTED) return;
  String path = String(WS_PATH_PREFIX) + bridgeToken;
  webSocket.onEvent(handleWebSocketEvent);
  webSocket.setReconnectInterval(3000);
  webSocket.enableHeartbeat(15000, 3000, 2);
  webSocket.beginSslWithCA(API_HOST, 443, path.c_str(), ROOT_CA, "phonelink");
}

void setup() {
  pinMode(0, INPUT_PULLUP);
  Serial.begin(115200);
  delay(250);
  prefs.begin("phonelink", false);
  bridgeToken = prefs.getString("bridgeToken", "");

  bleGamepad.begin();
  if (!setupNetworkAndPair()) {
    Serial.println("Setup incomplete. Restart and try again.");
    delay(2500);
    ESP.restart();
  }

  configTime(0, 0, "time.cloudflare.com", "pool.ntp.org");
  for (int i = 0; i < 25 && time(nullptr) < 1700000000; i++) delay(400);

  connectRelay();
  Serial.println("PhoneLink Bridge ready. Pair 'PhoneLink Bridge' in Android Bluetooth settings.");
}

void loop() {
  webSocket.loop();

  if (millis() - lastStatusAt > 5000 && webSocket.isConnected()) {
    StaticJsonDocument<192> status;
    status["type"] = "bridge_status";
    status["bleConnected"] = bleGamepad.isConnected();
    status["wifiRssi"] = WiFi.RSSI();
    String message;
    serializeJson(status, message);
    webSocket.sendTXT(message);
    lastStatusAt = millis();
  }

  if (hasActiveInput && millis() - lastInputAt > 350) {
    bleGamepad.setLeftThumb(0, 0);
    bleGamepad.setRightThumb(0, 0);
    updateButton(BUTTON_1, false, lastJump);
    updateButton(BUTTON_2, false, lastPrimary);
    updateButton(BUTTON_3, false, lastSecondary);
    updateButton(BUTTON_4, false, lastRun);
    hasActiveInput = false;
  }
  delay(1);
}
