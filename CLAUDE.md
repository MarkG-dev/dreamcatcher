# Dreamcatcher Project Guide

## Overview

Dreamcatcher is a wearable dream recording and analysis system with two main components:

1. **ESP32 Firmware** - Records dreams on a portable device with Waveshare 1.46" display
2. **Companion App** - Receives data via WiFi/USB-C, stores dreams, generates knowledge graphs, performs symbolic analysis

## Project Structure

```
dreamcatcher/
├── esp32-firmware/     # ESP32 device firmware
│   ├── src/            # Source code (.cpp)
│   ├── include/        # Header files (.h)
│   ├── lib/            # Dependencies
│   ├── data/           # SPIFFS filesystem data
│   └── platformio.ini  # Build configuration
├── app/                # Python companion application
│   ├── src/
│   │   ├── device/     # WiFi/USB communication
│   │   ├── storage/    # Database models and queries
│   │   ├── analysis/   # Knowledge graphs, symbolic analysis
│   │   └── ui/         # Dashboard/interface
│   ├── tests/          # Unit tests
│   └── requirements.txt
└── docs/               # Documentation
```

## Development Branch

All work should be done on: `claude/dreamcatcher-esp32-app-ubh8G`

## Getting Started

### For ESP32 Firmware
1. Upload code to `esp32-firmware/src/` and header files to `esp32-firmware/include/`
2. Update `esp32-firmware/platformio.ini` with library dependencies
3. Use PlatformIO to build and upload

### For Python App
1. Upload code to `app/src/`
2. Update `app/requirements.txt` with any additional dependencies
3. Install dependencies: `pip install -r app/requirements.txt`
4. Run: `python app/src/main.py`

## Key Features to Implement

### ESP32 Firmware
- Display initialization and UI on Waveshare 1.46"
- WiFi connection and MQTT/HTTP communication
- USB-C data transmission
- Dream data buffering and transmission
- Power management

### Companion App
- Listen for incoming dream data (WiFi and USB)
- Store dreams with metadata (timestamp, device info)
- Build knowledge graphs from dream content
- Symbolic analysis (pattern recognition, theme extraction)
- Web dashboard for visualization

## Testing & Validation

- ESP32: Upload test sketches via USB-C
- App: Run unit tests with `pytest tests/`
- Integration: Test WiFi/USB communication between device and app

## Git Workflow

All commits should be made to the development branch with clear, descriptive messages describing what was implemented.
