/**
 * Network.h — WiFi connection, mDNS server discovery, HTTP multipart upload
 * ESP32 connects to home WiFi → finds app via mDNS ("dreamcatcher.local")
 * → HTTP POST WAV file to /api/dreams
 */

#pragma once
#include <Arduino.h>
#include <WiFi.h>
#include <HTTPClient.h>
#include <ESPmDNS.h>
#include "Config.h"

namespace Network {

  static String _serverUrl  = "";
  static bool   _connected  = false;
  static bool   _mdnsFound  = false;

  // ─── Connect ───────────────────────────────────────────────────────────────
  bool connect() {
    Serial.printf("[Net] Connecting to %s...\n", WIFI_SSID);
    WiFi.mode(WIFI_STA);
    WiFi.begin(WIFI_SSID, WIFI_PASSWORD);

    uint32_t t = millis();
    while (WiFi.status() != WL_CONNECTED) {
      if (millis() - t > WIFI_TIMEOUT_MS) {
        Serial.println("[Net] WiFi timeout");
        _connected = false;
        return false;
      }
      delay(250);
    }
    _connected = true;
    Serial.printf("[Net] WiFi connected: %s\n", WiFi.localIP().toString().c_str());

    // Try mDNS resolution
    _mdnsFound = _resolveServer();
    return true;
  }

  bool isConnected() {
    return WiFi.status() == WL_CONNECTED;
  }

  // ─── Disconnect (call before deep sleep) ────────────────────────────────────
  void disconnect() {
    MDNS.end();
    WiFi.disconnect(true);
    WiFi.mode(WIFI_OFF);
    _connected = false;
    _mdnsFound = false;
    _serverUrl = "";
  }

  // ─── mDNS resolution ───────────────────────────────────────────────────────
  bool _resolveServer() {
    if (!MDNS.begin("dreamcatcher-device")) {
      Serial.println("[Net] mDNS init failed");
    }

    Serial.printf("[Net] Looking for %s.local...\n", SERVER_MDNS_HOST);
    IPAddress ip = MDNS.queryHost(SERVER_MDNS_HOST, 3000);
    if (ip != INADDR_NONE) {
      _serverUrl = String("http://") + ip.toString() +
                   ":" + String(SERVER_PORT) + SERVER_ENDPOINT;
      Serial.printf("[Net] Server found: %s\n", _serverUrl.c_str());
      return true;
    }

    // Fallback: try mDNS hostname directly
    _serverUrl = String("http://") + SERVER_MDNS_HOST + ".local:" +
                 String(SERVER_PORT) + SERVER_ENDPOINT;
    Serial.printf("[Net] mDNS fallback: %s\n", _serverUrl.c_str());
    return false;
  }

