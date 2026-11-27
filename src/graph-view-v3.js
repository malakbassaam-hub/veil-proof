// Living Network V3 derived from the retained V2 renderer: actual reviewed graph data, ephemeral view state, no SDK/network/storage.
import { layoutNetworkV3 as layoutGraph, networkVisibility, EVIDENCE_CATEGORIES } from './network-v3-model.js'
import { routeGraphEdge, moveGraphNode, fitGraphCamera, zoomGraphCamera } from './graph-geometry.js'
export { layoutGraph, routeGraphEdge } from './graph-geometry.js'
const graphDisposers = new WeakMap()
let sequence = 0
const svgNode = (tag, attrs = {}) => {
  const node = document.createElementNS('http://www.w3.org/2000/svg', tag)
  for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value)
  return node
}
const htmlNode = (tag, className, text) => {
  const node = document.createElement(tag)
  if (className) node.className = className
  if (text !== undefined) node.textContent = text
  return node
}

export function disposeGraphView(container) { graphDisposers.get(container)?.(); graphDisposers.delete(container); container.replaceChildren() }

export function renderGraphView(container, { safeGraph, localGraph, sourceText = '' }) {
  graphDisposers.get(container)?.()
  container.replaceChildren()
  const uid = 'living-network-v3-' + ++sequence
  let compactMode = container.clientWidth < 540
  let initial = layoutGraph(safeGraph.nodes, safeGraph.edges, { compact: compactMode })
  const positions = new Map([...initial.positions].map(([id, p]) => [id, { ...p }]))
  const nodesById = new Map(safeGraph.nodes.map(n => [n.id, n]))
  const localNodes = new Map((localGraph?.nodes ?? []).map(n => [n.id, n]))
  let hovered = null, entityType = 'ALL', category = 'ALL'
  let visibility = networkVisibility(safeGraph)
  const flowDots = []
  let selected = null, inspected = null, showLabels = safeGraph.edges.length <= 18
  let camera = { x: 0, y: 0, k: 1 }, width = 1000, height = 600, sized = false
  let labelFontSize = 12
  let gesture = null, suppressClickUntil = 0, frame = 0, disposed = false, pendingGeometry = false
  const nodeElements = [], edgeElements = [], edgeLabels = [], tableRows = [], chooserButtons = []
  container.dataset.graphVersion = '3'
  container.classList.add('graph-v3')

  const toolbar = htmlNode('div', 'graph-toolbar')
  const title = htmlNode('div', 'graph-kicker', 'LIVING RELATIONSHIP NETWORK')
  title.append(htmlNode('strong', '', 'Follow the connection. Find the source.'))
  const provenance = htmlNode('span', 'graph-provenance', 'Reviewed graph · locally observed')
  const tools = htmlNode('div', 'graph-tools')
  tools.setAttribute('role', 'group'); tools.setAttribute('aria-label', 'Graph view controls')
  const button = (text, label, action) => {
    const node = htmlNode('button', '', text)
    node.type = 'button'; node.dataset.action = action; node.setAttribute('aria-label', label); tools.append(node)
    return node
  }
  const minus = button('−', 'Zoom graph out', 'zoom-out')
  const zoom = htmlNode('output'); zoom.setAttribute('aria-label', 'Graph zoom'); tools.append(zoom)
  const plus = button('+', 'Zoom graph in', 'zoom-in')
  const fit = button('Fit', 'Fit all current graph positions', 'fit')
  const reset = button('Reset', 'Reset node positions, zoom and selection', 'reset')
  const labels = button('Labels', 'Toggle relationship labels', 'labels')
  const clear = button('Clear', 'Clear graph selection', 'clear')
  const motion = button('Pause flow', 'Toggle animated relationship flow', 'motion')
  const readSource = button('Source ↓', 'Read selected node source evidence', 'source')
  toolbar.append(title, tools)
  const legend = htmlNode('div', 'graph-legend')
  legend.innerHTML = '<span class="person-key">Person</span><span class="company-key">Organization</span><span class="evidence-key">Source-backed edge →</span>'
  legend.append(provenance)
  const graphic = htmlNode('div', 'graph-scroll')
  graphic.tabIndex = 0; graphic.setAttribute('role', 'region')
  graphic.setAttribute('aria-label', 'Interactive graph canvas. Drag background to pan, wheel to zoom. Arrow keys pan, plus or minus zoom, Home fits. Tab explores nodes.')
  const svg = svgNode('svg', { role: 'group', 'aria-label': 'Actual directed relationships from the reviewed graph' })
  const svgTitle = svgNode('title'); svgTitle.textContent = 'Every visible edge comes from the validated graph. Select nodes to inspect evidence.'
  const defs = svgNode('defs')
  for (const [name, color] of [['base', '#90AEE7'], ['linked', '#B49AFF'], ['inspected', '#E5ECFF']]) {
    const marker = svgNode('marker', { id: uid + '-' + name, viewBox: '0 0 10 10', refX: 8, refY: 5, markerWidth: 8, markerHeight: 8, orient: 'auto', markerUnits: 'userSpaceOnUse' })
    marker.append(svgNode('path', { d: 'M1 1L9 5L1 9Z', fill: color })); defs.append(marker)
  }
  const scene = svgNode('g', { class: 'graph-scene' })
  const edgeLayer = svgNode('g', { class: 'graph-edge-layer' }), labelLayer = svgNode('g', { class: 'graph-label-layer' }), nodeLayer = svgNode('g', { class: 'graph-node-layer' })
  const flowLayer = svgNode('g', {class:'v3-flow-layer','aria-hidden':'true'})
  scene.append(edgeLayer, flowLayer, labelLayer, nodeLayer); svg.append(svgTitle, defs, scene); graphic.append(svg)
  const caption = htmlNode('div', 'graph-caption')
  caption.append(htmlNode('span', '', safeGraph.nodes.length + ' reviewed entities · ' + safeGraph.edges.length + ' grounded edges'))
  const cameraHint = htmlNode('span', 'graph-camera-hint'); caption.append(cameraHint)
  const help = htmlNode('details', 'graph-help')
  help.innerHTML = '<summary>Canvas controls &amp; keyboard help</summary><p>Drag empty space to pan; wheel or + / − to zoom. Fit shows every current node; Reset restores the initial layout. Drag a node to reposition it. Tab focuses nodes; arrow keys move between nodes; Enter or Space selects; Escape clears. Alt + arrow moves the focused node. Positions exist only in memory and reset on a new analysis, responsive layout change or reload. On small screens, zoom and pan for detail, or use the entity list and accessible table.</p>'
  const toggleLabel = htmlNode('label', 'approval graph-originals-toggle'), toggle = htmlNode('input')
  toggle.type = 'checkbox'; toggle.id = uid + '-originals'; toggleLabel.append(toggle, 'Show original labels and source excerpts locally')
  const chooser = htmlNode('div', 'graph-node-chooser')
  chooser.setAttribute('role', 'group'); chooser.setAttribute('aria-label', 'Explore actual graph entities')
  const inspector = htmlNode('section', 'graph-inspector')
  inspector.setAttribute('aria-label', 'Selected node and grounded relationship evidence'); inspector.tabIndex = -1
  const inspectorHead = htmlNode('div', 'graph-inspector-head'), inspectorTitle = htmlNode('div')
  const selectedTitle = htmlNode('h3', '', 'A connection is a claim. Inspect it.')
  const selectedMeta = htmlNode('p', '', 'Choose a node on the canvas or in the entity list.')
  inspectorTitle.append(selectedTitle, selectedMeta)
  inspectorHead.append(inspectorTitle, htmlNode('span', 'graph-scope-tag', 'LOCAL VIEW ONLY'))
  const inspectorBody = htmlNode('div', 'graph-inspector-body')
  const relationshipList = htmlNode('div', 'graph-relationships')
  relationshipList.setAttribute('role', 'group'); relationshipList.setAttribute('aria-label', 'Actual connected relationships')
  const evidence = htmlNode('article', 'graph-source-card')
  const direction = htmlNode('p', 'graph-evidence-direction'), statement = htmlNode('h4', 'graph-evidence-statement')
  const sourceLabel = htmlNode('p', 'graph-source-label'), quote = htmlNode('blockquote', 'graph-source-quote'), sourceNote = htmlNode('p', 'graph-source-note')
  evidence.append(direction, statement, sourceLabel, quote, sourceNote); inspectorBody.append(relationshipList, evidence)
  const empty = htmlNode('p', 'graph-inspector-empty', 'Selection reveals only relationships present in the reviewed graph, with their exact type, direction and excerpt. Co-occurrence alone does not create an edge.')
  inspector.append(inspectorHead, empty, inspectorBody); inspectorBody.hidden = true
  // Keep the existing live status contract separate from the readable evidence inspector.
  const announcement = htmlNode('p', 'result graph-announcement')
  announcement.setAttribute('aria-live', 'polite'); announcement.setAttribute('aria-atomic', 'true')
  const tableDetails = htmlNode('details', 'graph-table-details')
  const tableSummary = htmlNode('summary', '', 'Accessible table / the same directed relationships')
  const tableWrap = htmlNode('div', 'graph-table-wrap')
  tableWrap.tabIndex = 0; tableWrap.setAttribute('role', 'region'); tableWrap.setAttribute('aria-label', 'Scrollable directed relationships table')
  const table = htmlNode('table', 'graph-table'); tableWrap.append(table); tableDetails.append(tableSummary, tableWrap)
  const filterBar = htmlNode('div','v3-filters')
  const filterCount = htmlNode('output','v3-filter-count')
  filterCount.setAttribute('aria-live','polite')
  const filterButtons=[]
  function filterGroup(kind,entries,label){
    const group=htmlNode('div','v3-filter-group');group.setAttribute('role','group');group.setAttribute('aria-label',label)
    for(const [value,text]of entries){const b=htmlNode('button','v3-filter',text);b.type='button';b.dataset.filterKind=kind;b.dataset.filterValue=value
      b.onclick=()=>{if(kind==='entity')entityType=value;else category=value;visibility=networkVisibility(safeGraph,{entityType,category});hovered=null;if(selected&&!visibility.nodes.has(selected))select(null);updateHighlights()}
      filterButtons.push(b);group.append(b)}
    filterBar.append(group)
  }
  filterGroup('entity',[['ALL','All entities'],['PERSON','People'],['COMPANY','Organizations']],'Entity categories')
  filterGroup('evidence',Object.entries(EVIDENCE_CATEGORIES),'Evidence categories')
  filterBar.append(filterCount)
  container.append(toolbar, legend, filterBar, graphic, caption, help, toggleLabel, chooser, inspector, announcement, tableDetails)

  const labelFor = id => (toggle.checked ? localNodes.get(id)?.label : nodesById.get(id)?.label) ?? id
  const relatedEdges = id => safeGraph.edges.map((edge, index) => ({ edge, index })).filter(({ edge }) => edge.source === id || edge.target === id)
  const localEdgeFor = index => {
    const local = localGraph?.edges?.[index], safe = safeGraph.edges[index]
    if (!local || local.type !== safe.type || local.source !== localNodes.get(safe.source)?.label || local.target !== localNodes.get(safe.target)?.label) return null
    return local
  }
  function renderSource(index) {
    inspected = index
    const edge = safeGraph.edges[index]; if (!edge) return
    const local = toggle.checked ? localEdgeFor(index) : null
    const actualSource = local && sourceText.includes(local.evidence)
    direction.textContent = (edge.source === selected ? 'OUTGOING' : 'INCOMING') + ' · DIRECTED RELATIONSHIP'
    statement.textContent = labelFor(edge.source) + ' → ' + edge.type + ' → ' + labelFor(edge.target)
    sourceLabel.textContent = actualSource ? 'Exact original source excerpt · stays on this device' : 'Exact reviewed graph excerpt · pseudonymous'
    quote.textContent = actualSource ? local.evidence : edge.evidence || 'No source excerpt is available for this edge.'
    sourceNote.textContent = 'Source: validated graph / locally observed. This view is not a model, cloud or independent network attestation.'
    for (const node of relationshipList.querySelectorAll('button')) node.setAttribute('aria-pressed', String(Number(node.dataset.edgeIndex) === index))
    updateHighlights()
  }
  function updateHighlights() {
    const focusId = hovered ?? selected
    const connected = new Set(focusId ? [focusId] : [])
    for (const { edge } of relatedEdges(focusId)) { connected.add(edge.source); connected.add(edge.target) }
    safeGraph.nodes.forEach((node, index) => {
      const group = nodeElements[index]
      const visible = visibility.nodes.has(node.id)
      group.classList.toggle('is-filtered',!visible);group.setAttribute('aria-hidden',String(!visible));group.setAttribute('tabindex',visible?'0':'-1');chooserButtons[index].hidden=!visible
      group.classList.toggle('is-selected', node.id === selected)
      group.classList.toggle('is-neighbor', focusId !== null && node.id !== selected && connected.has(node.id))
      group.classList.toggle('is-muted', focusId !== null && !connected.has(node.id))
      group.setAttribute('aria-pressed', String(node.id === selected))
      chooserButtons[index].setAttribute('aria-pressed', String(node.id === selected))
    })
    safeGraph.edges.forEach((edge, i) => {
      const linked = focusId !== null && (edge.source === focusId || edge.target === focusId), isInspected = focusId !== null && i === inspected
      flowDots[i]?.classList.toggle('is-filtered',!visibility.edges.has(i));flowDots[i]?.classList.toggle('is-linked',linked)
      for (const node of [edgeElements[i], edgeLabels[i]]) {
        node.classList.toggle('is-filtered',!visibility.edges.has(i))
        node.classList.toggle('is-linked', linked); node.classList.toggle('is-inspected', isInspected); node.classList.toggle('is-muted', focusId !== null && !linked)
      }
      edgeElements[i].setAttribute('marker-end', 'url(#' + uid + '-' + (isInspected ? 'inspected' : linked ? 'linked' : 'base') + ')')
      tableRows[i]?.classList.toggle('is-linked', linked)
    })
    for(const b of filterButtons)b.setAttribute('aria-pressed',String(b.dataset.filterValue===(b.dataset.filterKind==='entity'?entityType:category)))
    filterCount.textContent=visibility.nodes.size+' of '+safeGraph.nodes.length+' entities emphasized / '+visibility.edges.size+' of '+safeGraph.edges.length+' relations. Evidence unchanged.'
  }
  function select(id, reveal = false) {
    if(id===null)hovered=null
    selected = id
    const node = nodesById.get(id), related = relatedEdges(id)
    clear.disabled = id === null; readSource.disabled = id === null; empty.hidden = id !== null; inspectorBody.hidden = id === null || !related.length
    if (!node) {
      selectedTitle.textContent = 'A connection is a claim. Inspect it.'
      selectedMeta.textContent = 'Choose a node on the canvas or in the entity list.'
      empty.textContent = 'Selection reveals only relationships present in the reviewed graph, with their exact type, direction and excerpt. Co-occurrence alone does not create an edge.'
      announcement.textContent = 'Selection cleared. Source: reviewed graph, locally observed.'
      inspected = null; updateHighlights(); return
    }
    selectedTitle.textContent = labelFor(id)
    selectedMeta.textContent = node.type + ' · ' + related.length + ' grounded ' + (related.length === 1 ? 'relationship' : 'relationships')
    relationshipList.replaceChildren()
    for (const { edge, index } of related) {
      const control = htmlNode('button', 'graph-relationship')
      control.type = 'button'; control.dataset.edgeIndex = index
      control.append(htmlNode('span', 'graph-direction-label', edge.source === id ? 'OUTGOING →' : '← INCOMING'))
      control.append(htmlNode('strong', '', edge.type))
      control.append(htmlNode('span', 'graph-relationship-endpoints', labelFor(edge.source) + ' → ' + labelFor(edge.target)))
      control.onclick = () => renderSource(index); relationshipList.append(control)
    }
    if (related.length) renderSource(related.some(e => e.index === inspected) ? inspected : related[0].index)
    else { inspected = null; updateHighlights(); empty.hidden = false; empty.textContent = 'This node has no edges in the reviewed graph. No connection is inferred.' }
    announcement.textContent = labelFor(id) + ' (' + node.type + '). ' + related.length + ' source-grounded directed relationships. Evidence follows the canvas.'
    if (reveal) centerNode(id)
  }
  function updateCamera() {
    if (disposed) return
    scene.setAttribute('transform', 'translate(' + camera.x + ' ' + camera.y + ') scale(' + camera.k + ')')
    graphic.dataset.camera = JSON.stringify(camera); zoom.textContent = Math.round(camera.k * 100) + '%'
    const nextLabelSize = Math.min(20, Math.max(12, 12 / camera.k))
    if (Math.abs(nextLabelSize - labelFontSize) > .05) { labelFontSize = nextLabelSize; scheduleGeometry() }
    for (const group of nodeElements) { const size=Math.min(28,Math.max(17,15/camera.k)),name=labelFor(group.dataset.nodeId),limit=Math.max(6,Math.floor(132/(size*.56)));group.querySelector('.node-label').style.fontSize=size+'px';group.querySelector('.node-label').textContent=name.length>limit?name.slice(0,limit-1)+'…':name; group.querySelector('.node-type').style.fontSize = Math.min(20, Math.max(12, 12 / camera.k)) + 'px'; group.querySelector('.node-degree').style.fontSize = Math.min(20, Math.max(12, 12 / camera.k)) + 'px' }
    minus.disabled = camera.k <= .151; plus.disabled = camera.k >= 2.499
    graphic.classList.toggle('graph-overview', camera.k < .65)
    cameraHint.textContent = camera.k < .65 ? 'Overview · zoom in for labels, or use the entity list' : 'Drag to explore · scroll to zoom · select to inspect'
  }
  function centerNode(id) {
    if (!positions.has(id)) return
    const neighbors = new Set([id])
    for (const { edge } of relatedEdges(id)) { neighbors.add(edge.source); neighbors.add(edge.target) }
    const subset = new Map([...positions].filter(([nodeId]) => neighbors.has(nodeId)))
    camera = fitGraphCamera(subset, width, height)
    updateCamera()
  }
  function fitAll() { camera = fitGraphCamera(positions, width, height); updateCamera() }
  function resize() {
    const previousWidth = width, previousHeight = height
    width = Math.max(200, graphic.clientWidth); height = Math.max(200, graphic.clientHeight)
    svg.setAttribute('viewBox', '0 0 ' + width + ' ' + height)
    if ((width < 540) !== compactMode) {
      compactMode = width < 540
      initial = layoutGraph(safeGraph.nodes, safeGraph.edges, { compact: compactMode })
      positions.clear()
      for (const [id, p] of initial.positions) positions.set(id, { ...p })
      geometry()
      announcement.textContent = 'Responsive layout updated locally. Approved payload unchanged.'
    }
    if (!sized || Math.abs(previousWidth - width) > 80) fitAll()
    else { camera.x += (width - previousWidth) / 2; camera.y += (height - previousHeight) / 2; updateCamera() }
    sized = true
  }
  function geometry() {
    const occupied = []; let unresolved = 0
    safeGraph.edges.forEach((edge, index) => {
      const peers = safeGraph.edges.map((e, i) => ({ e, i })).filter(({ e }) => [edge.source, edge.target].includes(e.source) && [edge.source, edge.target].includes(e.target))
      const rank = peers.findIndex(p => p.i === index)
      const bend = peers.length > 1 ? (rank - (peers.length - 1) / 2) * 220 * (edge.source < edge.target ? 1 : -1) : (index % 3 - 1) * 45
      const route = routeGraphEdge(edge, positions, bend, initial.width, initial.height, occupied, labelFontSize)
      if (!route) { edgeElements[index].setAttribute('d', ''); edgeLabels[index].style.display = 'none'; return }
      occupied.push(route.label); if (route.penalty) unresolved++
      const directedPath='M'+route.sx+' '+route.sy+' Q'+route.cx+' '+route.cy+' '+route.tx+' '+route.ty
      edgeElements[index].setAttribute('d',directedPath);flowDots[index].querySelector('animateMotion').setAttribute('path',directedPath)
      const leader = edgeLabels[index].querySelector('.graph-label-leader'); leader.setAttribute('d', Math.hypot(route.label.anchorX - route.label.x, route.label.anchorY - route.label.y) > 22 ? 'M0 0L' + (route.label.anchorX - route.label.x) + ' ' + (route.label.anchorY - route.label.y) : '')
      const labelRect = edgeLabels[index].querySelector('rect'), labelText = edgeLabels[index].querySelector('text')
      labelRect.setAttribute('x', -route.label.width / 2); labelRect.setAttribute('width', route.label.width); labelRect.setAttribute('y', -route.label.height / 2); labelRect.setAttribute('height', route.label.height)
      labelText.style.fontSize = labelFontSize + 'px'; labelText.setAttribute('y', labelFontSize * .33)
      edgeLabels[index].setAttribute('transform', 'translate(' + route.label.x + ' ' + route.label.y + ')')
      edgeLabels[index].style.display = showLabels ? '' : 'none'
    })
    graphic.dataset.routingWarnings = String(unresolved)
    for (const [index, node] of safeGraph.nodes.entries()) {
      const p = positions.get(node.id)
      nodeElements[index].setAttribute('transform', 'translate(' + p.x + ' ' + p.y + ')')
      nodeElements[index].dataset.x = String(p.x); nodeElements[index].dataset.y = String(p.y)
    }
    pendingGeometry = false
  }
  function scheduleGeometry() {
    pendingGeometry = true
    if (!frame) frame = requestAnimationFrame(() => { frame = 0; if (!disposed && pendingGeometry) geometry() })
  }
  function renderTable() {
    const tableCaption = htmlNode('caption', '', toggle.checked ? 'Original labels and source excerpts, displayed locally' : 'Pseudonymous IDs and reviewed source excerpts')
    const thead = htmlNode('thead'), head = htmlNode('tr')
    for (const text of ['Source →', 'Relationship', 'Target', 'Evidence excerpt']) { const th = htmlNode('th', '', text); th.scope = 'col'; head.append(th) }
    thead.append(head)
    const tbody = htmlNode('tbody'); tableRows.length = 0
    safeGraph.edges.forEach((edge, index) => {
      const local = toggle.checked ? localEdgeFor(index) : null, row = htmlNode('tr')
      for (const value of [labelFor(edge.source), edge.type, labelFor(edge.target), local?.evidence ?? edge.evidence ?? 'Unavailable']) row.append(htmlNode('td', '', value))
      tbody.append(row); tableRows.push(row)
    })
    table.replaceChildren(tableCaption, thead, tbody)
  }
  function refreshLabels() {
    safeGraph.nodes.forEach((node, index) => {
      const name = labelFor(node.id), group = nodeElements[index]
      group.querySelector('.node-label').textContent = name.length > 20 ? name.slice(0, 19) + '…' : name
      group.querySelector('title').textContent = name + ' (' + node.type + ')'
      group.setAttribute('aria-label', name + ', ' + node.type + '; select to inspect source relationships. Alt and arrow moves this node.')
      chooserButtons[index].textContent = name
    })
    renderTable(); select(selected); updateCamera()
  }
  safeGraph.edges.forEach((edge, index) => {
    const path = svgNode('path', { class: 'graph-edge', fill: 'none', 'data-source': edge.source, 'data-target': edge.target, 'marker-end': 'url(#' + uid + '-base)' })
    path.id=uid+'-edge-'+index
    const dot=svgNode('circle',{class:'v3-flow-dot',r:2.7,'data-edge-index':index})
    dot.append(svgNode('animateMotion',{dur:(5.5+(index%5)*.4)+'s',begin:-(index*.37)+'s',repeatCount:'indefinite',rotate:'auto'}));flowLayer.append(dot);flowDots.push(dot)
    path.style.setProperty('--edge-order', index)
    const tip = svgNode('title'); tip.textContent = edge.source + ' → ' + edge.type + ' → ' + edge.target
    path.append(tip); edgeLayer.append(path); edgeElements.push(path)
    const label = svgNode('g', { class: 'graph-edge-label', 'aria-hidden': 'true' })
    label.append(svgNode('path', { class: 'graph-label-leader', d: '' }))
    label.append(svgNode('rect', { x: -(edge.type.length * 7.1 + 22) / 2, y: -12, width: edge.type.length * 7.1 + 22, height: 24, rx: 6 }))
    const text = svgNode('text', { 'text-anchor': 'middle', y: 4 }); text.textContent = edge.type
    label.append(text); labelLayer.append(label); edgeLabels.push(label)
  })
  safeGraph.nodes.forEach((node, index) => {
    const group = svgNode('g', { tabindex: 0, role: 'button', 'aria-pressed': 'false', 'data-node-id': node.id, 'data-type': node.type, class: 'graph-node' })
    const art = svgNode('g', { class: 'graph-node-art' }); art.style.setProperty('--node-order', index)
    art.append(svgNode('ellipse', { class: 'node-halo', rx: 112, ry: 68 }))
    art.append(svgNode('rect', { class: 'node-card', x: -84, y: -40, width: 168, height: 80, rx: 18 }))
    art.append(svgNode('circle', { class: 'node-icon-background', cx: -58, cy: -17, r: 11 }))
    art.append(svgNode('path', { class: 'node-icon', d: node.type === 'COMPANY' ? 'M-64 -11V-23H-52V-11M-60 -11V-16H-56V-11M-61 -20H-60M-56 -20H-55' : 'M-62 -20a4 4 0 1 0 8 0a4 4 0 1 0-8 0M-65 -10c0-7 14-7 14 0' }))
    const kind = svgNode('text', { x: -40, y: -13, class: 'node-type' }); kind.textContent = node.type === 'COMPANY' ? 'ORG' : node.type
    const label = svgNode('text', { x: -67, y: 16, class: 'node-label' })
    const count = svgNode('text', { x: 69, y: -13, 'text-anchor': 'end', class: 'node-degree' }); count.textContent = String(relatedEdges(node.id).length)
    art.append(kind, label, count); group.append(svgNode('title'), art); nodeLayer.append(group); nodeElements.push(group)
    group.addEventListener('pointerenter',()=>{if(visibility.nodes.has(node.id)){hovered=node.id;updateHighlights()}})
    group.addEventListener('pointerleave',()=>{hovered=null;updateHighlights()})
    group.addEventListener('click', () => { if (performance.now() > suppressClickUntil) select(node.id) })
    group.addEventListener('focus', () => {
      select(node.id)
      if (graphic.matches(':focus-within') && !gesture) {
        const p = positions.get(node.id), x = p.x * camera.k + camera.x, y = p.y * camera.k + camera.y
        if (x < 90 || x > width - 90 || y < 50 || y > height - 50) centerNode(node.id)
      }
    })
    group.addEventListener('keydown', event => {
      if (['Enter', ' '].includes(event.key)) { event.preventDefault(); select(node.id) }
      else if (event.key === 'Escape') { event.preventDefault(); select(null) }
      else if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) {
        event.preventDefault(); event.stopPropagation()
        if (event.altKey) {
          const p = positions.get(node.id), distance = event.shiftKey ? 40 : 20
          const next = moveGraphNode(positions, node.id, { x: p.x + (event.key === 'ArrowLeft' ? -distance : event.key === 'ArrowRight' ? distance : 0), y: p.y + (event.key === 'ArrowUp' ? -distance : event.key === 'ArrowDown' ? distance : 0) }, initial.width, initial.height)
          if (next) { positions.set(node.id, next); geometry(); announcement.textContent = labelFor(node.id) + ' moved locally. Approved payload unchanged.' }
          else announcement.textContent = 'Move stopped to keep node cards apart and within the canvas.'
        } else {const available=nodeElements.filter(n=>visibility.nodes.has(n.dataset.nodeId));const current=available.indexOf(group);available[(current+(['ArrowLeft','ArrowUp'].includes(event.key)?-1:1)+available.length)%available.length]?.focus()}
      }
    })
    const control = htmlNode('button', '', node.id)
    control.type = 'button'; control.dataset.type = node.type; control.setAttribute('aria-pressed', 'false'); control.onclick = () => select(node.id, true)
    chooser.append(control); chooserButtons.push(control)
  })
  const localPoint = event => { const r = graphic.getBoundingClientRect(); return { x: event.clientX - r.left, y: event.clientY - r.top } }
  graphic.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0) return
    const node = event.target.closest('.graph-node'), p = localPoint(event)
    gesture = { pointer: event.pointerId, id: node?.dataset.nodeId, start: p, camera: { ...camera }, position: node ? { ...positions.get(node.dataset.nodeId) } : null, moved: false }
    if (node) { node.focus({ preventScroll: true }); select(node.dataset.nodeId) } else graphic.focus({ preventScroll: true })
    graphic.setPointerCapture(event.pointerId); graphic.classList.add('is-dragging'); event.preventDefault()
  })
  graphic.addEventListener('pointermove', event => {
    if (!gesture || gesture.pointer !== event.pointerId) return
    const p = localPoint(event), dx = p.x - gesture.start.x, dy = p.y - gesture.start.y
    if (Math.hypot(dx, dy) > 4) gesture.moved = true
    if (!gesture.moved) return
    if (gesture.id) {
      const next = moveGraphNode(positions, gesture.id, { x: gesture.position.x + dx / camera.k, y: gesture.position.y + dy / camera.k }, initial.width, initial.height)
      if (next) { positions.set(gesture.id, next); scheduleGeometry() }
    } else { camera.x = gesture.camera.x + dx; camera.y = gesture.camera.y + dy; updateCamera() }
  })
  const endGesture = event => {
    if (!gesture || gesture.pointer !== event.pointerId) return
    if (gesture.moved) {
      suppressClickUntil = performance.now() + 350
      announcement.textContent = gesture.id ? labelFor(gesture.id) + ' repositioned locally. Approved payload unchanged.' : 'Canvas panned locally.'
    }
    if (pendingGeometry) geometry()
    gesture = null; graphic.classList.remove('is-dragging')
    if (graphic.hasPointerCapture(event.pointerId)) graphic.releasePointerCapture(event.pointerId)
  }
  graphic.addEventListener('pointerup', endGesture); graphic.addEventListener('pointercancel', endGesture)
  graphic.addEventListener('lostpointercapture', event => { if (gesture?.pointer === event.pointerId) endGesture(event) })
  graphic.addEventListener('wheel', event => {
    event.preventDefault()
    const delta = event.deltaY * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? height : 1)
    camera = zoomGraphCamera(camera, Math.exp(-Math.max(-200, Math.min(200, delta)) * .0025), localPoint(event)); updateCamera()
  }, { passive: false })
  graphic.addEventListener('keydown', event => {
    if (event.target !== graphic) return
    const key = event.key
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(key)) {
      event.preventDefault(); camera.x += key === 'ArrowLeft' ? 50 : key === 'ArrowRight' ? -50 : 0; camera.y += key === 'ArrowUp' ? 50 : key === 'ArrowDown' ? -50 : 0; updateCamera()
    } else if (['+', '=', '-', 'Home', 'Escape'].includes(key)) {
      event.preventDefault()
      if (key === 'Home') fitAll()
      else if (key === 'Escape') select(null)
      else { camera = zoomGraphCamera(camera, key === '-' ? 1 / 1.2 : 1.2, { x: width / 2, y: height / 2 }); updateCamera() }
    }
  })
  minus.onclick = () => { camera = zoomGraphCamera(camera, 1 / 1.25, { x: width / 2, y: height / 2 }); updateCamera() }
  plus.onclick = () => { camera = zoomGraphCamera(camera, 1.25, { x: width / 2, y: height / 2 }); updateCamera() }
  fit.onclick = fitAll
  reset.onclick = () => {
    positions.clear(); for (const [id, p] of initial.positions) positions.set(id, { ...p })
    geometry(); fitAll(); select(null); announcement.textContent = 'Initial node positions and overview restored. Approved payload unchanged.'
  }
  clear.onclick = () => select(null)
  readSource.onclick = () => { inspector.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth', block: 'center' }); inspector.focus({ preventScroll: true }) }
  labels.onclick = () => {
    showLabels = !showLabels; labels.setAttribute('aria-pressed', String(showLabels))
    for (const label of edgeLabels) label.style.display = showLabels ? '' : 'none'
  }
  toggle.onchange = refreshLabels; labels.setAttribute('aria-pressed', String(showLabels))
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');let motionPlaying=true,inViewport=false
  function updateMotion(){const running=motionPlaying&&inViewport&&!reduced.matches&&!document.hidden&&!disposed;container.classList.toggle('v3-motion-paused',!running);if(running)svg.unpauseAnimations();else svg.pauseAnimations();motion.disabled=reduced.matches;motion.textContent=reduced.matches?'Reduced motion':motionPlaying?'Pause flow':'Resume flow';motion.setAttribute('aria-pressed',String(running))}
  const visibilityObserver=new IntersectionObserver(entries=>{inViewport=entries.some(e=>e.isIntersecting);updateMotion()},{rootMargin:'80px'})
  visibilityObserver.observe(graphic)
  motion.onclick=()=>{motionPlaying=!motionPlaying;updateMotion()}
  reduced.addEventListener('change',updateMotion);document.addEventListener('visibilitychange',updateMotion)
  refreshLabels(); geometry(); resize();updateMotion()
  const observer = new ResizeObserver(resize); observer.observe(graphic)
  graphDisposers.set(container, () => { disposed = true;svg.pauseAnimations();visibilityObserver.disconnect();reduced.removeEventListener('change',updateMotion);document.removeEventListener('visibilitychange',updateMotion); observer.disconnect(); if (frame) cancelAnimationFrame(frame); gesture = null })
}
