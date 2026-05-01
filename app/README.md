# Dreamcatcher Companion App

Desktop/web application for dream data reception, storage, analysis, and knowledge graph generation.

## Project Structure

```
app/
├── src/
│   ├── main.py              # Application entry point
│   ├── device/              # ESP32 communication
│   │   ├── wifi_handler.py
│   │   └── usb_handler.py
│   ├── storage/             # Dream data storage
│   │   ├── database.py
│   │   └── models.py
│   ├── analysis/            # Dream analysis
│   │   ├── knowledge_graph.py
│   │   └── symbolic_analysis.py
│   └── ui/                  # User interface
│       └── dashboard.py
├── requirements.txt         # Python dependencies
├── setup.py                 # Package setup
└── tests/                   # Unit tests
```

## Features

- **Device Communication:** WiFi and USB-C connectivity with ESP32
- **Dream Storage:** SQLite/PostgreSQL database
- **Knowledge Graphs:** Generate conceptual graphs from dream data
- **Symbolic Analysis:** Analyze dream symbols and patterns
- **Dashboard:** View and manage dreams

## Development Setup

### Prerequisites
- Python 3.9+
- Virtual environment

### Installation

```bash
python -m venv venv
source venv/bin/activate  # On Windows: venv\Scripts\activate
pip install -r requirements.txt
```

### Running

```bash
python src/main.py
```

## Status

Ready for code upload.
