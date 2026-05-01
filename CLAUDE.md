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
├── hardware/           # Physical hardware design
│   ├── 3d-design/      # Blender 3D models
│   │   ├── blender/    # .blend project files
│   │   ├── exports/    # STL and GLTF exports
│   │   └── specs/      # Component dimensions and specs
│   └── README.md       # Hardware design workflow
└── docs/               # Documentation
```

## Development Branches

- Firmware/App: `claude/dreamcatcher-esp32-app-ubh8G`
- Hardware/Blender: `claude/setup-blender-workflow-GRztF`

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

### For Hardware Design (Blender)
1. Open `hardware/3d-design/blender/dreamcatcher-shell.blend` in Blender 3.0+
2. Reference component dimensions from `hardware/specs/components.md`
3. Design shell with moon-shaped cutout for Waveshare display access
4. Export to STL for 3D printing: File → Export As → dreamcatcher-shell.stl
5. Export to GLTF for visualization: File → Export As → dreamcatcher-shell.gltf

## Key Features to Implement

### Hardware Design
- Flat bedside table enclosure for Waveshare 1.46" display
- Moon-shaped cutout for touch screen access
- Component mounting (ESP32, battery, USB-C)
- Non-slip base for table stability
- 3D printable design (Blender → STL export)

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
