import { useMemo } from 'react'

function formatDuration(sec) {
  if (!sec) return ''
  const m = Math.floor(sec / 60)
  const s = sec % 60
  return m > 0 ? `${m}m ${s}s` : `${s}s`
}

function formatDate(iso) {
  if (!iso) return ''
  const d = new Date(iso)
  return d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })
}

function formatTime(iso) {
  if (!iso) return ''
  const d = new Date(iso)
  return d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: false })
}

export default function DreamList({ dreams, selectedId, onSelect }) {
  // Group by date
  const grouped = useMemo(() => {
    const groups = {}
    dreams.forEach(d => {
      const dateKey = formatDate(d.timestamp)
      if (!groups[dateKey]) groups[dateKey] = []
      groups[dateKey].push(d)
    })
    return groups
  }, [dreams])

  return (
    <aside className="dream-list">
      <div className="list-header">
        <span className="list-count">{dreams.length} dream{dreams.length !== 1 ? 's' : ''}</span>
      </div>

      <div className="list-scroll">
        {Object.entries(grouped).map(([date, group]) => (
          <div key={date} className="date-group">
            <div className="date-label">{date}</div>
            {group.map(dream => (
              <button
                key={dream.id}
                className={`dream-item ${selectedId === dream.id ? 'selected' : ''}`}
                onClick={() => onSelect(dream.id)}
              >
                <div className="dream-item-top">
                  <span className="dream-time">{formatTime(dream.timestamp)}</span>
                  <span className="dream-duration">{formatDuration(dream.duration_sec)}</span>
                </div>
                <div className="dream-title">
                  {dream.title || 'untitled dream'}
                </div>
                <div className="dream-meta-row">
                  {dream.has_analysis && <span className="tag">analyzed</span>}
                  {dream.transcript && <span className="tag">transcribed</span>}
                  <span className={`tag source-${dream.source}`}>{dream.source}</span>
                </div>
              </button>
            ))}
          </div>
        ))}

        {dreams.length === 0 && (
          <div className="list-empty">no dreams yet</div>
        )}
      </div>
    </aside>
  )
}
