#pragma once
// Audio.h — I2S microphone recording into PSRAM
// Onboard I2S mic: WS→GPIO2, SCK→GPIO15, SD→GPIO39
// Uses ESP_I2S.h (Arduino core 3.x / ESP32-Arduino board package 3.x)
// Output: 16kHz, 16-bit, stereo I2S slots → downmix to mono WAV

#include <Arduino.h>
#include "ESP_I2S.h"    // I2SClass — same lib Waveshare uses in MIC_MSM.cpp
#include "Config.h"

namespace Audio {

  static I2SClass _i2s;
  static uint8_t* _buf       = nullptr;  // PSRAM buffer (WAV header + PCM data)
  static size_t   _bufUsed   = 0;        // PCM bytes written
  static bool     _recording = false;
  static uint32_t _startMs   = 0;
  static float    _lastLevel = 0.0f;

  // ─── WAV header (44 bytes, mono, 16-bit PCM) ───────────────────────────────
  static void _writeWavHeader(uint8_t* buf, uint32_t dataBytes) {
    const uint32_t totalLen  = dataBytes + 36;
    const uint32_t byteRate  = AUDIO_SAMPLE_RATE * 1 * (AUDIO_BITS / 8);
    const uint16_t blockAl   = 1 * (AUDIO_BITS / 8);
    const uint16_t pcm       = 1;
    const uint16_t ch        = 1;
    const uint32_t sr        = AUDIO_SAMPLE_RATE;
    const uint16_t bps       = AUDIO_BITS;
    const uint32_t sub1      = 16;

    memcpy(buf,      "RIFF",   4);
    memcpy(buf + 4,  &totalLen, 4);
    memcpy(buf + 8,  "WAVE",   4);
    memcpy(buf + 12, "fmt ",   4);
    memcpy(buf + 16, &sub1,    4);
    memcpy(buf + 20, &pcm,     2);
    memcpy(buf + 22, &ch,      2);
    memcpy(buf + 24, &sr,      4);
    memcpy(buf + 28, &byteRate,4);
    memcpy(buf + 30, &blockAl, 2);
    memcpy(buf + 32, &bps,     2);
    memcpy(buf + 34, "data",   4);
    memcpy(buf + 38, &dataBytes, 4);
  }

  // ─── Init ──────────────────────────────────────────────────────────────────
  // Mirrors Waveshare MIC_MSM.cpp: setPins(BCK, WS, DOUT, DIN) then begin()
  bool begin() {
    _buf = (uint8_t*)ps_malloc(AUDIO_BUFFER_BYTES + 44);
    if (!_buf) {
      Serial.println("[Audio] PSRAM alloc failed");
      return false;
    }
    memset(_buf, 0, 44);

    _i2s.setPins(
      I2S_MIC_SCK_PIN,    // BCK  = GPIO15
      I2S_MIC_WS_PIN,     // WS   = GPIO2
      /*DOUT*/ -1,        // no speaker output here
      I2S_MIC_SD_PIN      // DIN  = GPIO39
    );
    _i2s.setTimeout(1000);

    if (!_i2s.begin(
          I2S_MODE_STD,
          AUDIO_SAMPLE_RATE,
          I2S_DATA_BIT_WIDTH_16BIT,
          I2S_SLOT_MODE_STEREO    // SPH0645 sends stereo slots; we downmix
        )) {
      Serial.println("[Audio] I2S begin failed");
      return false;
    }
    Serial.println("[Audio] I2S mic ready (ESP_I2S.h)");
    return true;
  }

  // ─── Start / Stop ──────────────────────────────────────────────────────────
  void startRecording() {
    if (_recording) return;
    _bufUsed   = 0;
    _recording = true;
    _startMs   = millis();
    Serial.println("[Audio] Recording started");
  }

  void stopRecording() {
    if (!_recording) return;
    _recording = false;
    _writeWavHeader(_buf, _bufUsed);
    Serial.printf("[Audio] Stopped: %u bytes (%.1f s)\n",
                  _bufUsed, _bufUsed / (float)(AUDIO_SAMPLE_RATE * 2));
  }

  // ─── Pump — call from loop() while recording ───────────────────────────────
  // I2S delivers stereo frames (L+R) even from a mono mic.
  // We read stereo and keep only the left channel → mono WAV.
  void pump() {
    if (!_recording) return;

    if (millis() - _startMs >= (uint32_t)AUDIO_MAX_SECONDS * 1000) {
      stopRecording();
      return;
    }

    // Each stereo frame = 2 × int16 = 4 bytes
    const int FRAMES = 256;
    int16_t stereo[FRAMES * 2];
    size_t bytesRead = _i2s.readBytes((char*)stereo, sizeof(stereo));
    if (bytesRead < 2) return;

    int frames = bytesRead / 4;            // how many stereo frames arrived
    int monoBytes = frames * 2;            // we keep one int16 per frame

    if (_bufUsed + monoBytes > AUDIO_BUFFER_BYTES) {
      stopRecording();
      return;
    }

    // Downmix stereo → left channel mono, compute RMS
    int16_t* dst = (int16_t*)(_buf + 44 + _bufUsed);
    float sum = 0.0f;
    for (int i = 0; i < frames; i++) {
      int16_t L = stereo[i * 2];           // left channel
      dst[i]    = L;
      float s   = L / 32768.0f;
      sum      += s * s;
    }
    _lastLevel = sqrtf(sum / frames);
    _bufUsed  += monoBytes;
  }

  // ─── Accessors ─────────────────────────────────────────────────────────────
  bool     isRecording() { return _recording; }
  uint32_t elapsedSec()  { return _recording ? (millis() - _startMs) / 1000 : 0; }
  float    level()        { return _lastLevel; }
  uint8_t* wavBuffer()    { return _buf; }
  size_t   wavSize()      { return _bufUsed + 44; }
  bool     hasData()      { return _bufUsed > 0; }

} // namespace Audio
