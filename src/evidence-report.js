import { DEFAULT_GRAPH_RELATIONSHIP_TYPES } from './graph-schema.js'
import { EvidenceProvenance } from './evidence.js'
import {
  LOCAL_ANALYSIS_FALLBACK_REASONS,
  LocalAnalysisEngine,
  localAnalysisEngineLabel,
} from './local-analysis.js'

export const EVIDENCE_REPORT_SCHEMA = 'veil-proof-evidence-report/v1'
export const EVIDENCE_SOURCE_SCHEMA = 'veil-proof-evidence-receipt/v1'

const ROUTES = new Set([
  'LOCAL_ONLY',
  'ON_DEVICE',
  'CLOUD',
  'CLOUD_FAILED',
  'LOCAL_ATTEMPT_FAILED',
])
const DELIVERIES = new Set([
  'NOT_ATTEMPTED',
  'SENDER_RETURNED',
  'UNKNOWN_ON_FAILURE',
  'UNEXPECTED_SDK_SOURCE',
])
const RESPONSE_VALIDATIONS = new Set(['NOT_CHECKED', 'VALIDATED', 'INVALID'])
const INFERENCE_SOURCES = new Set(['on_device', 'in_cloud'])
const DEVICE_STATES = new Set([
  'AVAILABLE',
  'UNAVAILABLE',
  'DOWNLOAD_REQUIRED',
  'BLOCKED',
  'VERIFIED_ON_DEVICE',
])
const APP_CHECK_PROVIDERS = new Set(['none', 'debug', 'recaptcha-enterprise'])
const HEADER_SOURCES = new Set(['CDP_NETWORK', 'NODE_FETCH_OPTIONS', 'MOCK_HTTP_RECEIVER'])
const AUDIT_STATUSES = new Set(['SENT', 'FAILED', 'BLOCKED'])
const PROVENANCE_VALUES = new Set(Object.values(EvidenceProvenance))
const PRIVACY_GUARD_SCOPES = new Set([
  'EXACT_OUTGOING_PAYLOAD + REHYDRATION_MAP',
  'EXACT_OUTGOING_PAYLOAD',
])
const HASH_PATTERN = /^[0-9a-f]{64}$/
const UUID_PATTERN = /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i
const ISO_PATTERN = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/
const EDGE_ID_PATTERN = /^(?:PERSON|COMPANY)_\d{3,}$/
const GRAPH_NODE_TYPES = new Set(['PERSON', 'COMPANY'])
const MAX_GRAPH_NODES = 60
const MAX_GRAPH_EDGES = 120

function choose(value, allowed, fallback = null) {
  return allowed.has(value) ? value : fallback
}

function hash(value) {
  return typeof value === 'string' && HASH_PATTERN.test(value) ? value : null
}

function iso(value) {
  return typeof value === 'string' && ISO_PATTERN.test(value) && !Number.isNaN(Date.parse(value))
    ? value
    : null
}

function count(value, maximum = 100000) {
  return Number.isInteger(value) && value >= 0 && value <= maximum ? value : null
}

function boolean(value) {
  return value === true ? true : value === false ? false : null
}

function model(value) {
  return typeof value === 'string' && /^[A-Za-z0-9._:/-]{1,80}$/.test(value) ? value : 'unknown'
}

function provenance(value) {
  return PROVENANCE_VALUES.has(value) ? value : EvidenceProvenance.UNVERIFIED
}

function provenanceText(value) {
  switch (value) {
    case EvidenceProvenance.DETERMINISTIC_LOCAL:
      return 'DETERMINISTIC LOCAL / NOT GEMINI NANO'
    case EvidenceProvenance.SDK_REPORTED:
      return 'SDK-REPORTED / LIVE SDK ATTRIBUTION'
    case EvidenceProvenance.MOCK:
      return 'MOCK / NOT A LIVE VERIFICATION'
    case EvidenceProvenance.APP_AUDIT:
      return 'APP AUDIT / LOCALLY OBSERVED, NOT NETWORK ATTESTATION'
    case EvidenceProvenance.BLOCKED:
      return 'BLOCKED / NO SUCCESSFUL EVIDENCE'
    default:
      return 'UNVERIFIED / NO SDK ATTRIBUTION'
  }
}

function localAnalysis(value) {
  const engine = Object.values(LocalAnalysisEngine).includes(value?.engine) ? value.engine : null
  if (!engine) return null
  const fallback = value?.fallback?.used === true &&
    value.fallback.from === LocalAnalysisEngine.GEMINI_NANO &&
    value.fallback.to === LocalAnalysisEngine.DETERMINISTIC_LOCAL &&
    LOCAL_ANALYSIS_FALLBACK_REASONS.has(value.fallback.reason)
    ? {
        used: true,
        from: value.fallback.from,
        to: value.fallback.to,
        reason: value.fallback.reason,
      }
    : null
  return {
    engine,
    engineLabel: localAnalysisEngineLabel(engine),
    fallback,
  }
}

