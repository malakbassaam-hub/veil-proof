// Memory-only presentation. This module has no SDK, storage or network imports.
export function renderGraphView(container, { safeGraph, localGraph }) {
  container.replaceChildren()
  const toggleLabel = document.createElement('label')
  toggleLabel.className = 'approval'
  const toggle = document.createElement('input')
  toggle.type = 'checkbox'
  toggle.id = 'graph-show-originals'
  toggleLabel.append(toggle, 'Show original labels locally')
  const details = document.createElement('p')
  details.className = 'result'
  details.setAttribute('aria-live', 'polite')
  const graphic = document.createElement('div')
  const table = document.createElement('table')
  table.className = 'graph-table'
  container.append(toggleLabel, graphic, details, table)

  const svgNode = (name, attrs = {}) => {
    const node = document.createElementNS('http://www.w3.org/2000/svg', name)
    for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value)
    return node
  }

  function draw() {
    const graph = toggle.checked ? localGraph : safeGraph
    const labelFor = (id) => graph.nodes.find((node) => node.id === id)?.label ?? id
    const svg = svgNode('svg', { viewBox: '0 0 680 430', role: 'group', 'aria-label': 'Directed synthetic graph; keyboard focus each node for details' })
    const title = svgNode('title')
    title.textContent = 'Directed relationships from the reviewed graph'
    const defs = svgNode('defs')
    const marker = svgNode('marker', { id: 'review-arrow', viewBox: '0 0 10 10', refX: '9', refY: '5', markerWidth: '6', markerHeight: '6', orient: 'auto-start-reverse' })
    marker.append(svgNode('path', { d: 'M 0 0 L 10 5 L 0 10 z', fill: '#799BFF' }))
    defs.append(marker)
    svg.append(title, defs)
    const positions = new Map(safeGraph.nodes.map((node, index) => {
      const angle = -Math.PI / 2 + index * 2 * Math.PI / safeGraph.nodes.length
      return [node.id, { x: 340 + 245 * Math.cos(angle), y: 205 + 150 * Math.sin(angle) }]
    }))
    safeGraph.edges.forEach((edge, index) => {
      const source = positions.get(edge.source)
      const target = positions.get(edge.target)
      if (!source || !target) return
      const length = Math.hypot(target.x - source.x, target.y - source.y)
      const dx = (target.x - source.x) / length
      const dy = (target.y - source.y) / length
      const curve = (index % 3 - 1) * 24
      const path = svgNode('path', {
        d: `M ${source.x + dx * 28} ${source.y + dy * 28} Q ${(source.x + target.x) / 2 - dy * curve} ${(source.y + target.y) / 2 + dx * curve} ${target.x - dx * 32} ${target.y - dy * 32}`,
        fill: 'none', stroke: '#799BFF', 'stroke-width': '1.5', 'marker-end': 'url(#review-arrow)',
        'data-source': edge.source, 'data-target': edge.target,
      })
      const edgeTitle = svgNode('title')
      edgeTitle.textContent = `${labelFor(edge.source)} → ${labelFor(edge.target)}: ${edge.type}`
      path.append(edgeTitle)
      svg.append(path)
    })
    safeGraph.nodes.forEach((node) => {
      const { x, y } = positions.get(node.id)
      const label = labelFor(node.id)
      const group = svgNode('g', { tabindex: '0', role: 'button', 'aria-label': `${label}, ${node.type}; show relationships` })
      group.append(svgNode('circle', { cx: x, cy: y, r: '25', fill: '#263552', stroke: '#B49AFF', 'stroke-width': '2' }))
      const text = svgNode('text', { x, y: y + 42, 'text-anchor': 'middle', fill: '#F3F7FF', 'font-size': '12' })
      text.textContent = label
      group.append(text)
      const show = () => {
        const edges = safeGraph.edges.filter((edge) => edge.source === node.id || edge.target === node.id)
        details.textContent = `${label} (${node.type})\n` + edges.map((edge) => `${labelFor(edge.source)} → ${labelFor(edge.target)}: ${edge.type}`).join('\n')
      }
      group.addEventListener('click', show)
      group.addEventListener('focus', show)
      group.addEventListener('keydown', (event) => {
        if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); show() }
      })
      svg.append(group)
    })
    graphic.replaceChildren(svg)
    details.textContent = 'Focus or select a node to inspect its directed relationships. The table contains the same edges.'
    const caption = document.createElement('caption')
    caption.textContent = toggle.checked ? 'Directed edges — original labels, displayed locally' : 'Directed edges — pseudonymous IDs'
    const header = document.createElement('tr')
    for (const label of ['Source →', 'Relationship', 'Target']) {
      const cell = document.createElement('th'); cell.scope = 'col'; cell.textContent = label; header.append(cell)
    }
    const thead = document.createElement('thead'); thead.append(header)
    const tbody = document.createElement('tbody')
    for (const edge of safeGraph.edges) {
      const row = document.createElement('tr')
      for (const label of [labelFor(edge.source), edge.type, labelFor(edge.target)]) {
        const cell = document.createElement('td'); cell.textContent = label; row.append(cell)
      }
      tbody.append(row)
    }
    table.replaceChildren(caption, thead, tbody)
  }
  toggle.addEventListener('change', draw)
  draw()
}
