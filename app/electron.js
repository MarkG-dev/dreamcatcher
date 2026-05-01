/**
 * DreamCatcher — Electron Main Process
 * Manages: HTTP server (WiFi), USB serial listener, SQLite DB, mDNS advertisement
 */

const { app, BrowserWindow, ipcMain, dialog } = require('electron')
const path = require('path')
const { httpServer, startHttpServer } = require('./server/httpServer')
const { startUsbListener } = require('./server/usbListener')
const { db, initDb } = require('./server/database')
const { analyzeDream } = require('./server/analyzer')

const isDev = process.env.NODE_ENV === 'development'
const PORT  = 5765

let mainWindow

// ─── Create window ────────────────────────────────────────────────────────────
function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 900,
    minHeight: 600,
    titleBarStyle: 'hiddenInset',
    backgroundColor: '#0a0a0a',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false
    }
  })

  if (isDev) {
    mainWindow.loadURL('http://localhost:3000')
    mainWindow.webContents.openDevTools()
  } else {
    mainWindow.loadFile(path.join(__dirname, 'dist', 'index.html'))
  }

  mainWindow.on('closed', () => { mainWindow = null })
}

// ─── Push new dream to renderer ───────────────────────────────────────────────
function notifyNewDream(dream) {
  if (mainWindow) {
    mainWindow.webContents.send('dream:new', dream)
  }
}

// ─── IPC handlers ────────────────────────────────────────────────────────────
ipcMain.handle('dreams:list', async () => {
  return db.prepare(`
    SELECT id, timestamp, duration_sec, title, transcript, source,
           created_at, analysis_json IS NOT NULL as has_analysis
    FROM dreams
    ORDER BY timestamp DESC
  `).all()
})

ipcMain.handle('dreams:get', async (_, id) => {
  const dream = db.prepare('SELECT * FROM dreams WHERE id = ?').get(id)
  if (!dream) return null
  if (dream.analysis_json) dream.analysis = JSON.parse(dream.analysis_json)
  return dream
})

ipcMain.handle('dreams:update', async (_, { id, title, transcript, notes }) => {
  db.prepare(`
    UPDATE dreams SET title = ?, transcript = ?, notes = ?,
                      updated_at = datetime('now')
    WHERE id = ?
  `).run(title, transcript, notes, id)
  // Re-analyze if transcript changed
  if (transcript) {
    const dream = db.prepare('SELECT * FROM dreams WHERE id = ?').get(id)
    const analysis = await analyzeDream(dream)
    db.prepare('UPDATE dreams SET analysis_json = ? WHERE id = ?')
      .run(JSON.stringify(analysis), id)
    dream.analysis = analysis
    return dream
  }
  return db.prepare('SELECT * FROM dreams WHERE id = ?').get(id)
})

ipcMain.handle('dreams:delete', async (_, id) => {
  db.prepare('DELETE FROM dreams WHERE id = ?').run(id)
  return { ok: true }
})

ipcMain.handle('graph:data', async () => {
  // Build knowledge graph data: nodes + edges
  const dreams = db.prepare('SELECT id, title, timestamp, analysis_json FROM dreams').all()
  const nodes = []
  const edges = []
  const symbolMap = {}  // symbol name → node id

  nodes.push({ id: 'root', type: 'root', label: 'dreams', x: 0, y: 0 })

  dreams.forEach((d) => {
    const dreamnodeId = `dream-${d.id}`
    nodes.push({
      id: dreamnodeId,
      type: 'dream',
      label: d.title || `Dream ${d.id}`,
      timestamp: d.timestamp
    })
    edges.push({ source: 'root', target: dreamnodeId, strength: 0.3 })

    if (!d.analysis_json) return
    const analysis = JSON.parse(d.analysis_json)

    // Symbol nodes
    ;(analysis.symbols || []).forEach((sym) => {
      const symId = `sym-${sym.name.toLowerCase().replace(/\s+/g, '-')}`
      if (!symbolMap[symId]) {
        symbolMap[symId] = true
        nodes.push({ id: symId, type: 'symbol', label: sym.name, archetype: sym.archetype })
      }
      edges.push({ source: dreamnodeId, target: symId, strength: sym.relevance || 0.5 })
    })

    // Archetype nodes
    ;(analysis.archetypes || []).forEach((arch) => {
      const archId = `arch-${arch.toLowerCase().replace(/\s+/g, '-')}`
      if (!symbolMap[archId]) {
        symbolMap[archId] = true
        nodes.push({ id: archId, type: 'archetype', label: arch })
      }
      edges.push({ source: dreamnodeId, target: archId, strength: 0.7 })
    })
  })

  return { nodes, edges }
})

ipcMain.handle('device:status', async () => {
  const { SerialPort } = require('serialport')
  try {
    const ports = await SerialPort.list()
    const dreamPort = ports.find(p =>
      p.manufacturer?.includes('Espressif') ||
      p.vendorId === '303a'  // Espressif USB VID
    )
    return { connected: !!dreamPort, port: dreamPort?.path || null }
  } catch {
    return { connected: false, port: null }
  }
})

ipcMain.handle('audio:getPath', async (_, dreamId) => {
  const dream = db.prepare('SELECT wav_path FROM dreams WHERE id = ?').get(dreamId)
  return dream?.wav_path || null
})

// ─── App lifecycle ────────────────────────────────────────────────────────────
app.whenReady().then(async () => {
  initDb()

  // Start HTTP server for ESP32 WiFi uploads
  const server = await startHttpServer(PORT, notifyNewDream)
  console.log(`[Main] HTTP server on port ${PORT}`)

  // Advertise via Bonjour/mDNS so ESP32 can find us
  try {
    const { Bonjour } = require('bonjour-service')
    const bonjour = new Bonjour()
    bonjour.publish({ name: 'dreamcatcher', type: 'http', port: PORT })
    console.log('[Main] mDNS: dreamcatcher.local advertised')
  } catch (e) {
    console.warn('[Main] mDNS failed:', e.message)
  }

  // Start USB serial listener
  startUsbListener(notifyNewDream)
  console.log('[Main] USB listener started')

  createWindow()
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})

app.on('activate', () => {
  if (mainWindow === null) createWindow()
})