function privacyGuard(value) {
  if (!value || value.status !== 'PASSED' || value.source !== 'APP_AUDIT' ||
      !PRIVACY_GUARD_SCOPES.has(value.scope) || !iso(value.checkedAt)) {
    return {
      status: 'NOT INCLUDED',
      checkedAt: null,
      source: null,
      scope: null,
      note: 'No receipt-backed clean-scan status was provided. No PASS is claimed.',
    }
  }
  return {
    status: 'PASSED',
    checkedAt: value.checkedAt,
    source: 'APP_AUDIT',
    scope: value.scope,
    note: 'Verified clean scan recorded during review preparation. App audit, not independent attestation.',
  }
}

function validatedEdge(value) {
  if (!value || typeof value.source !== 'string' || typeof value.target !== 'string' ||
      value.source === value.target ||
      !EDGE_ID_PATTERN.test(value.source) || !EDGE_ID_PATTERN.test(value.target) ||
      !DEFAULT_GRAPH_RELATIONSHIP_TYPES.includes(value.relationship)) return null
  return {
    source: value.source,
    relationship: value.relationship,
    target: value.target,
  }
}

function safeGraphProjection(value) {
  if (!value || typeof value !== 'object' ||
      !Array.isArray(value.nodes) || !Array.isArray(value.edges) ||
      value.nodes.length === 0 ||
      value.nodes.length > MAX_GRAPH_NODES ||
      value.edges.length > MAX_GRAPH_EDGES) return null

  const seen = new Set()
  const nodes = []
  for (const item of value.nodes) {
    if (!item || typeof item !== 'object' || !GRAPH_NODE_TYPES.has(item.type)) return null
    if (typeof item.id !== 'string' || !EDGE_ID_PATTERN.test(item.id) || seen.has(item.id)) return null
    seen.add(item.id)
    nodes.push({ id: item.id, type: item.type, label: item.id })
  }

  const edges = []
  for (const item of value.edges) {
    if (!item || typeof item !== 'object') return null
    if (!seen.has(item.source) || !seen.has(item.target) || item.source === item.target) return null
    if (!DEFAULT_GRAPH_RELATIONSHIP_TYPES.includes(item.type)) return null
    edges.push({
      source: item.source,
      relationship: item.type,
      target: item.target,
      confidence: item.confidence === 'ambiguous' ? 'ambiguous' : 'explicit',
    })
  }
  if (edges.length === 0) return null
  return { nodes, edges }
}

function onDevice(value) {
  if (!value || typeof value !== 'object') return null
  return {
    state: choose(value.state, DEVICE_STATES, 'BLOCKED'),
    provenance: provenance(value.provenance),
    inferenceSource: choose(value.inferenceSource, INFERENCE_SOURCES),
    responseValidation: choose(value.responseValidation, RESPONSE_VALIDATIONS, 'NOT_CHECKED'),
    modelVersion: 'UNVERIFIED',
    offlineProof: 'NOT_ESTABLISHED',
    initializationAttempts: count(value.initializationAttempts, 10),
    generationAttempts: count(value.generationAttempts, 10),
    initialized: boolean(value.initialized),
  }
}

function audit(value) {
  if (!value || typeof value !== 'object') return null
  return {
    requestId: typeof value.requestId === 'string' && UUID_PATTERN.test(value.requestId)
      ? value.requestId
      : null,
    status: choose(value.status, AUDIT_STATUSES),
    latencyMs: count(value.latencyMs, 600000),
    model: model(value.model),
    attempts: count(value.attempts, 10),
    totalAttempts: count(value.totalAttempts, 10),
    retryEligible: value.retryEligible === true,
    retryStatuses: Array.isArray(value.retryStatuses)
      ? value.retryStatuses.filter((status) => Number.isInteger(status) && status >= 100 && status <= 599)
      : [],
    provenance: provenance(value.provenance),
  }
}

function decisionFor({ route, cloudPayloadSent, egressAttempts, responseValidation, fallback }) {
  if (route === 'LOCAL_ONLY') {
    if (fallback?.used && cloudPayloadSent === false && egressAttempts === 0) {
      return 'LOCAL FALLBACK / deterministic engine completed; no cloud sender was called'
    }
    return cloudPayloadSent === false && egressAttempts === 0
      ? 'LOCAL ONLY / no cloud sender was called'
      : 'LOCAL ONLY / earlier sender delivery remains unknown'
  }
  if (route === 'ON_DEVICE') return 'ON-DEVICE RESULT / no cloud sender was called'
  if (route === 'CLOUD_FAILED') return 'CLOUD FAILED / delivery unknown after sender failure'
  if (route === 'LOCAL_ATTEMPT_FAILED') return 'LOCAL ATTEMPT FAILED / no verified result'
  if (route === 'CLOUD') {
    if (responseValidation === 'VALIDATED') return 'CLOUD RESULT / response validated'
    if (responseValidation === 'INVALID') return 'CLOUD RESPONSE INVALID / no result trusted'
    return 'CLOUD ATTEMPT / response validation not completed'
  }
  return 'EVIDENCE RECORDED / route unknown'
}

