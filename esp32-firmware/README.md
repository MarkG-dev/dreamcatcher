# ESP32 Dreamcatcher Firmware

Firmware for the ESP32-based dreamcatcher device with 1.46" Waveshare display.

## Project Structure

```
esp32-firmware/
├── src/              # Source code
│   ├── main.cpp
│   ├── display/      # Waveshare display driver
│   ├── wifi/         # WiFi connectivity
│   ├── usb/          # USB-C communication
│   └── dream_record/ # Dream recording logic
├── include/          # Header files
├── platformio.ini    # PlatformIO configuration
├── lib/              # Library dependencies
└── data/             # SPIFFS filesystem data
```

## Development Setup

### Prerequisites
- [PlatformIO](https://platformio.org/) or Arduino IDE
- ESP32 development board
- 1.46" Waveshare display module
- USB-C cable

### Build & Upload

```bash
# Using PlatformIO
pio run
pio run --target upload

# Or with Arduino IDE
```

## Configuration

See `platformio.ini` for hardware and build configuration.

## Features

- Display UI for dream recording
- WiFi connectivity
- USB-C communication
- Data persistence

## Status

Ready for code upload.