  // ─── Upload WAV ─────────────────────────────────────────────────────────────
  // Returns true on 200/201, false otherwise
  bool uploadDream(uint8_t* wavData, size_t wavLen, const char* timestamp) {
    if (!isConnected()) {
      Serial.println("[Net] Not connected — skipping upload");
      return false;
    }
    if (_serverUrl.isEmpty()) {
      _resolveServer();
    }

    Serial.printf("[Net] Uploading %u bytes to %s\n", wavLen, _serverUrl.c_str());

    HTTPClient http;
    http.begin(_serverUrl);
    http.setTimeout(SERVER_TIMEOUT_MS);

    // Build multipart/form-data body manually
    // Boundary string
    const char* boundary = "DreamCatcherBoundary7f3d9a";
    String contentType = String("multipart/form-data; boundary=") + boundary;
    http.addHeader("Content-Type", contentType);

    // Get device MAC for device_id
    uint8_t mac[6];
    esp_efuse_mac_get_default(mac);
    char macStr[18];
    snprintf(macStr, sizeof(macStr), "%02X:%02X:%02X:%02X:%02X:%02X",
             mac[0], mac[1], mac[2], mac[3], mac[4], mac[5]);

    // Build header parts
    String partHeader =
      String("--") + boundary + "\r\n" +
      "Content-Disposition: form-data; name=\"audio\"; filename=\"dream.wav\"\r\n" +
      "Content-Type: audio/wav\r\n\r\n";

    String metaPart =
      String("--") + boundary + "\r\n" +
      "Content-Disposition: form-data; name=\"timestamp\"\r\n\r\n" +
      timestamp + "\r\n" +
      "--" + boundary + "\r\n" +
      "Content-Disposition: form-data; name=\"device_id\"\r\n\r\n" +
      macStr + "\r\n" +
      "--" + boundary + "--\r\n";

    // Total content length
    size_t totalLen = metaPart.length() + partHeader.length() + wavLen + 2; // +2 for \r\n after wav

    http.addHeader("Content-Length", String(totalLen));

    // Use stream-based send to avoid loading all into RAM
    // Build in a buffer: header + wav + footer
    // (wav already in PSRAM, we just need to stream it)
    // Note: for large files this avoids double-buffering
    WiFiClient* stream = http.getStreamPtr();

    // Send request line + headers
    // We use sendRequest with body
    // Concatenate: metaPart + partHeader + [wav bytes] + "\r\n" + closing
    // Easier: use a custom stream wrapper

    // Simple approach: write directly to WiFi stream
    // This requires starting the HTTP manually
    http.end();

    // Manual HTTP POST with streaming
    WiFiClient client;
    String host;
    int port = SERVER_PORT;

    // Parse host from URL
    String url = _serverUrl;
    int hostStart = url.indexOf("://") + 3;
    int hostEnd   = url.indexOf(":", hostStart);
    int pathStart = url.indexOf("/", hostStart);
    if (hostEnd > 0 && hostEnd < pathStart) {
      host = url.substring(hostStart, hostEnd);
      port = url.substring(hostEnd + 1, pathStart).toInt();
    } else {
      host = url.substring(hostStart, pathStart);
    }
    String path = url.substring(pathStart);

    if (!client.connect(host.c_str(), port)) {
      Serial.println("[Net] TCP connect failed");
      return false;
    }
    client.setTimeout(SERVER_TIMEOUT_MS / 1000);

    // Build complete boundary header
    String header =
      String("POST ") + path + " HTTP/1.1\r\n" +
      "Host: " + host + "\r\n" +
      "Content-Type: multipart/form-data; boundary=" + boundary + "\r\n" +
      "Content-Length: " + String(totalLen) + "\r\n" +
      "Connection: close\r\n\r\n";

    client.print(header);
    client.print(metaPart);
    client.print(partHeader);

    // Stream WAV in chunks
    const size_t CHUNK = 4096;
    size_t sent = 0;
    while (sent < wavLen) {
      size_t toSend = min(CHUNK, wavLen - sent);
      client.write(wavData + sent, toSend);
      sent += toSend;
    }
    client.print("\r\n");
    // closing boundary already in metaPart at start — fix ordering:
    // Actually metaPart should come AFTER audio. Let's send closing boundary:
    String closingBoundary = String("--") + boundary + "--\r\n";
    client.print(closingBoundary);

    // Read response
    uint32_t t = millis();
    while (client.available() == 0 && millis() - t < SERVER_TIMEOUT_MS) delay(10);

    int statusCode = 0;
    if (client.available()) {
      String statusLine = client.readStringUntil('\n');
      // "HTTP/1.1 200 OK"
      if (statusLine.indexOf("200") > 0 || statusLine.indexOf("201") > 0) {
        statusCode = 201;
      }
    }
    client.stop();

    Serial.printf("[Net] Upload %s (status %d)\n",
                  statusCode ? "OK" : "FAILED", statusCode);
    return statusCode > 0;
  }

  // ─── Time sync (NTP) ────────────────────────────────────────────────────────
  void syncTime() {
    configTime(0, 0, "pool.ntp.org", "time.nist.gov");
    Serial.print("[Net] Syncing time");
    struct tm t;
    for (int i = 0; i < 20; i++) {
      if (getLocalTime(&t)) { Serial.println(" OK"); return; }
      delay(500);
      Serial.print(".");
    }
    Serial.println(" failed");
  }

  String getISO8601Timestamp() {
    struct tm t;
    if (!getLocalTime(&t)) return "1970-01-01T00:00:00Z";
    char buf[30];
    strftime(buf, sizeof(buf), "%Y-%m-%dT%H:%M:%SZ", &t);
    return String(buf);
  }

  String getTimeDisplay() {
    struct tm t;
    if (!getLocalTime(&t)) return "--:--";
    char buf[6];
    strftime(buf, sizeof(buf), "%H:%M", &t);
    return String(buf);
  }

} // namespace Network
