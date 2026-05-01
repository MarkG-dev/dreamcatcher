/**
 * httpServer.js — Express server receiving WAV uploads from ESP32 over WiFi
 * POST /api/dreams  → multipart/form-data { audio: WAV, timestamp, device_id }
 * GET  /api/dreams  → list all (for debugging)
 * GET  /api/health  → 200 OK
 */

const express = require('express')
const multer  = require('multer')
const cors    = require('cors')
const path    = require('path')
const fs      = require('fs')
const { v4: uuid } = require('uuid')
const { db, getWavPath, WAV_DIR } = require('./database')
const { analyzeDream } = require('./analyzer')

const app    = express()
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 50 * 1024 * 1024 } })

app.use(cors())
app.use(express.json())

// ─── Health check ─────────────────────────────────────────────────────────────
app.get('/api/health', (_, res) => {
  res.json({ status: 'ok', service: 'DreamCatcher', version: '0.1.0' })
})

// ─── Receive dream from ESP32 ─────────────────────────────────────────────────
app.post('/api/dreams', upload.single('audio'), async (req, res) => {
  try {
    const { timestamp, device_id } = req.body
    const wavBuffer = req.file?.buffer

    if (!wavBuffer || wavBuffer.length < 44) {
      return res.status(400).json({ error: 'No audio data' })
    }

    // Basic WAV validation
    const magic = wavBuffer.slice(0, 4).toString('ascii')
    if (magic !== 'RIFF') {
      return res.status(400).json({ error: 'Invalid WAV format' })
    }

    // Duration from WAV header
    const dataSize   = wavBuffer.readUInt32LE(40)
    const sampleRate = wavBuffer.readUInt32LE(24)
    const bitsPS     = wavBuffer.readUInt16LE(34)
    const channels   = wavBuffer.readUInt16LE(22)
    const durationSec = Math.round(dataSize / (sampleRate * channels * (bitsPS / 8)))

    // Insert dream record
    const info = db.prepare(`
      INSERT INTO dreams (device_id, timestamp, duration_sec, source)
      VALUES (?, ?, ?, 'wifi')
    `).run(device_id || 'unknown', timestamp || new Date().toISOString(), durationSec)

    const dreamId  = info.lastInsertRowid
    const wavPath  = getWavPath(dreamId, timestamp || new Date().toISOString())

    // Save WAV file
    fs.writeFileSync(wavPath, wavBuffer)
    db.prepare('UPDATE dreams SET wav_path = ? WHERE id = ?').run(wavPath, dreamId)

    // Auto-generate title
    const dt = new Date(timestamp || Date.now())
    const hours = dt.getHours()
    const timeLabel = hours < 6 ? 'Night' : hours < 12 ? 'Morning' : 'Afternoon'
    const title = `${timeLabel} Dream — ${dt.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`
    db.prepare('UPDATE dreams SET title = ? WHERE id = ?').run(title, dreamId)

    // Fetch complete dream record
    const dream = db.prepare('SELECT * FROM dreams WHERE id = ?').get(dreamId)

    console.log(`[HTTP] Dream received: id=${dreamId} dur=${durationSec}s from=${device_id}`)

    res.status(201).json({
      id: dreamId,
      message: 'Dream received',
      duration_sec: durationSec
    })

    // Notify renderer
    if (global._notifyNewDream) global._notifyNewDream(dream)

    // Background: run analysis if transcript exists
    // (transcript comes from manual entry or Whisper — not available at upload time)

  } catch (err) {
    console.error('[HTTP] Upload error:', err)
    res.status(500).json({ error: err.message })
  }
})

// ─── Get all dreams (debug endpoint) ─────────────────────────────────────────
app.get('/api/dreams', (_, res) => {
  const dreams = db.prepare('SELECT id, timestamp, title, duration_sec FROM dreams ORDER BY timestamp DESC').all()
  res.json(dreams)
})

// ─── Serve audio files ────────────────────────────────────────────────────────
app.get('/api/audio/:id', (req, res) => {
  const dream = db.prepare('SELECT wav_path FROM dreams WHERE id = ?').get(req.params.id)
  if (!dream?.wav_path || !fs.existsSync(dream.wav_path)) {
    return res.status(404).json({ error: 'Audio not found' })
  }
  res.setHeader('Content-Type', 'audio/wav')
  res.setHeader('Accept-Ranges', 'bytes')
  res.sendFile(dream.wav_path)
})

// ─── Start server ─────────────────────────────────────────────────────────────
function startHttpServer(port, notifyFn) {
  global._notifyNewDream = notifyFn
  return new Promise((resolve) => {
    const server = app.listen(port, '0.0.0.0', () => {
      console.log(`[HTTP] Listening on 0.0.0.0:${port}`)
      resolve(server)
    })
  })
}

module.exports = { httpServer: app, startHttpServer }
