/**
 * ╔══════════════════════════════════════════════════════╗
 * ║  DreamCatcher — Firmware v0.2.0                      ║
 * ║  Gentle Future — Board 4                             ║
 * ║  Waveshare ESP32-S3-Touch-LCD-1.46                   ║
 * ╚══════════════════════════════════════════════════════╝
 *
 * BOARD SETTINGS (Arduino IDE):
 *   Board:            ESP32S3 Dev Module
 *   Flash Size:       16MB
 *   Partition Scheme: 16M Flash (3MB APP/9.9MB FATFS)
 *   PSRAM:            OPI PSRAM
 *   USB Mode:         USB-OTG (TinyUSB)
 *   USB CDC On Boot:  Enabled
 *   Upload Speed:     921600
 *
 * LIBRARY REQUIREMENTS (Arduino Library Manager):
 *   • ESP32 Arduino core ≥ 3.1.0  (Espressif Systems)
 *   • ESP_I2S (bundled with ESP32 Arduino core 3.x)
 *
 * WAVESHARE DRIVER FILES (copy from Waveshare demo into this folder):
 *   Display_SPD2010.h / .cpp      Touch_SPD2010.h / .cpp
 *   TCA9554PWR.h / .cpp           I2C_Driver.h / .cpp
 *   esp_lcd_spd2010.h / .c
 *
 * STATE MACHINE:
 *   BOOT → IDLE ──tap──> RECORDING ──tap/timeout──> UPLOADING ──> SUCCESS → IDLE
 *                                                            └──> USB_PENDING (no WiFi)
 *                                                            └──> ERROR
 */

#include <Arduino.h>
#include <Wire.h>
#include <esp_sleep.h>
#include <esp_pm.h>
#include "Config.h"
#include "Display.h"    // pulls in Display_SPD2010, Touch_SPD2010, TCA9554PWR
#include "Audio.h"      // uses ESP_I2S.h
#include "Network.h"
#include "USB.h"
#include "IMU.h"        // motion detection for lift-to-wake

// ─── Power management helpers ─────────────────────────────────────────────────
// enterLightSleep() — turns off display, WiFi, then light sleeps with periodic
// IMU polling. On wakeup, checks if device was lifted. If so, returns to caller
// (who shows idle). Otherwise, goes back to sleep.
static void enterLightSleep() {
  Serial.println("[Power] Entering light sleep — pick up to wake");
  Serial.flush();

  Display::setBrightness(0);
  delay(50);
  Network::disconnect();

  // Light sleep: wake every 500ms to check IMU, also wake on touch tap
  esp_sleep_enable_timer_wakeup(IMU_SLEEP_POLL_US);
  esp_sleep_enable_ext0_wakeup((gpio_num_t)SLEEP_WAKEUP_PIN, SLEEP_WAKEUP_LEVEL);
  esp_light_sleep_start();

  // After wakeup: check if it was a real lift or just a timer tick
  IMU::update();
}

// ─── State machine ────────────────────────────────────────────────────────────
enum class State {
  BOOT,
  SLEEPING,
  IDLE,
  RECORDING,
  UPLOADING,
  USB_PENDING,
  SUCCESS,
  ERROR
};

static State    gState        = State::BOOT;
static uint32_t gStateEnterMs = 0;
static String   gLastError    = "";
static String   gTimestamp    = "";
static bool     gWiFiOK       = false;

// ─── Waveform ring buffer (24 bars, updated 10fps) ────────────────────────────
static const int NBARS = 24;
static float     gBars[NBARS] = {0};
static int       gBarIdx      = 0;
static uint32_t  gLastWave    = 0;

// ─── enterState ───────────────────────────────────────────────────────────────
void enterState(State s) {
  gState        = s;
  gStateEnterMs = millis();

  switch (s) {
    case State::SLEEPING:
      // Handled in loop, no display update needed here
      break;

    case State::IDLE:
      Display::showIdle(Network::getTimeDisplay().c_str());
      Display::setBrightness(BACKLIGHT_ACTIVE_PCT);
      break;

    case State::RECORDING:
      setCpuFrequencyMhz(240);   // I2S DMA + PSRAM need full speed
      memset(gBars, 0, sizeof(gBars));
      gBarIdx = 0;
      gTimestamp = Network::getISO8601Timestamp();
      Audio::startRecording();
      Display::showRecordingStart();
      break;

    case State::UPLOADING:
      setCpuFrequencyMhz(240);   // WiFi + HTTP needs stable clock
      Audio::stopRecording();
      Display::showUploading(false);
      break;

    case State::USB_PENDING:
      Audio::stopRecording();
      Display::showUSBPending();
      break;

    case State::SUCCESS:
      setCpuFrequencyMhz(80);    // back to low-power idle clock
      Display::showSuccess();
      break;

    case State::ERROR:
      Display::showError(gLastError.c_str());
      break;

    default: break;
  }
}