function provenClaims({ route, cloudPayloadSent, egressAttempts, responseValidation, guard, localProvenance, onDeviceEvidence, localAnalysisEvidence }) {
  const claims = [
    'The synthetic case was processed locally by the deterministic extractor.',
  ]
  if (guard.status === 'PASSED') {
    claims.push('The exact outgoing payload passed the local leak scan during review preparation.')
  }
  if (egressAttempts === 0 && cloudPayloadSent === false) {
    claims.push('No cloud sender was called for this decision.')
  }
  if (egressAttempts > 0) {
    claims.push(`The app recorded ${egressAttempts} sender attempt(s) for the approved exact bytes.`)
  }
  if (responseValidation === 'VALIDATED') {
    claims.push(route === 'CLOUD' && localProvenance === EvidenceProvenance.MOCK
      ? 'The mock response matched the reviewed graph; it is not live verification.'
      : 'The returned edge matched the reviewed graph and passed local validation.')
  }
  if (onDeviceEvidence?.provenance === EvidenceProvenance.SDK_REPORTED &&
      onDeviceEvidence.inferenceSource === 'on_device') {
    claims.push('The SDK attributed the selected edge to on-device inference.')
  }
  if (localAnalysisEvidence?.fallback?.used === true) {
    claims.push('A bounded local model attempt did not produce a verified result; the deterministic local engine selected an edge already present in the reviewed graph. This fallback is not Gemini Nano inference.')
  }
  return claims
}

function summaryText({ route, decision, graph, consent, guard, fallback }) {
  const graphText = graph
    ? ` and prepared ${graph.nodes} pseudonymous nodes with ${graph.edges} directed relationships`
    : ''
  const egressText = consent.egressAttempts === 0 && consent.cloudPayloadSent === false
    ? 'No cloud sender was called.'
    : `${consent.egressAttempts} sender attempt(s) were recorded; delivery is ${consent.delivery}.`
  return [
    `The deterministic local extractor processed the synthetic case${graphText}.`,
    fallback?.used
      ? 'The local model was not available or did not return a verified result, so the deterministic local engine completed the analysis. Gemini Nano is not claimed for this fallback.'
      : null,
    `The app selected ${route}: ${decision}.`,
    guard.status === 'PASSED'
      ? 'The exact outgoing payload passed the local leak scan during review preparation.'
      : 'No receipt-backed clean-scan PASS is included.',
    egressText,
    'This sanitized PDF is not signed or independently attested; keep the JSON receipt as the canonical machine-readable artifact.',
  ].filter(Boolean).join(' ')
}

