import assert from 'node:assert/strict'
import test from 'node:test'
import { moveGraphNode, fitGraphCamera, zoomGraphCamera, graphBounds, layoutGraph, routeGraphEdge, pointOnCurve } from '../src/graph-geometry.js'
import { extractDeterministicGraph } from '../src/deterministic-extractor.js'
import { prepareEvidenceBackedGraph } from '../src/graph-preparation.js'
import { SYNTHETIC_GRAPH_DOCUMENT } from '../src/graph-benchmark.js'

test('camera zoom keeps the cursor world point fixed, clamps scale and leaves inputs unchanged', () => {
  const camera = Object.freeze({ k: .9, x: 31, y: -57 }), anchor = Object.freeze({ x: 243, y: 91 })
  for (const factor of [.01, .8, 1.25, 100]) {
    const next = zoomGraphCamera(camera, factor, anchor)
    assert.ok(next.k >= .15 && next.k <= 2.5)
    assert.ok(Math.abs((anchor.x - camera.x) / camera.k - (anchor.x - next.x) / next.k) < 1e-9)
    assert.ok(Math.abs((anchor.y - camera.y) / camera.k - (anchor.y - next.y) / next.k) < 1e-9)
  }
})
test('Fit encloses all current node cards at desktop, tablet and mobile viewport sizes', () => {
  const p = new Map([['A', Object.freeze({ x: 100, y: 60 })], ['B', Object.freeze({ x: 950, y: 600 })]])
  for (const [width, height] of [[1080, 610], [700, 560], [280, 420]]) {
    const c = fitGraphCamera(p, width, height), b = graphBounds(p)
    assert.ok(b.x * c.k + c.x >= -1e-9)
    assert.ok(b.y * c.k + c.y >= -1e-9)
    assert.ok((b.x + b.width) * c.k + c.x <= width + 1e-9)
    assert.ok((b.y + b.height) * c.k + c.y <= height + 1e-9)
  }
})
test('node repositioning is bounded and collision-aware without modifying source positions', () => {
  const p = new Map([['A', Object.freeze({ x: 200, y: 180 })], ['B', Object.freeze({ x: 530, y: 360 })]])
  const before = JSON.stringify([...p])
  assert.equal(moveGraphNode(p, 'A', { x: 500, y: 350 }, 1080, 720), null)
  assert.equal(moveGraphNode(p, 'missing', { x: 100, y: 100 }, 1080, 720), null)
  assert.equal(moveGraphNode(p, 'A', { x: NaN, y: 100 }, 1080, 720), null)
  assert.deepEqual(moveGraphNode(p, 'A', { x: -200, y: 900 }, 1080, 720), { x: 104, y: 660 })
  assert.deepEqual(moveGraphNode(p, 'A', { x: 220, y: 200 }, 1080, 720), { x: 220, y: 200 })
  assert.equal(JSON.stringify([...p]), before)
})
test('actual validated graph routes retain endpoints, avoid unrelated node cards and separate parallel labels', () => {
  const extraction = extractDeterministicGraph().extraction
  const { safeGraph, outgoingPayload } = prepareEvidenceBackedGraph({ extraction, sourceText: SYNTHETIC_GRAPH_DOCUMENT })
  const before = JSON.stringify(safeGraph), layout = layoutGraph(safeGraph.nodes, safeGraph.edges), occupied = []
  safeGraph.edges.forEach((edge, index) => {
    const peers = safeGraph.edges.map((e, i) => ({ e, i })).filter(({ e }) => [edge.source, edge.target].includes(e.source) && [edge.source, edge.target].includes(e.target))
    const rank = peers.findIndex(p => p.i === index)
    const bend = peers.length > 1 ? (rank - (peers.length - 1) / 2) * 220 * (edge.source < edge.target ? 1 : -1) : (index % 3 - 1) * 45
    const route = routeGraphEdge(edge, layout.positions, bend, layout.width, layout.height, occupied)
    assert.ok(route, 'every validated edge must be routed')
    for (let i = 1; i < 80; i++) {
      const p = pointOnCurve(route, i / 80)
      for (const [id, other] of layout.positions) if (id !== edge.source && id !== edge.target) {
        assert.ok(Math.abs(p.x - other.x) >= 84 || Math.abs(p.y - other.y) >= 40, edge.type + ' intersects ' + id)
      }
    }
    for (const label of occupied) assert.ok(Math.abs(route.label.x - label.x) >= (route.label.width + label.width) / 2 || Math.abs(route.label.y - label.y) >= 24, 'labels must not collide for the approved fixture')
    occupied.push(route.label)
  })
  assert.equal(JSON.stringify(safeGraph), before)
  assert.equal(JSON.stringify(safeGraph), outgoingPayload)
})
test('compact real graph layout keeps all seven node cards separate and inside a portrait canvas', () => {
  const extraction = extractDeterministicGraph().extraction
  const { safeGraph } = prepareEvidenceBackedGraph({ extraction, sourceText: SYNTHETIC_GRAPH_DOCUMENT })
  const { positions, width, height } = layoutGraph(safeGraph.nodes, safeGraph.edges, { compact: true })
  assert.equal(positions.size, safeGraph.nodes.length)
  assert.ok(width < height)
  for (const p of positions.values()) assert.ok(p.x >= 84 && p.x <= width - 84 && p.y >= 40 && p.y <= height - 40)
  const entries = [...positions.values()]
  for (let a = 0; a < entries.length; a++) for (let b = a + 1; b < entries.length; b++) {
    assert.ok(Math.abs(entries[a].x - entries[b].x) >= 168 || Math.abs(entries[a].y - entries[b].y) >= 80)
  }
})
test('responsive enlarged edge labels do not overlap in the actual phone and tablet graph', () => {
  const extraction = extractDeterministicGraph().extraction
  const { safeGraph } = prepareEvidenceBackedGraph({ extraction, sourceText: SYNTHETIC_GRAPH_DOCUMENT })
  for (const [width, height, compact] of [[286, 668, true], [726, 558, false], [1072, 608, false]]) {
    const layout = layoutGraph(safeGraph.nodes, safeGraph.edges, { compact })
    const camera = fitGraphCamera(layout.positions, width, height)
    const font = Math.min(20, Math.max(12, 12 / camera.k)), occupied = []
    safeGraph.edges.forEach((edge, index) => {
      const peers = safeGraph.edges.map((e, i) => ({ e, i })).filter(({ e }) => [edge.source, edge.target].includes(e.source) && [edge.source, edge.target].includes(e.target))
      const rank = peers.findIndex(p => p.i === index)
      const bend = peers.length > 1 ? (rank - (peers.length - 1) / 2) * 220 * (edge.source < edge.target ? 1 : -1) : (index % 3 - 1) * 45
      const route = routeGraphEdge(edge, layout.positions, bend, layout.width, layout.height, occupied, font)
      for (const node of layout.positions.values()) assert.ok(Math.abs(route.label.x - node.x) >= 84 + route.label.width / 2 || Math.abs(route.label.y - node.y) >= 40 + route.label.height / 2, 'enlarged label must not cover an actual node card')
      for (const old of occupied) assert.ok(Math.abs(route.label.x - old.x) >= (route.label.width + old.width) / 2 || Math.abs(route.label.y - old.y) >= (route.label.height + old.height) / 2, 'enlarged ' + edge.type + ' label overlaps at ' + width)
      occupied.push(route.label)
    })
  }
})
