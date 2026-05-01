/**
 * DreamCatcher Firmware — Config.h
 * Waveshare ESP32-S3-Touch-LCD-1.46 (SPD2010 display, PCM5101 speaker, onboard I2S mic)
 * Gentle Future — Board 4
 */

#pragma once

// ─── WiFi ───────────────────────────────────────────────────────────────────
#define WIFI_SSID          "your_wifi_ssid"
#define WIFI_PASSWORD      "your_wifi_password"
#define WIFI_TIMEOUT_MS    10000

// ─── App server (mDNS name or static IP fallback) ───────────────────────────
#define SERVER_MDNS_HOST   "dreamcatcher"        // resolves as dreamcatcher.local
#define SERVER_PORT        5765
#define SERVER_ENDPOINT    "/api/dreams"
#define SERVER_TIMEOUT_MS  15000

// ─── Recording ──────────────────────────────────────────────────────────────
#define AUDIO_SAMPLE_RATE  16000                 // Hz — good for voice
#define AUDIO_BITS         16                    // bit depth
#define AUDIO_CHANNELS     1                     // mono
#define AUDIO_MAX_SECONDS  180                   // 3 min max — fits in 8MB PSRAM
#define AUDIO_BUFFER_BYTES (AUDIO_SAMPLE_RATE * (AUDIO_BITS / 8) * AUDIO_MAX_SECONDS)

// ─── I2S Mic pins (onboard, Waveshare schematic) ─────────────────────────────
#define I2S_MIC_WS_PIN     2
#define I2S_MIC_SCK_PIN    15
#define I2S_MIC_SD_PIN     39
#define I2S_MIC_PORT       I2S_NUM_0

// ─── Speaker pins (PCM5101) ──────────────────────────────────────────────────
#define I2S_SPK_DIN_PIN    47
#define I2S_SPK_LRCK_PIN   38
#define I2S_SPK_BCK_PIN    48
#define I2S_SPK_PORT       I2S_NUM_1

// ─── Display / Touch (SPD2010 via QSPI + I2C) ───────────────────────────────
#define LCD_SDA0_PIN       46
#define LCD_SDA1_PIN       45
#define LCD_SDA2_PIN       42
#define LCD_SDA3_PIN       41
#define LCD_SCK_PIN        40
#define LCD_CS_PIN         21
#define LCD_TE_PIN         18
#define LCD_BL_PIN         5
#define LCD_WIDTH          412
#define LCD_HEIGHT         412

// Touch via I2C (SPD2010 touch interface)
#define TOUCH_SDA_PIN      11
#define TOUCH_SCL_PIN      10
#define TOUCH_INT_PIN      4
// TOUCH_RST is on TCA9554 EXIO1

// ─── I2C GPIO Expander (TCA9554PWR) ─────────────────────────────────────────
#define TCA9554_ADDR       0x20                  // default I2C addr (A0/A1/A2 = GND)
#define TCA9554_EXIO1      1                     // TP_RST
#define TCA9554_EXIO2      2                     // LCD_RST
#define TCA9554_EXIO3      3                     // SD_CS
#define TCA9554_EXIO4      4                     // IMU_INT2
#define TCA9554_EXIO5      5                     // IMU_INT1

// ─── SD Card pins (SPI) ──────────────────────────────────────────────────────
#define SD_MISO_PIN        16
#define SD_MOSI_PIN        17
#define SD_SCK_PIN         14
// SD_CS is on TCA9554 EXIO3

// ─── IMU (QMI8658 on shared I2C) ─────────────────────────────────────────────
#define IMU_I2C_ADDR       0x6A

// ─── RTC (PCF85063 on shared I2C) ────────────────────────────────────────────
#define RTC_INT_PIN        9

// ─── UI / Timing ─────────────────────────────────────────────────────────────
#define TAP_DEBOUNCE_MS    300
#define SUCCESS_DISPLAY_MS 2000
#define ERROR_DISPLAY_MS   3000
#define IDLE_DIM_AFTER_MS  20000                 // dim backlight after 20s idle
#define IDLE_SLEEP_AFTER_MS 120000               // deep sleep after 2 min idle (no pending dream)

// ─── Power management ────────────────────────────────────────────────────────
// The SPD2010 touch controller generates an interrupt on GPIO4 (via TCA9554).
// We configure this as the deep-sleep wakeup source so a tap wakes the device.
#define SLEEP_WAKEUP_PIN        4                // TOUCH_INT → GPIO4
#define SLEEP_WAKEUP_LEVEL      0                // active LOW (interrupt pulls low)
#define BACKLIGHT_DIM_PCT       12               // backlight % when dimmed
#define BACKLIGHT_ACTIVE_PCT    80               // backlight % when active

// ─── Colors (RGB565) ─────────────────────────────────────────────────────────
#define COLOR_BG           0x0008                // near-black
#define COLOR_ACCENT       0xF7BE                // warm gold
#define COLOR_RECORD       0xF800                // red
#define COLOR_SUCCESS      0x07E0                // green
#define COLOR_ERROR        0xF800                // red
#define COLOR_TEXT         0xFFFF                // white
#define COLOR_DIM          0x39C7                // grey

// ─── USB CDC ─────────────────────────────────────────────────────────────────
#define USB_MAGIC_BYTES    "DREAM"
#define USB_BAUD           921600

// ─── Device identity ─────────────────────────────────────────────────────────
#define FIRMWARE_VERSION   "0.2.0"
#define DEVICE_NAME        "DreamCatcher"