// ─── setup ────────────────────────────────────────────────────────────────────
void setup() {
  Serial.begin(115200);
  delay(400);
  Serial.println("\n╔══ DreamCatcher v" FIRMWARE_VERSION " ══╗");

  // Log wakeup reason
  esp_sleep_wakeup_cause_t cause = esp_sleep_get_wakeup_cause();
  if (cause == ESP_SLEEP_WAKEUP_EXT0)
    Serial.println("[Boot] Wakeup: touch tap");
  else
    Serial.println("[Boot] Wakeup: power-on / reset");

  // 80MHz idle clock — saves ~35% vs 240MHz; Audio::begin() can bump it up
  setCpuFrequencyMhz(80);

  // I2C bus (SDA/SCL for TCA9554 + touch)
  Wire.begin(TOUCH_SDA_PIN, TOUCH_SCL_PIN);
  Wire.setClock(400000);

  // Display init (also inits TCA9554PWR, Touch, backlight via Display.h)
  Display::init();
  Touch::init();

  // Boot splash
  Display::showBoot();
  delay(1400);

  // Audio
  if (!Audio::begin()) {
    gLastError = "mic failed";
    enterState(State::ERROR);
    return;
  }
  Serial.println("[Boot] Audio ready");

  // IMU — for motion detection / lift-to-wake
  if (!IMU::begin()) {
    gLastError = "IMU failed";
    enterState(State::ERROR);
    return;
  }
  Serial.println("[Boot] IMU ready");

  // WiFi — show connecting briefly
  Display::showConnecting();
  gWiFiOK = Network::connect();
  if (gWiFiOK) Network::syncTime();
  Serial.printf("[Boot] WiFi: %s\n", gWiFiOK ? "OK" : "unavailable");

  // USB-CDC
  USB::begin();
  Serial.println("[Boot] USB CDC ready");

  enterState(State::SLEEPING);
  Serial.println("[Boot] Ready — sleeping, pick up to wake");
}

// ─── loop ─────────────────────────────────────────────────────────────────────
void loop() {
  uint32_t now    = millis();
  bool     tapped = Touch::isTapped();

  switch (gState) {

    // ── IDLE ──────────────────────────────────────────────────────────────────
    case State::IDLE: {
      uint32_t idleMs = now - gStateEnterMs;

      // Return to sleep after AWAKE_TIMEOUT_MS of no interaction
      if (idleMs > AWAKE_TIMEOUT_MS && !Audio::hasData()) {
        enterState(State::SLEEPING);
        break;
      }
      // Dim backlight after IDLE_DIM_AFTER_MS
      if (idleMs > IDLE_DIM_AFTER_MS) {
        Display::setBrightness(BACKLIGHT_DIM_PCT);
      }
      if (tapped) {
        Display::setBrightness(BACKLIGHT_ACTIVE_PCT);
        enterState(State::RECORDING);
      }
      // Reconnect check
      if (!gWiFiOK && Network::isConnected()) {
        gWiFiOK = true;
        Network::syncTime();
      }
      break;
    }

    // ── SLEEPING ──────────────────────────────────────────────────────────────
    case State::SLEEPING: {
      // Light sleep with periodic IMU polling for lift detection
      enterLightSleep();

      // After wakeup, check if lifted or tapped
      IMU::update();
      if (IMU::isLifted() || Touch::isTapped()) {
        // Device was lifted or tapped, wake up
        Serial.println("[Sleep] Wakeup: motion/tap detected");
        enterState(State::IDLE);
      }
      // Otherwise stay in SLEEPING and loop back to enter light sleep again
      break;
    }

    // ── RECORDING ─────────────────────────────────────────────────────────────
    case State::RECORDING:
      Audio::pump();

      // Update waveform ~10fps
      if (now - gLastWave > 100) {
        gLastWave = now;
        float lv = Audio::level() * 4.0f;
        if (lv > 1.0f) lv = 1.0f;
        gBars[gBarIdx] = lv;
        gBarIdx = (gBarIdx + 1) % NBARS;
        // Reorder bars so newest is at current bar position
        float ordered[NBARS];
        for (int i = 0; i < NBARS; i++)
          ordered[i] = gBars[(gBarIdx + i) % NBARS];
        Display::showRecording(Audio::elapsedSec(), ordered, NBARS);
      }

      if (tapped) enterState(State::UPLOADING);
      break;

    // ── UPLOADING ─────────────────────────────────────────────────────────────
    case State::UPLOADING: {
      if (!Audio::hasData()) {
        gLastError = "no data";
        enterState(State::ERROR);
        break;
      }
      bool ok = false;
      if (gWiFiOK || Network::connect()) {
        gWiFiOK = true;
        ok = Network::uploadDream(Audio::wavBuffer(), Audio::wavSize(), gTimestamp.c_str());
      }
      if (ok) {
        enterState(State::SUCCESS);
      } else if (USB::isConnected()) {
        Display::showUploading(true);
        struct timeval tv; gettimeofday(&tv, nullptr);
        USB::sendDream(Audio::wavBuffer(), Audio::wavSize(), (uint64_t)tv.tv_sec);
        enterState(State::SUCCESS);
      } else {
        enterState(State::USB_PENDING);
      }
      break;
    }

    // ── USB_PENDING ────────────────────────────────────────────────────────────
    case State::USB_PENDING:
      USB::poll();
      if (USB::isConnected() && Audio::hasData()) {
        Display::showUploading(true);
        struct timeval tv; gettimeofday(&tv, nullptr);
        USB::sendDream(Audio::wavBuffer(), Audio::wavSize(), (uint64_t)tv.tv_sec);
        enterState(State::SUCCESS);
      }
      if (Network::isConnected() && Audio::hasData()) {
        gWiFiOK = true;
        enterState(State::UPLOADING);
      }
      if (tapped) enterState(State::IDLE); // tap to discard + return to idle
      break;

    // ── SUCCESS ───────────────────────────────────────────────────────────────
    case State::SUCCESS:
      if (now - gStateEnterMs > SUCCESS_DISPLAY_MS) enterState(State::IDLE);
      break;

    // ── ERROR ─────────────────────────────────────────────────────────────────
    case State::ERROR:
      if (now - gStateEnterMs > ERROR_DISPLAY_MS || tapped) enterState(State::IDLE);
      break;

    default: break;
  }
}
