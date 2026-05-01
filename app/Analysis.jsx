import { useState, useEffect } from 'react'

export default function Analysis({ dreamId }) {
  const [analysis, setAnalysis] = useState(null)
  const [loading, setLoading]   = useState(true)
  const [open, setOpen]         = useState({})

  useEffect(() => {
    window.dc.dreams.get(dreamId).then(d => {
      setAnalysis(d?.analysis || null)
      setLoading(false)
    })
  }, [dreamId])

  const toggle = (key) => setOpen(o => ({ ...o, [key]: !o[key] }))

  if (loading) return <div className="analysis loading">analyzing...</div>
  if (!analysis) return null

  return (
    <div className="analysis">
      <h3 className="analysis-heading">interpretation</h3>

      {/* Symbols */}
      {analysis.symbols?.length > 0 && (
        <section className="analysis-section">
          <button className="section-toggle" onClick={() => toggle('symbols')}>
            <span>symbols ({analysis.symbols.length})</span>
            <span>{open.symbols ? '−' : '+'}</span>
          </button>
          {open.symbols && (
            <div className="section-body">
              {analysis.symbols.map((sym, i) => (
                <div key={i} className="symbol-card">
                  <div className="symbol-name">{sym.name}</div>
                  {sym.archetype && (
                    <div className="symbol-arch">{sym.archetype}</div>
                  )}
                  <p className="symbol-desc">{sym.description}</p>
                  <span className={`symbol-source ${sym.source}`}>{sym.source?.replace('_', ' ')}</span>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Archetypes */}
      {analysis.archetypes?.length > 0 && (
        <section className="analysis-section">
          <button className="section-toggle" onClick={() => toggle('archetypes')}>
            <span>archetypes</span>
            <span>{open.archetypes ? '−' : '+'}</span>
          </button>
          {open.archetypes && (
            <div className="section-body arch-list">
              {analysis.archetypes.map((a, i) => (
                <span key={i} className="arch-tag">{a}</span>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Themes */}
      {analysis.themes?.length > 0 && (
        <section className="analysis-section">
          <button className="section-toggle" onClick={() => toggle('themes')}>
            <span>themes</span>
            <span>{open.themes ? '−' : '+'}</span>
          </button>
          {open.themes && (
            <div className="section-body arch-list">
              {analysis.themes.map((t, i) => (
                <span key={i} className="theme-tag">{t}</span>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Jungian insights */}
      {analysis.jungian?.length > 0 && (
        <section className="analysis-section">
          <button className="section-toggle" onClick={() => toggle('jungian')}>
            <span>jungian reading</span>
            <span>{open.jungian ? '−' : '+'}</span>
          </button>
          {open.jungian && (
            <div className="section-body">
              {analysis.jungian.map((ins, i) => (
                <div key={i} className="insight-card">
                  <div className="insight-title">{ins.title}</div>
                  <p className="insight-body">{ins.body}</p>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Active imagination */}
      {analysis.activeImagination && (
        <section className="analysis-section">
          <button className="section-toggle" onClick={() => toggle('active')}>
            <span>active imagination</span>
            <span>{open.active ? '−' : '+'}</span>
          </button>
          {open.active && (
            <div className="section-body active-imagination">
              <p className="active-intro">Robert Johnson's four-step method applied to this dream:</p>
              <div className="active-step">
                <span className="step-num">1. invitation</span>
                <p>{analysis.activeImagination.step1_invitation}</p>
              </div>
              <div className="active-step">
                <span className="step-num">2. dialogue</span>
                <p>{analysis.activeImagination.step2_dialogue}</p>
              </div>
              <div className="active-step">
                <span className="step-num">3. ethics</span>
                <p>{analysis.activeImagination.step3_ethics}</p>
              </div>
              <div className="active-step">
                <span className="step-num">4. ritual</span>
                <p>{analysis.activeImagination.step4_ritual}</p>
              </div>
              {analysis.activeImagination.archetype_lens && (
                <div className="active-step lens">
                  <span className="step-num">lens</span>
                  <p>{analysis.activeImagination.archetype_lens}</p>
                </div>
              )}
            </div>
          )}
        </section>
      )}
    </div>
  )
}
