# DreamCatcher — Gentle Future, Board 4

A device that captures dreams at the moment of waking. Tap the screen to record, sync to your Mac, explore what the unconscious is saying.

---

## What's here

```
dreamcatcher/
├── firmware/                    ESP32 Arduino sketch
│   └── dreamcatcher-firmware/
│       ├── dreamcatcher-firmware.ino   main sketch + state machine
│       ├── Config.h                    all pins, WiFi, recording params
│       ├── TCA9554.h                   I2C GPIO expander (LCD/touch reset)
│       ├── Display.h                   UI states + touch reading
│       ├── Audio.h                     I2S recording to PSRAM
│       ├── Network.h                   WiFi + mDNS + HTTP upload
│       └── USB.h                       USB-CDC serial transfer
│
├── app/
│   └── dreamcatcher-app/        Electron + React desktop app
│       ├── electron.js           main process (HTTP server, USB, mDNS)
│       ├── server/
│       │   ├── httpServer.js     receives WiFi uploads from ESP32
│       │   ├── usbListener.js    receives USB-CDC uploads
│       │   ├── database.js       SQLite dream storage
│       │   └── analyzer.js       symbol matching + Jungian analysis
│       ├── src/
│       │   ├── App.jsx           layout: journal view + graph view
│       │   ├── DreamList.jsx     sidebar: all dreams by date
│       │   ├── DreamDetail.jsx   audio player + transcript + notes
│       │   ├── KnowledgeGraph.jsx  D3 force graph of symbols/archetypes
│       │   └── Analysis.jsx      symbols, archetypes, Jungian reading
│       └── data/
│           ├── symbols.json      175 symbols from Book of Symbols
│           ├── symbols.md        human-readable symbol reference
│           ├── jungian.json      262 sections from Inner Work
│           └── jungian.md        human-readable Jungian protocol
│
└── tools/                       (PDF extraction scripts)
```

---

## Hardware

**Waveshare ESP32-S3-Touch-LCD-1.46**
- Display: 1.46" round IPS, 412×412, SPD2010 driver (QSPI + I2C touch)
- MCU: ESP32-S3R8 (240MHz, 8MB PSRAM, 16MB Flash)
- Onboard: I2S mic, PCM5101 speaker, QMI8658 IMU, PCF85063 RTC, TF card
- USB-C for programming + CDC serial
- 3.7V LiPo battery header

---

## Firmware setup

### Arduino IDE settings
```
Board:            ESP32S3 Dev Module
Flash Size:       16MB
Partition Scheme: 16M Flash (3MB APP/9.9MB FATFS)
PSRAM:            OPI PSRAM
USB Mode:         USB-OTG (TinyUSB)
USB CDC On Boot:  Enabled
Upload Speed:     921600
```

### Display integration (critical first step)
The SPD2010 display uses Quad-SPI. Waveshare provides their Arduino library:

1. Download the demo from [Waveshare Wiki — ESP32-S3-Touch-LCD-1.46](https://www.waveshare.com/wiki/ESP32-S3-Touch-LCD-1.46B)
2. Copy their LCD driver files into the `dreamcatcher-firmware/` folder
3. In `Display.h`, replace each `// TODO:` comment with the matching library call
4. Functions needed: `LCD_Init()`, `LCD_Clear(color)`, `LCD_ShowString()`, `LCD_DrawCircle()`, `LCD_DrawFilledCircle()`, `LCD_DrawLine()`, `LCD_DrawFilledRectangle()`

### WiFi config
Edit `Config.h`:
```cpp
#define WIFI_SSID     "your_network"
#define WIFI_PASSWORD "your_password"
```

The firmware uses mDNS to auto-discover the app as `dreamcatcher.local`.

---

## App setup

```bash
cd app/dreamcatcher-app
npm install
npm start          # dev mode (Vite + Electron)
npm run package    # build distributable .app
```

### How it works
1. App advertises itself as `dreamcatcher.local:5765` via Bonjour
2. ESP32 finds it on the same WiFi and POSTs WAV files
3. USB-C: connect device, app detects it automatically and reads the framed binary stream
4. Dreams stored in `~/Library/Application Support/DreamCatcher/dreams.db`
5. Audio files in `~/Library/Application Support/DreamCatcher/audio/`

---

## Using the device

| Action | Result |
|--------|--------|
| Single tap | Start recording |
| Tap again | Stop + upload |
| Wait 3 min | Auto-stop |
| USB-C connected | Auto-sends queued dream |
| No WiFi | Shows "connect USB to sync" |

---

## Analysis engine

When you type a transcript and hit **save + analyze**:

1. Text matched against 175 symbols from *The Book of Symbols* (ARAS/Taschen)
2. Jungian archetypes detected (Shadow, Anima, Animus, Self, Persona, Trickster, Hero…)
3. Themes extracted (Transformation, Pursuit, Loss, Discovery…)
4. Interpretive insights generated from Johnson's *Inner Work* framework
5. Active Imagination prompt (Johnson's four-step method) applied to the dream
6. Knowledge graph updated with new symbol/archetype connections

---

## Roadmap

- [ ] Display: integrate Waveshare library, replace stubs
- [ ] Whisper transcription (auto speech-to-text on upload)
- [ ] Expand symbol database (full 800-page Book of Symbols extraction)
- [ ] SD card fallback: save WAV if upload fails completely
- [ ] Screenless mode: single button on custom PCB, LED status
- [ ] Companion iOS app (React Native, same server protocol)
- [ ] Export: PDF dream journal, GEDCOM-style symbol graph

---

## Reference

- [Waveshare ESP32-S3-Touch-LCD-1.46 Wiki](https://www.waveshare.com/wiki/ESP32-S3-Touch-LCD-1.46B)
- *The Book of Symbols* — ARAS / Taschen (2010)
- *Inner Work* — Robert A. Johnson (1986)
- Gentle Future — Board 4 PCB brief (Kashif, April 2026)
