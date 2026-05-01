/**
 * IMU.h — QMI8658 Driver
 * Detects device lift via accelerometer motion threshold
 */

#pragma once
#include <Arduino.h>
#include <Wire.h>
#include "Config.h"

// QMI8658 I2C address
#define QMI8658_ADDR 0x6A

// QMI8658 Register Map
#define QMI8658_WHO_AM_I    0x00
#define QMI8658_CTRL1       0x02
#define QMI8658_CTRL2       0x03
#define QMI8658_CTRL7       0x08
#define QMI8658_AX_L        0x35
#define QMI8658_AX_H        0x36
#define QMI8658_AY_L        0x37
#define QMI8658_AY_H        0x38
#define QMI8658_AZ_L        0x39
#define QMI8658_AZ_H        0x3A

namespace IMU {

  static float _baselineAx = 0, _baselineAy = 0, _baselineAz = 1.0f;
  static float _currentAx  = 0, _currentAy  = 0, _currentAz  = 1.0f;
  static bool  _initialized = false;

  // ─── Helper: read two bytes as signed int16_t ─────────────────────────────
  static int16_t _readI16(uint8_t regLow) {
    Wire.beginTransmission(QMI8658_ADDR);
    Wire.write(regLow);
    Wire.endTransmission(false);
    Wire.requestFrom(QMI8658_ADDR, 2);
    uint8_t lo = Wire.read();
    uint8_t hi = Wire.read();
    return (int16_t)((hi << 8) | lo);
  }

  // ─── Helper: write register ────────────────────────────────────────────────
  static void _writeReg(uint8_t reg, uint8_t val) {
    Wire.beginTransmission(QMI8658_ADDR);
    Wire.write(reg);
    Wire.write(val);
    Wire.endTransmission();
  }

  // ─── Initialize: verify WHO_AM_I, enable accel, set baseline ──────────────
  bool begin() {
    Wire.beginTransmission(QMI8658_ADDR);
    Wire.write(QMI8658_WHO_AM_I);
    Wire.endTransmission(false);
    Wire.requestFrom(QMI8658_ADDR, 1);
    uint8_t who = Wire.read();

    if (who != 0x05) {
      Serial.printf("[IMU] WHO_AM_I = 0x%02X (expected 0x05)\n", who);
      return false;
    }

    // Enable accelerometer in CTRL7 (bit 0)
    // Low power mode: 59Hz ODR, 4g range
    _writeReg(QMI8658_CTRL7, 0x01);  // accel enable
    _writeReg(QMI8658_CTRL2, 0x05);  // 59Hz, 4g

    delay(50);
    setBaseline();
    _initialized = true;
    Serial.println("[IMU] Initialized");
    return true;
  }

  // ─── Capture current accel as baseline (at-rest state) ───────────────────
  void setBaseline() {
    update();
    _baselineAx = _currentAx;
    _baselineAy = _currentAy;
    _baselineAz = _currentAz;
  }

  // ─── Read accelerometer registers and update current state ────────────────
  void update() {
    int16_t ax = _readI16(QMI8658_AX_L);
    int16_t ay = _readI16(QMI8658_AY_L);
    int16_t az = _readI16(QMI8658_AZ_L);

    // Convert to g (4g range = ±32768 → ±4g)
    _currentAx = (float)ax / 8192.0f;
    _currentAy = (float)ay / 8192.0f;
    _currentAz = (float)az / 8192.0f;
  }

  // ─── Check if device has been lifted (magnitude change > threshold) ───────
  bool isLifted() {
    if (!_initialized) return false;

    float baseMag = sqrtf(_baselineAx*_baselineAx + _baselineAy*_baselineAy + _baselineAz*_baselineAz);
    float currMag = sqrtf(_currentAx*_currentAx + _currentAy*_currentAy + _currentAz*_currentAz);
    float delta = fabsf(currMag - baseMag);

    return delta > IMU_LIFT_THRESHOLD;
  }

} // namespace IMU
