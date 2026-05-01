import { useState, useRef, useEffect } from 'react'

export default function DreamDetail({ dream, onUpdate }) {
  const [title, setTitle]           = useState(dream.title || '')
  const [transcript, setTranscript] = useState(dream.transcript || '')
  const [notes, setNotes]           = useState(dream.notes || '')
  const [saving, setSaving]         = useState(false)
  const [analyzing, setAnalyzing]   = useState(false)
  const audioRef = useRef(null)

  // Reset fields when dream changes
  useEffect(() => {
    setTitle(dream.title || '')
    setTranscript(dream.transcript || '')
    setNotes(dream.notes || '')
  }, [dream.id])

  const save = async () => {
    setSaving(true)
    if (transcript !== dream.transcript) setAnalyzing(true)
    await window.dc.dreams.update({ id: dream.id, title, transcript, notes })
    await onUpdate()
    setSaving(false)
    setAnalyzing(false)
  }

  const formatDateTime = (iso) => {
    if (!iso) return ''
    const d = new Date(iso)
    return d.toLocaleString('en-US', {
      weekday: 'long', year: 'numeric', month: 'long',
      day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false
    })
  }

  const formatDuration = (sec) => {
    if (!sec) return ''
    return `${Math.floor(sec / 60)}m ${sec % 60}s`
  }

  return (
    <div className="dream-detail">
      <div className="detail-header">
        <input
          className="dream-title-input"
          value={title}
          onChange={e => setTitle(e.target.value)}
          placeholder="untitled dream"
        />
        <div className="detail-meta">
          <span>{formatDateTime(dream.timestamp)}</span>
          {dream.duration_sec > 0 && <span>· {formatDuration(dream.duration_sec)}</span>}
          <span className={`source-badge ${dream.source}`}>{dream.source}</span>
        </div>
      </div>

      {/* Audio player */}
      {dream.wav_path && (
        <div className="audio-section">
          <audio
            ref={audioRef}
            src={`http://localhost:5765/api/audio/${dream.id}`}
            controls
            className="audio-player"
          />
          <span className="audio-label">original recording</span>
        </div>
      )}

      {/* Transcript */}
      <div className="field-group">
        <label className="field-label">transcript</label>
        <p className="field-hint">
          Type or paste what you remember from the dream. Analysis runs automatically when you save.
        </p>
        <textarea
          className="dream-textarea transcript"
          value={transcript}
          onChange={e => setTranscript(e.target.value)}
          placeholder="I was in a house I didn't recognize..."
          rows={8}
        />
      </div>

      {/* Notes */}
      <div className="field-group">
        <label className="field-label">notes</label>
        <textarea
          className="dream-textarea notes"
          value={notes}
          onChange={e => setNotes(e.target.value)}
          placeholder="Woke feeling... This reminds me of..."
          rows={4}
        />
      </div>

      <div className="detail-actions">
        <button
          className="btn-save"
          onClick={save}
          disabled={saving}
        >
          {saving ? (analyzing ? 'analyzing...' : 'saving...') : 'save + analyze'}
        </button>
      </div>
    </div>
  )
}
