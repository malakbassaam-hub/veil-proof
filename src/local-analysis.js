export const LocalAnalysisEngine = Object.freeze({
  GEMINI_NANO: 'GEMINI_NANO',
  DETERMINISTIC_LOCAL: 'DETERMINISTIC_LOCAL',
})

export const LOCAL_ANALYSIS_FALLBACK_REASONS = Object.freeze(new Set([
  'NANO_API_MISSING',
  'NANO_READINESS_TIMEOUT',
  'NANO_DOWNLOAD_REQUIRES_APPROVAL',
  'NANO_UNAVAILABLE',
  'NANO_READINESS_UNVERIFIED',
  'ON_DEVICE_TIMEOUT',
  'ON_DEVICE_SOURCE_UNCONFIRMED',
  'ON_DEVICE_RUNTIME_ERROR',
  'ON_DEVICE_RESPONSE_INVALID',
]))

export function localAnalysisFallbackReason(error) {
  const code = error?.code ?? error?.observation?.failureCode
  return LOCAL_ANALYSIS_FALLBACK_REASONS.has(code) ? code : null
}

function nodeIds(safeGraph) {
  if (!safeGraph || typeof safeGraph !== 'object' ||
      !Array.isArray(safeGraph.nodes) || !Array.isArray(safeGraph.edges)) {
    throw new TypeError('Deterministic fallback requires the reviewed graph.')
  }
  return new Set(safeGraph.nodes.map((node) => node?.id).filter((id) => typeof id === 'string'))
}

export function selectDeterministicEdge(safeGraph) {
  const ids = nodeIds(safeGraph)
  if (!ids.size) throw new TypeError('The reviewed graph has no selectable nodes.')
  for (const edge of safeGraph.edges) {
    if (!edge || typeof edge.source !== 'string' || typeof edge.target !== 'string' ||
        typeof edge.type !== 'string' || edge.source === edge.target ||
        !ids.has(edge.source) || !ids.has(edge.target)) continue
    return Object.freeze({
      source: edge.source,
      relationship: edge.type,
      target: edge.target,
      explanation: 'Selected by the deterministic local engine from an edge already present in the reviewed graph.',
    })
  }
  throw new TypeError('The reviewed graph has no selectable edge.')
}

export function localAnalysisEngineLabel(engine) {
  return engine === LocalAnalysisEngine.GEMINI_NANO
    ? 'Gemini Nano / SDK-reported on-device'
    : engine === LocalAnalysisEngine.DETERMINISTIC_LOCAL
      ? 'Deterministic local engine / not Gemini Nano'
      : 'Unverified local engine'
}
