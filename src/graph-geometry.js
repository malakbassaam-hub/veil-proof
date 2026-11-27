// Pure, deterministic presentation geometry. Inputs and approved graph bytes are never mutated.
export const NODE_HALF_WIDTH = 84
export const NODE_HALF_HEIGHT = 40
const clamp = (value, min, max) => Math.max(min, Math.min(max, value))

export function layoutGraph(nodes, edges = [], { compact = false } = {}) {
  const positions = new Map()
  if (!nodes.length) return { positions, width: 1080, height: 700 }
  if (nodes.length <= 9) {
    const width = compact ? 450 : 1080, height = compact ? 980 : 720
    const degree = id => edges.filter(e => e.source === id || e.target === id).length
    const hub = [...nodes].sort((a, b) => degree(b.id) - degree(a.id) || a.id.localeCompare(b.id))[0]
    positions.set(hub.id, { x: width / 2, y: height / 2 })
    const orbit = nodes.filter(n => n.id !== hub.id)
    orbit.forEach((node, i) => {
      const angle = -Math.PI / 2 + i * Math.PI * 2 / orbit.length
      positions.set(node.id, { x: width / 2 + (compact ? 125 : 390) * Math.cos(angle), y: height / 2 + (compact ? 400 : 255) * Math.sin(angle) })
    })
    return { positions, width, height }
  }
  const columns = Math.min(6, Math.ceil(Math.sqrt(nodes.length)))
  nodes.forEach((node, i) => positions.set(node.id, {
    x: 130 + i % columns * 240 + (Math.floor(i / columns) % 2) * 25,
    y: 100 + Math.floor(i / columns) * 190,
  }))
  return { positions, width: Math.max(1080, columns * 240 + 45), height: Math.max(720, Math.ceil(nodes.length / columns) * 190) }
}

export function moveGraphNode(positions, id, proposed, width, height) {
  if (!positions.has(id) || !Number.isFinite(proposed.x) || !Number.isFinite(proposed.y)) return null
  const next = {
    x: clamp(proposed.x, NODE_HALF_WIDTH + 20, width - NODE_HALF_WIDTH - 20),
    y: clamp(proposed.y, NODE_HALF_HEIGHT + 20, height - NODE_HALF_HEIGHT - 20),
  }
  if ([...positions].some(([other, p]) => other !== id && Math.abs(p.x - next.x) < 188 && Math.abs(p.y - next.y) < 102)) return null
  return next
}

export function graphBounds(positions) {
  if (!positions.size) return { x: 0, y: 0, width: 1080, height: 720 }
  const points = [...positions.values()]
  const x = Math.min(...points.map(p => p.x)) - NODE_HALF_WIDTH - 44
  const y = Math.min(...points.map(p => p.y)) - NODE_HALF_HEIGHT - 48
  return {
    x, y,
    width: Math.max(...points.map(p => p.x)) + NODE_HALF_WIDTH + 44 - x,
    height: Math.max(...points.map(p => p.y)) + NODE_HALF_HEIGHT + 48 - y,
  }
}

export function fitGraphCamera(positions, width, height) {
  const b = graphBounds(positions)
  const k = clamp(Math.min(width / b.width, height / b.height), .15, 1.25)
  return { k, x: width / 2 - (b.x + b.width / 2) * k, y: height / 2 - (b.y + b.height / 2) * k }
}

export function zoomGraphCamera(camera, factor, anchor, min = .15, max = 2.5) {
  const k = clamp(camera.k * factor, min, max), ratio = k / camera.k
  return { k, x: anchor.x - (anchor.x - camera.x) * ratio, y: anchor.y - (anchor.y - camera.y) * ratio }
}

export function pointOnCurve(route, t) {
  return {
    x: (1 - t) ** 2 * route.sx + 2 * (1 - t) * t * route.cx + t * t * route.tx,
    y: (1 - t) ** 2 * route.sy + 2 * (1 - t) * t * route.cy + t * t * route.ty,
  }
}

// An edge is routed to its actual target. Obstacle and label costs choose among bounded candidates.
// penalty is retained for QA; dense/user-edited graphs can still have crossings.
export function routeGraphEdge(edge, positions, bend, width, height, occupiedLabels = [], labelFontSize = 12) {
  const a = positions.get(edge.source), b = positions.get(edge.target)
  if (!a || !b || edge.source === edge.target) return null
  const length = Math.hypot(b.x - a.x, b.y - a.y) || 1
  const dx = (b.x - a.x) / length, dy = (b.y - a.y) / length
  const obstacles = [...positions].filter(([id]) => id !== edge.source && id !== edge.target).map(([, p]) => p)
  const labelWidth = edge.type.length * labelFontSize * .59 + 22, labelHeight = labelFontSize + 12
  const border = (p, q, padding) => {
    const x = q.x - p.x, y = q.y - p.y
    const t = Math.min((NODE_HALF_WIDTH + padding) / Math.max(Math.abs(x), .001), (NODE_HALF_HEIGHT + padding) / Math.max(Math.abs(y), .001))
    return { x: p.x + x * t, y: p.y + y * t }
  }
  let best
  for (const curve of [...new Set([bend, bend - 90, bend + 90, -160, 160, -250, 250, -360, 360, -490, 490, -640, 640])]) {
    const c = { x: (a.x + b.x) / 2 - dy * curve, y: (a.y + b.y) / 2 + dx * curve }
    const start = border(a, c, 3), end = border(b, c, 10)
    const route = { sx: start.x, sy: start.y, tx: end.x, ty: end.y, cx: c.x, cy: c.y }
    let penalty = 0
    for (let i = 1; i < 48; i++) {
      const p = pointOnCurve(route, i / 48)
      if (obstacles.some(o => Math.abs(p.x - o.x) < NODE_HALF_WIDTH + 8 && Math.abs(p.y - o.y) < NODE_HALF_HEIGHT + 8)) penalty += 100
      if (p.x < 12 || p.x > width - 12 || p.y < 12 || p.y > height - 12) penalty += 100
    }
    let chosen
    const offsets = [[0,-15],[0,22],[0,-42],[0,48],[-32,-15],[32,-15],[-64,-15],[64,-15],[-90,35],[90,35],[0,-72],[0,78]]
    candidate: for (const t of [.5, .35, .65, .23, .77, .15, .85]) {
      const p = pointOnCurve(route, t)
      for (const [ox, oy] of offsets) {
        const label = { x: p.x + ox, y: p.y + oy, width: labelWidth, height: labelHeight, anchorX: p.x, anchorY: p.y }
        let cost = 0
        for (const o of positions.values()) if (Math.abs(label.x - o.x) < NODE_HALF_WIDTH + labelWidth / 2 + 10 && Math.abs(label.y - o.y) < NODE_HALF_HEIGHT + labelHeight / 2 + 10) cost += 300
        for (const o of occupiedLabels) if (Math.abs(label.x - o.x) < (labelWidth + o.width) / 2 + 6 && Math.abs(label.y - o.y) < (labelHeight + o.height) / 2 + 6) cost += 500
        if (label.x - labelWidth / 2 < 8 || label.x + labelWidth / 2 > width - 8 || label.y < labelHeight / 2 + 4 || label.y > height - labelHeight / 2 - 4) cost += 600
        if (!chosen || cost < chosen.cost) chosen = { ...label, cost }
        if (!cost) break candidate
      }
    }
    penalty += chosen.cost
    if (!best || penalty < best.penalty) best = { ...route, label: chosen, penalty }
    if (!penalty) break
  }
  return best
}
