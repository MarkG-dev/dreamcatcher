/**
 * database.js — SQLite via better-sqlite3
 * Stores dreams, analysis, and symbol connections
 */

const path = require('path')
const { app } = require('electron')
const Database = require('better-sqlite3')

const DB_PATH = path.join(app.getPath('userData'), 'dreams.db')
const WAV_DIR = path.join(app.getPath('userData'), 'audio')

const fs = require('fs')
if (!fs.existsSync(WAV_DIR)) fs.mkdirSync(WAV_DIR, { recursive: true })

let db

function initDb() {
  db = new Database(DB_PATH)
  db.pragma('journal_mode = WAL')
  db.pragma('foreign_keys = ON')

  db.exec(`
    CREATE TABLE IF NOT EXISTS dreams (
      id           INTEGER PRIMARY KEY AUTOINCREMENT,
      device_id    TEXT,
      timestamp    TEXT NOT NULL,          -- ISO 8601, dream capture time
      duration_sec INTEGER DEFAULT 0,
      title        TEXT,                   -- user-edited title
      transcript   TEXT,                   -- speech-to-text or user-typed
      notes        TEXT,                   -- freeform journal notes
      wav_path     TEXT,                   -- absolute path to WAV file
      analysis_json TEXT,                  -- JSON: { symbols, archetypes, themes, jungian }
      source       TEXT DEFAULT 'wifi',    -- 'wifi' | 'usb'
      created_at   TEXT DEFAULT (datetime('now')),
      updated_at   TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS symbols (
      id          INTEGER PRIMARY KEY AUTOINCREMENT,
      name        TEXT NOT NULL UNIQUE,
      description TEXT,
      archetype   TEXT,
      themes      TEXT,                    -- JSON array
      source      TEXT DEFAULT 'book_of_symbols'
    );

    CREATE INDEX IF NOT EXISTS idx_dreams_timestamp ON dreams(timestamp DESC);
    CREATE INDEX IF NOT EXISTS idx_symbols_name ON symbols(name);
  `)

  console.log('[DB] Initialized:', DB_PATH)
  return db
}

function getWavPath(dreamId, timestamp) {
  const safe = timestamp.replace(/[:/]/g, '-').replace('T', '_').slice(0, 19)
  return path.join(WAV_DIR, `dream_${dreamId}_${safe}.wav`)
}

module.exports = { get db() { return db }, initDb, getWavPath, WAV_DIR }