export function buildEvidenceReport(evidence) {
  if (!evidence || evidence.schema !== EVIDENCE_SOURCE_SCHEMA) {
    throw new TypeError('A sanitized evidence receipt is required to build the report.')
  }
  const payloadHash = hash(evidence.payloadHash)
  if (!payloadHash) {
    throw new TypeError('The evidence receipt must include a SHA-256 payload hash.')
  }

  const route = choose(evidence.route, ROUTES, 'UNKNOWN')
  const delivery = choose(evidence.delivery, DELIVERIES, 'UNKNOWN')
  const responseValidation = choose(
    evidence.responseValidation,
    RESPONSE_VALIDATIONS,
    'NOT_CHECKED',
  )
  const cloudPayloadSent = boolean(evidence.cloudPayloadSent)
  const egressAttempts = count(evidence.egressAttempts, 100) ?? 0
  const localProvenance = provenance(evidence.localProvenance)
  const cloudProvenance = evidence.cloudProvenance === null ||
    evidence.cloudProvenance === undefined
    ? null
    : provenance(evidence.cloudProvenance)
  const overallProvenance = provenance(evidence.provenance)
  const onDeviceEvidence = onDevice(evidence.onDevice)
  const localAnalysisEvidence = localAnalysis({
    engine: evidence.analysisEngine,
    fallback: evidence.fallback,
  })
  const guard = privacyGuard(evidence.privacyGuard)
  const graphProjection = safeGraphProjection(evidence.graphProjection)
  const graph = graphProjection
    ? { nodes: graphProjection.nodes.length, edges: graphProjection.edges.length }
    : evidence.graphSummary &&
        Number.isInteger(evidence.graphSummary.nodes) &&
        Number.isInteger(evidence.graphSummary.edges)
      ? {
          nodes: count(evidence.graphSummary.nodes),
          edges: count(evidence.graphSummary.edges),
        }
      : null
  const auditEntry = audit(evidence.audit)
  const edge = validatedEdge(evidence.validatedEdge)
  const appCheck = evidence.appCheck && typeof evidence.appCheck === 'object'
    ? {
        verified: evidence.appCheck.verified === true,
        provider: choose(evidence.appCheck.provider, APP_CHECK_PROVIDERS, 'none'),
        networkHeaderObserved: evidence.appCheck.networkHeaderObserved === true,
        networkHeaderSource: choose(evidence.appCheck.networkHeaderSource, HEADER_SOURCES),
        provenance: EvidenceProvenance.APP_AUDIT,
      }
    : {
        verified: false,
        provider: 'none',
        networkHeaderObserved: false,
        networkHeaderSource: null,
        provenance: EvidenceProvenance.APP_AUDIT,
      }

  const classRows = [
    { scope: 'Local processing', value: provenanceText(localProvenance) },
    ...(localAnalysisEvidence
      ? [{ scope: 'Local analysis engine', value: localAnalysisEvidence.engineLabel }]
      : []),
    {
      scope: 'On-device evidence',
      value: onDeviceEvidence
        ? provenanceText(onDeviceEvidence.provenance)
        : 'NOT INCLUDED',
    },
    {
      scope: 'Cloud evidence',
      value: cloudProvenance ? provenanceText(cloudProvenance) : 'NOT ATTEMPTED',
    },
    { scope: 'Overall receipt', value: provenanceText(overallProvenance) },
  ]

  const decision = decisionFor({
    route,
    cloudPayloadSent,
    egressAttempts,
    responseValidation,
    fallback: localAnalysisEvidence?.fallback,
  })
  const summary = {
    narrative: summaryText({
      route,
      decision,
      graph,
      consent: { cloudPayloadSent, egressAttempts, delivery },
      guard,
      fallback: localAnalysisEvidence?.fallback,
    }),
    metrics: [
      { label: 'Selected route', value: route },
      {
        label: 'Reviewed graph',
        value: graph ? `${graph.nodes} nodes / ${graph.edges} relationships` : 'Not included',
      },
      { label: 'Sender attempts', value: String(egressAttempts) },
      { label: 'Privacy guard', value: guard.status },
      { label: 'Response validation', value: responseValidation },
    ],
  }

  const report = {
    schema: EVIDENCE_REPORT_SCHEMA,
    sourceSchema: evidence.schema,
    generatedAt: iso(evidence.exportedAt),
    case: {
      name: 'Synthetic G2 workbench case',
      kind: 'AUTHORED SYNTHETIC / DETERMINISTIC LOCAL EXTRACTION',
    },
    route,
    decision,
    summary,
    payload: {
      algorithm: evidence.payloadHashAlgorithm === 'SHA-256' ? 'SHA-256' : null,
      hash: payloadHash,
      boundaryHash: hash(evidence.boundaryPayloadHash),
      hashMatch: boolean(evidence.payloadHashMatch),
    },
    graph,
    graphProjection,
    consent: {
      exactBytesReviewed: true,
      cloudPayloadSent,
      egressAttempts,
      delivery,
      responseValidation,
    },
    privacyGuard: guard,
    provenance: {
      local: provenanceText(localProvenance),
      localCode: localProvenance,
      cloud: cloudProvenance ? provenanceText(cloudProvenance) : 'NOT ATTEMPTED',
      cloudCode: cloudProvenance,
      overall: provenanceText(overallProvenance),
      overallCode: overallProvenance,
      onDevice: onDeviceEvidence ? provenanceText(onDeviceEvidence.provenance) : 'NOT INCLUDED',
      inferenceSource: choose(evidence.inferenceSource, INFERENCE_SOURCES),
      classes: classRows,
    },
    onDevice: onDeviceEvidence,
    localAnalysis: localAnalysisEvidence,
    cloud: {
      attempted: egressAttempts > 0,
      audit: auditEntry,
      validatedEdge: edge,
    },
    appCheck,
    proven: provenClaims({
      route,
      cloudPayloadSent,
      egressAttempts,
      responseValidation,
      guard,
      localProvenance,
      onDeviceEvidence,
      localAnalysisEvidence,
    }),
    notProven: [
      'Anonymity, non-reidentifiability, or legal compliance.',
      'Hosted App Check enforcement or network-header presence without independent DevTools observation.',
      'Exact Gemini Nano model version, Nano 4, or offline operation.',
      'Provider-side behavior beyond SDK attribution and the app\'s local observations.',
      ...(localAnalysisEvidence?.fallback?.used
        ? ['That the deterministic fallback is Gemini Nano, a generative model, or AI inference.']
        : []),
      'That this PDF is signed or independently attested.',
    ],
    verification: [
      'Compare this SHA-256 with the reviewed payload and the downloaded JSON receipt.',
      'Use DevTools → Network for any separately authorized request; this PDF is not network attestation.',
      'Keep the sanitized JSON receipt with this PDF. The JSON remains the canonical machine-readable artifact.',
    ],
    note: 'Sanitized report. Original labels, payload bytes, prompts, tokens, raw errors, and the rehydration map are not included.',
  }

  return report
}

function node(tag, className, text) {
  const element = document.createElement(tag)
  if (className) element.className = className
  if (text !== undefined) element.textContent = text
  return element
}

