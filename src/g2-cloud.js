import { assertPayloadClean } from './privacy-guard.js'

// Firebase generateContent returns { response: EnhancedGenerateContentResponse }.
// Preserve that shape; a second { response: result } wrapper breaks text().
export const G2_MAX_OUTPUT_TOKENS = 256
export const G2_REQUEST_TIMEOUT_MS = 60_000

export function createG2CloudSender({ model, reviewedPayload, signal, timeoutMs = G2_REQUEST_TIMEOUT_MS }) {
  if (!Number.isFinite(timeoutMs) || timeoutMs < 1 || timeoutMs > 120_000) {
    throw new RangeError('Cloud request timeout must be between 1 and 120000 ms.')
  }
  return async (payload) => {
    if (payload !== reviewedPayload) {
      throw new G2CloudAnswerError('PAYLOAD_HASH_MISMATCH', 'The sender requires the exact reviewed bytes.')
    }
    const stoppedError = timeout => Object.assign(new Error(timeout
      ? 'Cloud request timeout; delivery may have occurred. No automatic retry.'
      : 'Cloud request cancelled; delivery may have occurred. No automatic retry.'),
    { name: timeout ? 'TimeoutError' : 'AbortError', code: timeout ? 'CLOUD_REQUEST_TIMEOUT' : 'CLOUD_CANCELLED' })
    if (signal?.aborted) throw stoppedError(false)
    const controller = new AbortController()
    let rejectStop
    const stopped = new Promise((_, reject) => { rejectStop = reject })
    // The SDK may await an uncooperative App Check provider before reaching fetch.
    // Observe stop immediately even if an adapter throws synchronously during cancellation.
    stopped.catch(() => {})
    const stop = timeout => {
      const error = stoppedError(timeout)
      rejectStop(error)
      controller.abort(error)
    }
    const cancel = () => stop(false)
    signal?.addEventListener('abort', cancel, { once: true })
    const timer = setTimeout(() => stop(true), timeoutMs)
    try {
      const pending = model.generateContent(payload, { timeout: timeoutMs, signal: controller.signal })
      return await Promise.race([stopped, pending])
    } finally {
      clearTimeout(timer)
      signal?.removeEventListener('abort', cancel)
    }
  }
}

export class G2CloudAnswerError extends Error {
  constructor(code, message) {
    super(message)
    this.name = 'G2CloudAnswerError'
    this.code = code
  }
}

function requiredField(value, field) {
  if (typeof value !== 'string' || !value.trim()) {
    throw new G2CloudAnswerError(
      'ANSWER_FIELD_REQUIRED',
      `The cloud answer is missing a non-empty ${field} field.`,
    )
  }
  return value.trim()
}

function assertSafeGraph(safeGraph) {
  if (
    !safeGraph ||
    typeof safeGraph !== 'object' ||
    !Array.isArray(safeGraph.nodes) ||
    !Array.isArray(safeGraph.edges)
  ) {
    throw new G2CloudAnswerError(
      'INVALID_SAFE_GRAPH',
      'Response validation requires the reviewed graph with node and edge arrays.',
    )
  }
}

export function validateG2CloudAnswer(answer, safeGraph, { sensitiveItems = [] } = {}) {
  assertSafeGraph(safeGraph)
  if (!answer || typeof answer !== 'object' || Array.isArray(answer)) {
    throw new G2CloudAnswerError(
      'ANSWER_NOT_OBJECT',
      'The cloud answer must be a JSON object.',
    )
  }

  const source = requiredField(answer.source, 'source')
  const relationship = requiredField(answer.relationship, 'relationship')
  const target = requiredField(answer.target, 'target')
  const explanation = typeof answer.explanation === 'string' ? answer.explanation.trim() : ''

  const nodeIds = new Set(safeGraph.nodes.map((node) => node.id))
  if (!nodeIds.has(source)) {
    throw new G2CloudAnswerError(
      'UNKNOWN_SOURCE',
      'The cloud answer references a source that was not in the reviewed graph.',
    )
  }
  if (!nodeIds.has(target)) {
    throw new G2CloudAnswerError(
      'UNKNOWN_TARGET',
      'The cloud answer references a target that was not in the reviewed graph.',
    )
  }
  if (source === target) {
    throw new G2CloudAnswerError(
      'SELF_EDGE',
      'The cloud answer cannot be a self-referencing edge.',
    )
  }

  const edge = safeGraph.edges.find(
    (candidate) =>
      candidate.source === source &&
      candidate.target === target &&
      candidate.type === relationship,
  )
  if (!edge) {
    throw new G2CloudAnswerError(
      'UNSUPPORTED_EDGE',
      'The cloud answer does not match any reviewed edge.',
    )
  }

  try {
    assertPayloadClean(
      JSON.stringify({ source, relationship, target, explanation }),
      sensitiveItems,
    )
  } catch {
    throw new G2CloudAnswerError(
      'UNSAFE_ANSWER',
      'The cloud answer failed the local leak scanner.',
    )
  }

  return Object.freeze({ source, relationship, target, explanation })
}

export function localizeG2CloudAnswer(answer, safeGraph, localGraph) {
  assertSafeGraph(safeGraph)
  if (!localGraph || !Array.isArray(localGraph.edges)) {
    throw new G2CloudAnswerError(
      'INVALID_LOCAL_GRAPH',
      'A locally rehydrated graph is required to localize the answer.',
    )
  }

  const index = safeGraph.edges.findIndex(
    (edge) =>
      edge.source === answer.source &&
      edge.target === answer.target &&
      edge.type === answer.relationship,
  )
  if (index < 0) {
    throw new G2CloudAnswerError(
      'UNSUPPORTED_EDGE',
      'The cloud answer does not match any reviewed edge.',
    )
  }

  const localEdge = localGraph.edges[index]
  if (!localEdge) {
    throw new G2CloudAnswerError(
      'LOCAL_EDGE_MISSING',
      'The reviewed edge could not be found in the local rehydrated graph.',
    )
  }

  return Object.freeze({
    source: localEdge.source,
    relationship: localEdge.type,
    target: localEdge.target,
  })
}
