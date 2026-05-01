# Dreamcatcher

A wearable dream recording and analysis system combining ESP32 hardware with AI-powered knowledge graph and symbolic analysis.

## Project Structure

### `/esp32-firmware`
ESP32 software for the 1.46" Waveshare display device. Currently uses the display as a button interface for dream recording.

**Features:**
- Dream recording UI on Waveshare display
- WiFi connectivity for data transmission
- USB-C support
- Data synchronization with companion app

### `/app`
Companion application that receives dream data via WiFi or USB-C, stores dreams, and performs analysis.

**Features:**
- Dream storage and management
- Conceptual knowledge graph generation
- Symbolic analysis
- Data sync with ESP32 device

### `/docs`
Project documentation and specifications.

## Development Setup

See individual component README files:
- `esp32-firmware/README.md` - ESP32 setup and build instructions
- `app/README.md` - App setup and development guide

## Hardware

- **Device:** ESP32
- **Display:** 1.46" Waveshare (initially used as button interface)
- **Connectivity:** WiFi, USB-C

## License

TBD
