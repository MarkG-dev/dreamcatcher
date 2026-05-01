import { useState, useEffect, useCallback } from 'react'
import DreamList from './components/DreamList'
import DreamDetail from './components/DreamDetail'
import KnowledgeGraph from './components/KnowledgeGraph'
import Analysis from './components/Analysis'
import './styles/app.css'

export default function App() {
  const [view, setView] = useState('journal')        // journal | graph
  const [dreams, setDreams] = useState([])
  const [selectedId, setSelectedId] = useState(null)
  const [deviceConnected, setDeviceConnected] = useState(false)
  const [newDreamFlash, setNewDreamFlash] = useState(false)

  const loadDreams = useCallback(async () => {
    const list = await window.dc.dreams.list()
    setDreams(list)
  }, [])

  useEffect(() => {
    loadDreams()

    // Poll device status
    const pollDevice = setInterval(async () => {
      const s = await window.dc.device.status()
      setDeviceConnected(s.connected)
    }, 8000)

    // Listen for new dreams pushed from main process
    window.dc.on('dream:new', (dream) => {
      loadDreams()
      setNewDreamFlash(true)
      setTimeout(() => setNewDreamFlash(false), 3000)
    })

    return () => {
      clearInterval(pollDevice)
      window.dc.off('dream:new')
    }
  }, [loadDreams])

  const selectedDream = dreams.find(d => d.id === selectedId) || null

  return (
    <div className="app">
      {/* Title bar drag region */}
      <div className="titlebar">
        <div className="titlebar-drag" />
        <nav className="nav">
          <button
            className={`nav-btn ${view === 'journal' ? 'active' : ''}`}
            onClick={() => setView('journal')}
          >
            journal
          </button>
          <button
            className={`nav-btn ${view === 'graph' ? 'active' : ''}`}
            onClick={() => setView('graph')}
          >
            graph
          </button>
        </nav>
        <div className="device-indicator">
          <span className={`dot ${deviceConnected ? 'connected' : ''}`} />
          <span className="device-label">
            {deviceConnected ? 'device' : 'no device'}
          </span>
        </div>
      </div>

      {/* New dream flash */}
      {newDreamFlash && (
        <div className="new-dream-banner">
          ◉ new dream received
        </div>
      )}

      {/* Main content */}
      <div className="content">
        {view === 'journal' ? (
          <>
            <DreamList
              dreams={dreams}
              selectedId={selectedId}
              onSelect={setSelectedId}
            />
            <div className="detail-panel">
              {selectedDream ? (
                <>
                  <DreamDetail
                    dream={selectedDream}
                    onUpdate={loadDreams}
                  />
                  {selectedDream.has_analysis && (
                    <Analysis dreamId={selectedDream.id} />
                  )}
                </>
              ) : (
                <div className="empty-state">
                  <p className="empty-title">gentle future</p>
                  <p className="empty-sub">
                    {dreams.length === 0
                      ? 'tap the device screen to begin recording'
                      : 'select a dream to explore it'}
                  </p>
                </div>
              )}
            </div>
          </>
        ) : (
          <KnowledgeGraph onSelectDream={(id) => {
            setView('journal')
            setSelectedId(id)
          }} />
        )}
      </div>
    </div>
  )
}
