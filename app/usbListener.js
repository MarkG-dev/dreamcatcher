/**
 * usbListener.js — Receive dreams from ESP32 via USB-C serial
 * Frame: [DREAM\x00][8B timestamp uint64][4B WAV length][WAV bytes][2B CRC16]
 */

const { SerialPort } = require('serialport')
const fs = require('fs')
const { db, getWavPath } = require('./database')

const MAGIC = Buffer.from('DREAM\x00')
const HEADER_LEN = 6 + 8 + 4  // magic + timestamp + length

function crc16(buf) {
  let crc = 0xFFFF
  for (let i = 0; i < buf.length; i++) {
    crc ^= buf[i] << 8
    for (let b = 0; b < 8; b++) {
      if (crc & 0x8000) crc = (crc << 1) ^ 0x1021
      else              crc <<= 1
      crc &= 0xFFFF
    }
  }
  return crc
}

function findEspressifPort(ports) {
  return ports.find(p =>
    p.manufacturer?.toLowerCase().includes('espressif') ||
    p.vendorId === '303a' ||
    p.vendorId === '10c4'  // CP2102
  )
}

let activePort = null

async function startUsbListener(notifyFn) {
  // Poll for device every 5 seconds
  setInterval(async () => {
    if (activePort?.isOpen) return

    try {
      const ports = await SerialPort.list()
      const target = findEspressifPort(ports)
      if (!target) return

      console.log(`[USB] Device found: ${target.path}`)
      connectToPort(target.path, notifyFn)
    } catch (e) {
      // silently ignore
    }
  }, 5000)
}

function connectToPort(portPath, notifyFn) {
  activePort = new SerialPort({
    path: portPath,
    baudRate: 921600,
    autoOpen: true
  })

  let buf = Buffer.alloc(0)
  let state = 'SEEK_MAGIC'
  let wavLen = 0
  let timestamp = 0n

  activePort.on('data', (chunk) => {
    buf = Buffer.concat([buf, chunk])

    while (true) {
      if (state === 'SEEK_MAGIC') {
        const idx = buf.indexOf(MAGIC)
        if (idx === -1) {
          // Keep last 5 bytes in case magic straddles chunks
          buf = buf.slice(Math.max(0, buf.length - 5))
          break
        }
        buf = buf.slice(idx + MAGIC.length)
        state = 'READ_HEADER'
      }

      if (state === 'READ_HEADER') {
        if (buf.length < 12) break  // need 8B timestamp + 4B length
        timestamp = buf.readBigUInt64LE(0)
        wavLen    = buf.readUInt32LE(8)
        buf       = buf.slice(12)
        state     = 'READ_DATA'
        console.log(`[USB] Incoming dream: ${wavLen} bytes, ts=${timestamp}`)
      }

      if (state === 'READ_DATA') {
        if (buf.length < wavLen + 2) break  // need wav + 2B CRC
        const wavData = buf.slice(0, wavLen)
        const crcRecv = buf.readUInt16LE(wavLen)
        buf = buf.slice(wavLen + 2)
        state = 'SEEK_MAGIC'

        const crcCalc = crc16(wavData)
        if (crcCalc !== crcRecv) {
          console.error(`[USB] CRC mismatch: got ${crcRecv}, expected ${crcCalc}`)
          continue
        }

        // Save dream
        const isoTime = new Date(Number(timestamp) * 1000).toISOString()
        const hours = new Date(Number(timestamp) * 1000).getHours()
        const label = hours < 6 ? 'Night' : hours < 12 ? 'Morning' : 'Afternoon'
        const title = `${label} Dream — ${new Date(Number(timestamp) * 1000).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`

        // Duration from WAV header
        const sampleRate = wavData.readUInt32LE(24)
        const bitsPS     = wavData.readUInt16LE(34)
        const channels   = wavData.readUInt16LE(22)
        const dataSize   = wavData.readUInt32LE(40)
        const durationSec = Math.round(dataSize / (sampleRate * channels * (bitsPS / 8)))

        const info = db.prepare(`
          INSERT INTO dreams (device_id, timestamp, duration_sec, title, source)
          VALUES ('usb', ?, ?, ?, 'usb')
        `).run(isoTime, durationSec, title)

        const dreamId = info.lastInsertRowid
        const wavPath = getWavPath(dreamId, isoTime)
        fs.writeFileSync(wavPath, wavData)
        db.prepare('UPDATE dreams SET wav_path = ? WHERE id = ?').run(wavPath, dreamId)

        const dream = db.prepare('SELECT * FROM dreams WHERE id = ?').get(dreamId)
        console.log(`[USB] Dream saved: id=${dreamId}`)

        // Send ACK back to device
        activePort.write(Buffer.from([0x41])) // 'A'

        if (notifyFn) notifyFn(dream)
      }
    }
  })

  activePort.on('error', (e) => {
    console.error('[USB] Serial error:', e.message)
    activePort = null
  })

  activePort.on('close', () => {
    console.log('[USB] Port closed')
    activePort = null
  })
}

module.exports = { startUsbListener }