function facts(rows, className = '') {
  const list = node('dl', `print-facts ${className}`.trim())
  for (const [term, value] of rows) {
    const row = node('div', 'print-fact')
    row.append(node('dt', '', term), node('dd', '', String(value ?? 'NOT INCLUDED')))
    list.append(row)
  }
  return list
}

function metricsGrid(metrics) {
  const grid = node('div', 'print-metrics')
  for (const item of metrics ?? []) {
    const card = node('div', 'print-metric')
    card.append(node('span', 'print-metric-label', item.label), node('strong', '', item.value))
    grid.append(card)
  }
  return grid
}

function svgNode(tag, attributes = {}, text) {
  const element = document.createElementNS('http://www.w3.org/2000/svg', tag)
  for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, String(value))
  if (text !== undefined) element.textContent = text
  return element
}

function graphSvg(projection) {
  if (!projection || projection.nodes.length > 60) return null
  const people = projection.nodes.filter((item) => item.type === 'PERSON')
  const companies = projection.nodes.filter((item) => item.type === 'COMPANY')
  if (people.length > 8 || companies.length > 4) return null

  const width = 660
  const height = 410
  const halfWidth = 62
  const halfHeight = 18
  const centers = new Map()
  const personX = companies.length ? 105 : 330
  const companyX = people.length ? 555 : 330
  const personGap = people.length > 1 ? Math.min(54, 260 / (people.length - 1)) : 0
  const companyGap = companies.length > 1 ? Math.min(60, 150 / (companies.length - 1)) : 0
  const personStart = 195 - (personGap * (people.length - 1)) / 2
  const companyStart = 195 - (companyGap * (companies.length - 1)) / 2
  people.forEach((item, index) => {
    centers.set(item.id, { x: personX, y: personStart + personGap * index, type: 'PERSON' })
  })
  companies.forEach((item, index) => {
    centers.set(item.id, { x: companyX, y: companyStart + companyGap * index, type: 'COMPANY' })
  })

  const svg = svgNode('svg', {
    class: 'print-graph-svg',
    viewBox: `0 0 ${width} ${height}`,
    role: 'img',
    'aria-label': 'Sanitized pseudonymous relationship graph',
  })
  svg.append(
    svgNode('title', { id: 'print-graph-title' }, 'Sanitized relationship graph'),
    svgNode('desc', { id: 'print-graph-desc' },
      `${projection.nodes.length} pseudonymous nodes and ${projection.edges.length} directed relationships. Original labels are not included.`),
  )
  const defs = svgNode('defs')
  const marker = svgNode('marker', {
    id: 'print-graph-arrow',
    viewBox: '0 0 8 8',
    refX: '7',
    refY: '4',
    markerWidth: '7',
    markerHeight: '7',
    orient: 'auto-start-reverse',
  })
  marker.append(svgNode('path', { d: 'M0,0 L8,4 L0,8 Z', fill: '#374151' }))
  defs.append(marker)
  svg.append(defs)

  const groups = new Map()
  for (const edge of projection.edges) {
    const key = `${edge.source}->${edge.target}`
    const group = groups.get(key) ?? []
    group.push(edge)
    groups.set(key, group)
  }

  const pointOnCurve = (route, t) => ({
    x: (1 - t) ** 2 * route.sx + 2 * (1 - t) * t * route.cx + t * t * route.tx,
    y: (1 - t) ** 2 * route.sy + 2 * (1 - t) * t * route.cy + t * t * route.ty,
  })
  const borderPoint = (center, toward, padding) => {
    const dx = toward.x - center.x
    const dy = toward.y - center.y
    const t = Math.min(
      dx === 0 ? Infinity : (halfWidth + padding) / Math.abs(dx),
      dy === 0 ? Infinity : (halfHeight + padding) / Math.abs(dy),
    )
    return { x: center.x + dx * t, y: center.y + dy * t }
  }
  const occupiedLabels = []

  for (const group of groups.values()) {
    group.forEach((edge, index) => {
      const source = centers.get(edge.source)
      const target = centers.get(edge.target)
      if (!source || !target) return
      const dx = target.x - source.x
      const dy = target.y - source.y
      const length = Math.hypot(dx, dy) || 1
      const normalX = -dy / length
      const normalY = dx / length
      const obstacles = [...centers]
        .filter(([id]) => id !== edge.source && id !== edge.target)
        .map(([, center]) => center)
      const baseBend = group.length > 1 ? (index - (group.length - 1) / 2) * 18 : 0
      const candidates = [...new Set([
        baseBend,
        baseBend - 70,
        baseBend + 70,
        baseBend - 120,
        baseBend + 120,
        baseBend - 170,
        baseBend + 170,
      ])]
      let best
      for (const bend of candidates) {
        const cx = (source.x + target.x) / 2 + normalX * bend
        const cy = (source.y + target.y) / 2 + normalY * bend
        const start = borderPoint(source, { x: cx, y: cy }, 4)
        const end = borderPoint(target, { x: cx, y: cy }, 10)
        const route = { sx: start.x, sy: start.y, tx: end.x, ty: end.y, cx, cy }
        let penalty = Math.abs(bend) * 0.05
        for (let step = 1; step < 40; step++) {
          const point = pointOnCurve(route, step / 40)
          if (obstacles.some((node) =>
            Math.abs(point.x - node.x) < halfWidth + 8 &&
            Math.abs(point.y - node.y) < halfHeight + 8)) penalty += 100
          if (point.x < 10 || point.x > width - 10 || point.y < 10 || point.y > height - 10) penalty += 100
        }
        if (!best || penalty < best.penalty) best = { ...route, penalty }
        if (penalty === 0) break
      }
      if (!best) return
      svg.append(svgNode('path', {
        class: 'print-graph-edge',
        'data-source': edge.source,
        'data-target': edge.target,
        d: `M ${best.sx} ${best.sy} Q ${best.cx} ${best.cy} ${best.tx} ${best.ty}`,
        fill: 'none',
        stroke: '#4B5563',
        'stroke-width': '1.1',
        'stroke-linecap': 'round',
        'marker-end': 'url(#print-graph-arrow)',
      }))

      let chosen
      for (const t of [0.5, 0.35, 0.65, 0.25, 0.75, 0.15, 0.85]) {
        const point = pointOnCurve(best, t)
        const tangentX = 2 * (1 - t) * (best.cx - best.sx) + 2 * t * (best.tx - best.cx)
        const tangentY = 2 * (1 - t) * (best.cy - best.sy) + 2 * t * (best.ty - best.cy)
        const tangentLength = Math.hypot(tangentX, tangentY) || 1
        const offsetX = -tangentY / tangentLength
        const offsetY = tangentX / tangentLength
        const labelWidth = Math.max(20, edge.relationship.length * 3.6 + 6)
        const labelHeight = 9
        for (const shift of [9, -9, 0, 18, -18, 27, -27]) {
          for (const yShift of [0, -4, 4, -8, 8]) {
            const lx = point.x + offsetX * shift
            const ly = point.y + offsetY * shift + yShift
            let cost = Math.abs(shift) * 0.4 + Math.abs(yShift) * 0.2
            if (lx - labelWidth / 2 < 8 || lx + labelWidth / 2 > width - 8 ||
                ly - labelHeight / 2 < 8 || ly + labelHeight / 2 > height - 8) cost += 600
            for (const node of centers.values()) {
              if (Math.abs(lx - node.x) < halfWidth + labelWidth / 2 + 2 &&
                  Math.abs(ly - node.y) < halfHeight + labelHeight / 2 + 2) cost += 300
            }
            for (const label of occupiedLabels) {
              if (Math.abs(lx - label.x) < (labelWidth + label.width) / 2 + 4 &&
                  Math.abs(ly - label.y) < (labelHeight + label.height) / 2 + 4) cost += 500
            }
            if (!chosen || cost < chosen.cost) {
              chosen = { x: lx, y: ly, width: labelWidth, height: labelHeight, cost }
            }
            if (cost === 0) break
          }
          if (chosen?.cost === 0) break
        }
      }
      occupiedLabels.push(chosen)
      svg.append(svgNode('text', {
        x: chosen.x,
        y: chosen.y + 2.3,
        'text-anchor': 'middle',
        class: 'print-graph-edge-label',
      }, edge.relationship))
    })
  }

  for (const item of projection.nodes) {
    const center = centers.get(item.id)
    if (!center) continue
    const group = svgNode('g', { class: 'print-graph-node' })
    group.append(
      svgNode('title', {}, item.id),
      svgNode('rect', {
        x: center.x - halfWidth,
        y: center.y - halfHeight,
        width: halfWidth * 2,
        height: halfHeight * 2,
        rx: '7',
        fill: item.type === 'PERSON' ? '#E8F0FF' : '#F0EAFE',
        stroke: item.type === 'PERSON' ? '#799BFF' : '#B49AFF',
        'stroke-width': '1.2',
      }),
      svgNode('text', {
        x: center.x,
        y: center.y + 1,
        'text-anchor': 'middle',
        class: 'print-graph-node-label',
      }, item.id),
      svgNode('text', {
        x: center.x,
        y: center.y + 10,
        'text-anchor': 'middle',
        class: 'print-graph-node-type',
      }, item.type),
    )
    svg.append(group)
  }

  svg.append(
    svgNode('rect', { x: 18, y: 374, width: 10, height: 10, rx: '2', fill: '#E8F0FF', stroke: '#799BFF' }),
    svgNode('text', { x: 34, y: 383, class: 'print-graph-legend' }, 'Person'),
    svgNode('rect', { x: 90, y: 374, width: 10, height: 10, rx: '2', fill: '#F0EAFE', stroke: '#B49AFF' }),
    svgNode('text', { x: 106, y: 383, class: 'print-graph-legend' }, 'Company'),
    svgNode('line', { x1: 190, y1: 379, x2: 220, y2: 379, stroke: '#4B5563', 'stroke-width': '1.2', 'marker-end': 'url(#print-graph-arrow)' }),
    svgNode('text', { x: 226, y: 383, class: 'print-graph-legend' }, 'Directed relationship'),
  )
  return svg
}

