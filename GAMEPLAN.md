# DreamCatcher — Gameplan

*Gentle Future / Board 4 — updated April 2026*

---

## The insight

The hardest, most valuable part of this project is the **analysis engine** — the symbol matching, Jungian archetypes, active imagination protocol, and knowledge graph. That's all done and it's good. The Waveshare hardware is a detail. So the fastest path to something real and testable is:

**Make the app work from any audio file first. Then bolt the hardware on.**

---

## Phase 1 — App works standalone (audio file drop-in)

Ship a version of the desktop app where you can simply drag any voice memo or audio file onto it. No hardware required.

What to build:
- **File drop zone** on the main screen — drag a `.m4a`, `.wav`, `.mp3`, `.ogg` in and it lands as a new dream
- **Browser-based recording** as a second input: hit record in the app itself (Web Audio API → WAV), same as if the device sent it. This is the fastest testing loop — record a dream description right in the app
- The analysis engine already works. You'd just need to wire the file intake to it

What you'd have: a Mac app that works today, with or without the Waveshare. You can start building your dream log, testing the symbol matching, tuning the knowledge graph — all before soldering anything.

**Effort: ~1–2 sessions**

---

## Phase 2 — Use your phone as the recording device

Rather than waiting for the Waveshare PCB or building a custom iOS app from scratch, use the **iOS Voice Memos app** as a temporary capture device. Two approaches:

### Option A — iCloud sync (zero code)
Voice Memos saves to iCloud. The desktop app watches `~/Library/Mobile Documents/com~apple~VoiceMemos/Recordings/` and auto-imports new `.m4a` files. Tap record on your phone, flip to the Mac — dream is already there.

### Option B — Simple iOS web app (lightweight)
A single-page web app at `http://dreamcatcher.local:5765` that uses the browser's `MediaRecorder` API to record audio, then POSTs a WAV to the same endpoint the ESP32 uses. Open it in Safari on your phone. No App Store, no React Native.

This gives you the full hardware-free workflow: phone captures, Mac analyzes. Both options work over the same WiFi your Mac and phone share.

**Effort: Option A = ~2 hours (file watcher). Option B = 1–2 sessions**

---

## Phase 3 — Waveshare firmware (current state)

The firmware is ready. What it needs:

1. **Flash and test** — Arduino IDE with correct board settings (see README). Upload to the Waveshare board, confirm display initializes, backlight comes on, touch registers taps
2. **Verify I2S mic** — `Audio::begin()` should print `[Audio] I2S mic ready` in Serial Monitor. Record a 5s clip, check that `Audio::wavSize()` returns a non-zero value
3. **WiFi pair** — Edit `Config.h` with your SSID/password. Device should find the app at `dreamcatcher.local:5765` via mDNS
4. **End-to-end test** — Tap → record → tap → see "syncing via WiFi" → dream appears in app

Known open items in firmware:
- Display driver integration needs a compile test — `LCD_addWindow()` takes `uint16_t*` and we're passing the PSRAM buffer, should be fine but needs verifying
- `I2S_MIC_PORT` constant still in Config.h but `ESP_I2S.h` API doesn't use port numbers — that line can be deleted once tested

**Effort: 1 session of flash + debug**

---

## Phase 4 — Mobile app (React Native)

Once the desktop app is solid, the mobile version is mostly a UI skin over the same server protocol. The ESP32 already talks to `dreamcatcher.local:5765` — the React Native app just needs to advertise that same endpoint via Bonjour/mDNS and receive the same multipart POST.

Stack recommendation: **Expo + React Native** — ships to iOS and Android from one codebase, has a `react-native-bonjour` equivalent, and the SQLite storage can mirror the desktop database schema exactly.

What's the same: server protocol, symbol/Jungian data files, analysis logic
What's different: UI components, local SQLite (expo-sqlite), mDNS advertisement (expo-mdns or native module)

**Effort: 3–4 sessions for a working alpha**

---

## Phase 5 — Custom PCB (screenless)

When the board is ready:
- Remove all Display.h / Touch.h code from firmware
- Single physical button wired to a GPIO (or keep the TCA9554 expander for the button + LED)
- Status LEDs: breathing white (idle), solid red (recording), pulsing amber (uploading), green flash (success)
- Battery management already in place — deep sleep, GPIO wakeup from button

---

## Recommended order

```
Phase 1: file drop + browser recording in app         ← start here
Phase 2A: iCloud Voice Memos watcher                  ← 2 hours, high ROI
Phase 2B: iOS web recorder at dreamcatcher.local      ← optional, cleaner UX
Phase 3: flash Waveshare, test end-to-end             ← hardware validation
Phase 4: React Native mobile app                      ← after desktop is solid
Phase 5: custom PCB / screenless mode                 ← final form
```

---

## On mobile + desktop: yes, same server

The architecture is already set up for this. The ESP32 talks to `dreamcatcher.local:5765`. The desktop app advertises that address. A mobile app running on the same WiFi would do the same — advertise the endpoint, ESP32 finds it automatically. The question is just which device is running the app. Long-term: mobile app on the phone, desktop app on the Mac, both sync to the same SQLite or a shared backend (iCloud/Cloudkit if staying Apple-only).

---

## Quick wins to do next session

1. Add file drop zone + browser mic to the Electron app (Phase 1)
2. Add iCloud Voice Memos watcher (Phase 2A — 2 hours)
3. Flash the Waveshare and do a serial monitor test
4. Add `d3` as a proper npm dependency (currently loaded via Skypack CDN — fine for dev, breaks in packaged Electron app)
