/**
 * USB.h — USB CDC dream transfer
 * When WiFi is unavailable or user plugs in via USB-C,
 * send the WAV as a framed binary stream over USB Serial.
 *
 * Frame format:
 *   [DREAM\x00] [8 bytes: unix timestamp uint64_t LE]
 *   [4 bytes: WAV size uint32_t LE] [WAV bytes] [CRC16 2 bytes]
 *
 * The app receives this and treats it identically to a WiFi upload.
 */

#pragma once
#include <Arduino.h>
#include "Config.h"

namespace USB {

  // CRC16-CCITT
  static uint16_t _crc16(const uint8_t* data, size_t len) {
    uint16_t crc = 0xFFFF;
    for (size_t i = 0; i < len; i++) {
      crc ^= (uint16_t)data[i] << 8;
      for (int b = 0; b < 8; b++) {
        if (crc & 0x8000) crc = (crc << 1) ^ 0x1021;
        else              crc <<= 1;
      }
    }
    return crc;
  }

  void begin() {
    // USB CDC is the default Serial on ESP32-S3 when using USBCDC
    Serial.begin(USB_BAUD);
    // Note: on ESP32-S3 with USB_CDC_ON_BOOT=1, Serial = USB CDC
    // The board.txt for Waveshare should already enable this.
  }

  bool isConnected() {
    // On ESP32-S3, Serial (USB CDC) is "connected" when the host has opened the port
    return Serial; // implicit bool conversion
  }

  bool sendDream(uint8_t* wavData, size_t wavLen, uint64_t unixTime) {
    if (!isConnected()) {
      Serial.println("[USB] Not connected");
      return false;
    }

    Serial.printf("[USB] Sending %u byte dream via USB CDC\n", wavLen);

    // Magic + null terminator
    Serial.write((const uint8_t*)"DREAM\x00", 6);

    // Timestamp (8 bytes LE)
    Serial.write((uint8_t*)&unixTime, 8);

    // Length (4 bytes LE)
    uint32_t len32 = (uint32_t)wavLen;
    Serial.write((uint8_t*)&len32, 4);

    // WAV data in chunks
    const size_t CHUNK = 4096;
    size_t sent = 0;
    while (sent < wavLen) {
      size_t toSend = min(CHUNK, wavLen - sent);
      size_t written = Serial.write(wavData + sent, toSend);
      sent += written;
      // Small yield to avoid watchdog
      if (sent % (CHUNK * 4) == 0) delay(1);
    }

    // CRC of WAV data
    uint16_t crc = _crc16(wavData, wavLen);
    Serial.write((uint8_t*)&crc, 2);

    Serial.flush();
    Serial.printf("[USB] Sent %u bytes + framing\n", wavLen);
    return true;
  }

  // Poll for incoming commands from app (future: ack, config updates)
  void poll() {
    while (Serial.available()) {
      uint8_t b = Serial.read();
      // 'A' = ACK from app
      if (b == 'A') Serial.println("[USB] ACK received");
    }
  }

} // namespace USB