function evidenceTable(projection) {
  const table = node('table', 'print-table')
  const caption = node('caption', '', 'Receipt-backed pseudonymous relationships')
  const head = node('thead')
  const headRow = node('tr')
  for (const label of ['Source', 'Relationship', 'Target', 'Confidence']) {
    headRow.append(node('th', '', label))
  }
  head.append(headRow)
  const body = node('tbody')
  for (const edge of projection.edges) {
    const row = node('tr')
    row.append(
      node('td', '', edge.source),
      node('td', '', edge.relationship),
      node('td', '', edge.target),
      node('td', '', edge.confidence),
    )
    body.append(row)
  }
  table.append(caption, head, body)
  return table
}

function section(kicker, title, body) {
  const block = node('section', 'print-section')
  block.append(node('p', 'print-kicker', kicker), node('h2', '', title), body)
  return block
}

function list(items) {
  const element = node('ul', 'print-list')
  for (const item of items) element.append(node('li', '', item))
  return element
}

export function renderEvidenceReport(container, report) {
  container.replaceChildren()
  const article = node('article', report.localAnalysis?.fallback?.used ? 'print-document print-fallback' : 'print-document')
  article.setAttribute('aria-label', 'Sanitized VEIL PROOF evidence report')

  const header = node('header', 'print-header')
  header.append(
    node('p', 'print-kicker', 'VEIL PROOF / SANITIZED PRIVACY ANALYSIS'),
    node('h1', 'print-title', 'Privacy & Relationship Analysis Report'),
    node('p', 'print-subtitle', `${report.case.name} · ${report.case.kind}`),
  )
  const meta = node('div', 'print-meta')
  meta.append(
    node('span', '', `Generated: ${report.generatedAt ?? 'UNVERIFIED'}`),
    node('span', '', `Report schema: ${report.schema}`),
    node('span', '', `Receipt schema: ${report.sourceSchema}`),
  )
  header.append(meta)
  article.append(header)

  const decision = node('div', 'print-decision')
  decision.append(
    node('strong', '', report.decision),
    node('span', '', `Route: ${report.route}`),
    node('span', '', `Privacy guard: ${report.privacyGuard.status}`),
  )
  article.append(decision)

  const summaryBody = node('div', 'print-summary')
  summaryBody.append(
    node('p', 'print-lede', report.summary?.narrative ?? report.decision),
    metricsGrid(report.summary?.metrics),
  )
  article.append(section('01 / EXECUTIVE SUMMARY', 'Decision at a glance', summaryBody))

  const graphBody = node('div', 'print-graph-block')
  if (report.graphProjection) {
    const visual = graphSvg(report.graphProjection)
    if (visual) graphBody.append(visual)
    graphBody.append(evidenceTable(report.graphProjection))
  } else {
    graphBody.append(node('p', 'print-notice', report.graph
      ? 'Sanitized graph counts are included, but a safe visual projection was not available.'
      : 'No sanitized graph was included in this receipt.'))
  }
  const caseBody = node('div', 'print-case-graph')
  caseBody.append(
    facts([
      ['Case', report.case.name],
      ['Case type', report.case.kind],
      ['Selected route', report.route],
      ['Graph nodes', report.graph?.nodes ?? 'NOT INCLUDED'],
      ['Graph relationships', report.graph?.edges ?? 'NOT INCLUDED'],
      ['Local provenance', report.provenance.local],
      ...(report.localAnalysis
        ? [
            ['Local analysis engine', report.localAnalysis.engineLabel],
            ['Local fallback', report.localAnalysis.fallback?.used
              ? `${report.localAnalysis.fallback.from} -> ${report.localAnalysis.fallback.to} (${report.localAnalysis.fallback.reason})`
              : 'NOT USED'],
          ]
        : []),
    ], 'print-facts-compact'),
    graphBody,
  )
  article.append(section('02 / CASE & GRAPH', 'What was reviewed locally', caseBody))

  const decisionBody = node('div', 'print-two-col print-two-col-facts')
  decisionBody.append(
    facts([
      ['Selected route', report.route],
      ['Decision', report.decision],
      ['Cloud payload sent', report.consent.cloudPayloadSent === null ? 'UNKNOWN' : report.consent.cloudPayloadSent],
      ['Sender attempts', report.consent.egressAttempts],
      ['Delivery', report.consent.delivery],
      ['Response validation', report.consent.responseValidation],
      ['Exact bytes reviewed', report.consent.exactBytesReviewed ? 'YES' : 'NOT RECORDED'],
      ['Payload hash algorithm', report.payload.algorithm ?? 'NOT INCLUDED'],
    ]),
    facts([
      ['Reviewed SHA-256', report.payload.hash],
      ['Boundary SHA-256', report.payload.boundaryHash ?? 'No sender attempt'],
      ['Local hash comparison', report.payload.hashMatch === null ? 'Not applicable' : report.payload.hashMatch ? 'Match' : 'MISMATCH'],
      ['Privacy guard status', report.privacyGuard.status],
      ['Privacy guard source', report.privacyGuard.source ?? 'NOT INCLUDED'],
      ['Privacy guard checked at', report.privacyGuard.checkedAt ?? 'NOT INCLUDED'],
      ['Privacy guard scope', report.privacyGuard.scope ?? 'NOT INCLUDED'],
      ['Privacy guard note', report.privacyGuard.note],
    ]),
  )
  article.append(section('03 / PRIVACY DECISION', 'Exact bytes, route, and guard', decisionBody))

  const cloudRows = [
    ['Cloud evidence', report.provenance.cloud],
    ['Cloud attempt recorded', report.cloud.attempted ? 'YES' : 'NO'],
    ['Audit status', report.cloud.audit?.status ?? 'NOT INCLUDED'],
    ['Audit model', report.cloud.audit?.model ?? 'NOT INCLUDED'],
    ['Audit latency', report.cloud.audit?.latencyMs == null ? 'NOT INCLUDED' : `${report.cloud.audit.latencyMs} ms`],
    ['Audit attempts', report.cloud.audit?.totalAttempts ?? 'NOT INCLUDED'],
    ['Retry eligible', report.cloud.audit?.retryEligible ? 'YES' : 'NO'],
    ['Validated edge', report.cloud.validatedEdge
      ? `${report.cloud.validatedEdge.source} —${report.cloud.validatedEdge.relationship}→ ${report.cloud.validatedEdge.target}`
      : 'NOT INCLUDED'],
  ]
  const deviceRows = [
    ['On-device evidence', report.provenance.onDevice],
    ['State', report.onDevice?.state ?? 'NOT INCLUDED'],
    ['SDK inference source', report.onDevice?.inferenceSource ?? 'NOT INCLUDED'],
    ['Response validation', report.onDevice?.responseValidation ?? 'NOT INCLUDED'],
    ['Model version', report.onDevice?.modelVersion ?? 'NOT INCLUDED'],
    ['Offline proof', report.onDevice?.offlineProof ?? 'NOT INCLUDED'],
    ['Initialization attempts', report.onDevice?.initializationAttempts ?? 'NOT INCLUDED'],
    ['Generation attempts', report.onDevice?.generationAttempts ?? 'NOT INCLUDED'],
    ...(report.localAnalysis
      ? [['Local analysis engine', report.localAnalysis.engineLabel],
          ['Fallback used', report.localAnalysis.fallback?.used
            ? `${report.localAnalysis.fallback.from} -> ${report.localAnalysis.fallback.to}`
            : 'NO']]
      : []),
  ]
  const cloudColumn = node('div', 'print-column')
  cloudColumn.append(node('h3', 'print-subhead', 'Cloud sender and returned evidence'), facts(cloudRows))
  const deviceColumn = node('div', 'print-column')
  deviceColumn.append(node('h3', 'print-subhead', 'On-device evidence'), facts(deviceRows))
  const deliveryTop = node('div', 'print-two-col')
  deliveryTop.append(cloudColumn, deviceColumn)
  const deliveryBody = node('div', 'print-stack')
  deliveryBody.append(
    deliveryTop,
    node('h3', 'print-subhead', 'App Check observation'),
    facts([
      ['Verified state', report.appCheck.verified ? 'VERIFIED (APP AUDIT)' : 'NOT VERIFIED'],
      ['Provider', report.appCheck.provider],
      ['Network header observed', report.appCheck.networkHeaderObserved ? 'YES' : 'NO'],
      ['Network header source', report.appCheck.networkHeaderSource ?? 'NOT INCLUDED'],
      ['Attestation boundary', 'This is not independent network attestation. Use DevTools for the request header.'],
    ]),
  )
  article.append(section('04 / DELIVERY', 'What left, what returned, and what was observed', deliveryBody))

  const classList = node('ul', 'print-classes')
  for (const item of report.provenance.classes) {
    const row = node('li')
    row.append(node('strong', '', item.scope + ': '), node('span', '', item.value))
    classList.append(row)
  }
  const left = node('div', 'print-column')
  left.append(
    node('h3', 'print-subhead', 'Evidence classes'),
    classList,
    node('h3', 'print-subhead', 'Receipt-backed claims'),
    list(report.proven),
  )
  const right = node('div', 'print-column')
  right.append(node('h3', 'print-subhead', 'Explicit limits'), list(report.notProven))
  const provenanceBody = node('div', 'print-two-col')
  provenanceBody.append(left, right)
  article.append(section('05 / PROVENANCE & LIMITS', 'How to read the evidence', provenanceBody))

  article.append(section('06 / VERIFY', 'Keep the canonical JSON with this PDF', list(report.verification)))

  const footer = node('footer', 'print-footer')
  footer.append(
    node('p', '', report.note),
    node('p', '', `Report schema ${report.schema} · Source ${report.sourceSchema}`),
  )
  article.append(footer)
  container.append(article)
}
