import { useEffect, useRef, useState } from 'react'
import * as d3 from 'd3'

const NODE_COLORS = {
  root:      '#2a2a2a',
  dream:     '#1a3a5c',
  symbol:    '#5c3d00',
  archetype: '#3d1a5c',
  theme:     '#1a4a2a'
}

const NODE_RADII = {
  root:      24,
  dream:     18,
  symbol:    12,
  archetype: 16,
  theme:     10
}

export default function KnowledgeGraph({ onSelectDream }) {
  const svgRef   = useRef(null)
  const simRef   = useRef(null)
  const [loading, setLoading] = useState(true)
  const [stats, setStats]    = useState({ nodes: 0, edges: 0 })
  const [tooltip, setTooltip] = useState(null)

  useEffect(() => {
    const loadAndRender = async () => {
      const { nodes, edges } = await window.dc.graph.data()
      setStats({ nodes: nodes.length, edges: edges.length })
      setLoading(false)

      if (nodes.length < 2) return

      const svg   = d3.select(svgRef.current)
      const W     = svgRef.current.clientWidth
      const H     = svgRef.current.clientHeight

      svg.selectAll('*').remove()

      // Zoom container
      const g = svg.append('g')
      svg.call(d3.zoom()
        .scaleExtent([0.2, 4])
        .on('zoom', (e) => g.attr('transform', e.transform))
      )

      // Defs: glow filter
      const defs = svg.append('defs')
      const filter = defs.append('filter').attr('id', 'glow')
      filter.append('feGaussianBlur').attr('stdDeviation', '3').attr('result', 'coloredBlur')
      const feMerge = filter.append('feMerge')
      feMerge.append('feMergeNode').attr('in', 'coloredBlur')
      feMerge.append('feMergeNode').attr('in', 'SourceGraphic')

      // Force simulation
      simRef.current = d3.forceSimulation(nodes)
        .force('link', d3.forceLink(edges)
          .id(d => d.id)
          .distance(d => 100 / (d.strength || 0.5))
          .strength(d => d.strength || 0.5)
        )
        .force('charge', d3.forceManyBody().strength(-200))
        .force('center', d3.forceCenter(W / 2, H / 2))
        .force('collision', d3.forceCollide(d => (NODE_RADII[d.type] || 12) + 6))

      // Edges
      const link = g.append('g').attr('class', 'links')
        .selectAll('line')
        .data(edges)
        .join('line')
        .attr('stroke', '#333')
        .attr('stroke-width', d => (d.strength || 0.5) * 1.5)
        .attr('stroke-opacity', 0.6)

      // Nodes
      const node = g.append('g').attr('class', 'nodes')
        .selectAll('g')
        .data(nodes)
        .join('g')
        .attr('cursor', 'pointer')
        .call(d3.drag()
          .on('start', (event, d) => {
            if (!event.active) simRef.current.alphaTarget(0.3).restart()
            d.fx = d.x; d.fy = d.y
          })
          .on('drag', (event, d) => { d.fx = event.x; d.fy = event.y })
          .on('end', (event, d) => {
            if (!event.active) simRef.current.alphaTarget(0)
            d.fx = null; d.fy = null
          })
        )
        .on('click', (event, d) => {
          if (d.type === 'dream') {
            const id = parseInt(d.id.replace('dream-', ''))
            onSelectDream(id)
          }
        })
        .on('mouseenter', (event, d) => {
          setTooltip({ x: event.clientX, y: event.clientY, node: d })
        })
        .on('mouseleave', () => setTooltip(null))

      // Circle
      node.append('circle')
        .attr('r', d => NODE_RADII[d.type] || 12)
        .attr('fill', d => NODE_COLORS[d.type] || '#333')
        .attr('stroke', d => d.type === 'dream' ? '#4a90d9' : d.type === 'symbol' ? '#d4a017' : '#666')
        .attr('stroke-width', d => d.type === 'dream' ? 2 : 1)
        .attr('filter', d => d.type !== 'root' ? 'url(#glow)' : null)

      // Label
      node.append('text')
        .attr('dy', d => (NODE_RADII[d.type] || 12) + 14)
        .attr('text-anchor', 'middle')
        .attr('font-size', d => d.type === 'dream' ? 11 : 9)
        .attr('fill', '#aaa')
        .text(d => d.label?.slice(0, 20) || '')

      // Tick
      simRef.current.on('tick', () => {
        link
          .attr('x1', d => d.source.x)
          .attr('y1', d => d.source.y)
          .attr('x2', d => d.target.x)
          .attr('y2', d => d.target.y)
        node.attr('transform', d => `translate(${d.x},${d.y})`)
      })
    }

    loadAndRender()

    return () => {
      if (simRef.current) simRef.current.stop()
    }
  }, [onSelectDream])

  return (
    <div className="graph-container">
      <div className="graph-header">
        <span className="graph-title">dream graph</span>
        <div className="graph-legend">
          <span className="legend-item"><span className="legend-dot dream" />dream</span>
          <span className="legend-item"><span className="legend-dot symbol" />symbol</span>
          <span className="legend-item"><span className="legend-dot archetype" />archetype</span>
        </div>
        {!loading && (
          <span className="graph-stats">{stats.nodes} nodes · {stats.edges} connections</span>
        )}
      </div>

      {loading ? (
        <div className="graph-loading">building graph...</div>
      ) : (
        <svg ref={svgRef} className="graph-svg" />
      )}

      {tooltip && (
        <div
          className="graph-tooltip"
          style={{ left: tooltip.x + 12, top: tooltip.y - 8 }}
        >
          <div className="tt-type">{tooltip.node.type}</div>
          <div className="tt-label">{tooltip.node.label}</div>
          {tooltip.node.archetype && (
            <div className="tt-arch">{tooltip.node.archetype}</div>
          )}
        </div>
      )}
    </div>
  )
}
