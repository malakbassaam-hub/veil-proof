// Adapted from the preserved OpenCode independent harness; classifiers hardened during blockers review.
import { assertPayloadClean, computePayloadHash } from './privacy-guard.js'
import { validateG2CloudAnswer } from './g2-cloud.js'
import { sanitizeAuditError } from './audit-sanitizer.js'
import { DEFAULT_GRAPH_RELATIONSHIP_TYPES } from './graph-schema.js'

function pseudonymousEdge(value) {
  return value && typeof value.source === 'string' && typeof value.target === 'string' && value.source !== value.target &&
    /^(?:PERSON|COMPANY)_\d{3,}$/.test(value.source) && /^(?:PERSON|COMPANY)_\d{3,}$/.test(value.target) &&
    DEFAULT_GRAPH_RELATIONSHIP_TYPES.includes(value.relationship)
    ? { source: value.source, relationship: value.relationship, target: value.target } : null
}

export const LIVE_EVIDENCE_SCHEMA = 'veil-proof-g2t7-evidence/v1'
export const LIVE_SELFTEST_SCHEMA = 'veil-proof-g2t7-selftest/v1'

export const EvidenceMode = Object.freeze({
  MOCK: 'MOCK',
  LIVE: 'LIVE',
})

export const Verification = Object.freeze({
  PASS: 'PASS',
  FAIL: 'FAIL',
  BLOCKED: 'BLOCKED',
  NOT_TESTED: 'NOT_TESTED',
})

function decodeBody(body, base64Encoded) {
  if (typeof body !== 'string') return ''
  if (!base64Encoded) return body
  if (typeof Buffer !== 'undefined') return Buffer.from(body, 'base64').toString('utf8')
  const binary = atob(body)
  const bytes = Uint8Array.from(binary, (character) => character.charCodeAt(0))
  return new TextDecoder().decode(bytes)
}

function byteLength(value) {
  return new TextEncoder().encode(value).length
}

export function sanitizeEndpoint(rawUrl) {
  try {
    const url = new URL(rawUrl)
    return {
      host: url.host,
      protocol: url.protocol,
      path: url.pathname,
      queryKeys: [...new Set(url.searchParams.keys())].sort(),
    }
  } catch {
    return { host: null, protocol: null, path: null, queryKeys: [] }
  }
}

export function isGenerateContentRequest({ method, url }) {
  if (String(method).toUpperCase() !== 'POST') return false
  const endpoint = sanitizeEndpoint(url)
  return typeof endpoint.path === 'string' && /:generateContent$/.test(endpoint.path)
}

export function findExactString(value, target) {
  if (typeof target !== 'string') return false
  let parsed
  try {
    parsed = JSON.parse(value)
  } catch {
    return value === target
  }
  const pending = [parsed]
  while (pending.length) {
    const current = pending.pop()
    if (typeof current === 'string') {
      if (current === target) return true
    } else if (current && typeof current === 'object') {
      for (const [key, entry] of Object.entries(current)) pending.push(entry)
    }
  }
  return false
}

export function extractCandidateText(body) {
  const candidates = Array.isArray(body?.candidates) ? body.candidates : []
  for (const candidate of candidates) {
    const parts = candidate?.content?.parts
    if (!Array.isArray(parts)) continue
    const text = parts
      .map((part) => (typeof part?.text === 'string' ? part.text : ''))
      .join('')
    if (text) return text
  }
  return ''
}

function extractError(body) {
  const error = body?.error
  if (!error || typeof error !== 'object') return { code: null, message: '' }
  const code =
    typeof error.status === 'string' && /^[A-Z_]{1,64}$/.test(error.status)
      ? error.status
      : Number.isInteger(error.code)
        ? String(error.code)
        : null
  return {
    code,
    message: typeof error.message === 'string' ? error.message : '',
  }
}

function sanitizeDiagnostic(code, message, sensitiveItems = []) {
  return sanitizeAuditError({ code: code ?? 'HTTP_ERROR', message }, { maxLength: 320, sensitiveItems })
}

export async function createRequestObservation({
  networkId,
  method,
  url,
  postData,
  reviewedPayload,
  sensitiveItems = [],
  appCheckHeaderPresent = false,
  appCheckHeaderRemoved = false,
  headerRemovalAcknowledged = false,
  appCheckHeaderPresentAfter = null,
  headerObservationSource = null,
  captureSource = 'UNVERIFIED',
  mode = EvidenceMode.MOCK,
}) {
  const body = typeof postData === 'string' ? postData : ''
  const endpoint = sanitizeEndpoint(url)
  let envelope = null
  try { envelope = JSON.parse(body) } catch {}
  const reviewedTextPresent = Boolean(envelope?.contents?.length === 1 && envelope.contents[0]?.role === 'user' &&
    envelope.contents[0]?.parts?.length === 1 && envelope.contents[0].parts[0]?.text === reviewedPayload)
  const reviewedBytes = byteLength(reviewedPayload)
  const bodyBytes = byteLength(body)
  const bodySha256 = bodyBytes ? await computePayloadHash(body) : null
  const reviewedTextSha256 = reviewedTextPresent
    ? await computePayloadHash(reviewedPayload)
    : null
  let noSensitiveContent = true
  let sensitiveErrorCode = null
  if (body) {
    try {
      assertPayloadClean(body, sensitiveItems)
    } catch (error) {
      noSensitiveContent = false
      sensitiveErrorCode = error?.code ?? 'PRIVACY_GUARD_FAILED'
    }
  }
  return {
    networkId: networkId ?? null,
    method: String(method ?? '').toUpperCase(),
    host: endpoint.host,
    protocol: endpoint.protocol,
    path: endpoint.path,
    queryKeys: endpoint.queryKeys,
    bodyBytes,
    bodySha256,
    reviewedBytes,
    reviewedTextPresent,
    reviewedTextSha256,
    noSensitiveContent,
    sensitiveErrorCode,
    appCheckHeaderPresent: appCheckHeaderPresent === true,
    appCheckHeaderRemovalRequested: appCheckHeaderRemoved === true,
    headerRemovalAcknowledged: headerRemovalAcknowledged === true,
    appCheckHeaderPresentAfter: typeof appCheckHeaderPresentAfter === 'boolean' ? appCheckHeaderPresentAfter : null,
    headerObservationSource: ['CDP_NETWORK_EXTRA_INFO', 'MOCK_HTTP_RECEIVER'].includes(headerObservationSource) ? headerObservationSource : null,
    appCheckHeaderRemoved: appCheckHeaderPresent === true && appCheckHeaderRemoved === true && headerRemovalAcknowledged === true && appCheckHeaderPresentAfter === false &&
      ((mode === EvidenceMode.MOCK && headerObservationSource === 'MOCK_HTTP_RECEIVER') || (mode === EvidenceMode.LIVE && headerObservationSource === 'CDP_NETWORK_EXTRA_INFO')),
    mode: mode === EvidenceMode.LIVE ? EvidenceMode.LIVE : EvidenceMode.MOCK,
    captureSource: ['CDP', 'NODE_FETCH', 'MOCK_HTTP'].includes(captureSource) ? captureSource : 'UNVERIFIED',
    headersRetained: false,
    bodyRetained: false,
  }
}

export async function createResponseObservation({
  networkId,
  status,
  contentType = null,
  responseBody = '',
  responseBodyBase64 = false,
  mode = EvidenceMode.MOCK,
  captureSource = 'UNVERIFIED',
  transportError = null,
  safeGraph = null,
  sensitiveItems = [],
}) {
  const bodyText = decodeBody(responseBody, responseBodyBase64)
  const bodyBytes = byteLength(bodyText)
  const bodySha256 = bodyBytes ? await computePayloadHash(bodyText) : null
  let parsed = null
  let parseError = null
  if (bodyText) {
    try {
      parsed = JSON.parse(bodyText)
    } catch {
      parseError = 'BODY_NOT_JSON'
    }
  }
  const candidateText = extractCandidateText(parsed)
  const candidateCount = Array.isArray(parsed?.candidates) ? parsed.candidates.length : 0
  const errorInfo = extractError(parsed)
  let answerValidation = null
  if (candidateText && safeGraph) {
    try {
      const answer = JSON.parse(candidateText)
      const validated = validateG2CloudAnswer(answer, safeGraph, { sensitiveItems })
      if (!pseudonymousEdge(validated)) throw Object.assign(Error(), { code: 'NON_PSEUDONYMOUS_EDGE' })
      answerValidation = {
        valid: true,
        source: validated.source,
        relationship: validated.relationship,
        target: validated.target,
      }
    } catch (error) {
      answerValidation = {
        valid: false,
        code: error?.code ?? 'ANSWER_PARSE_OR_VALIDATION_FAILED',
      }
    }
  }
  return {
    networkId: networkId ?? null,
    status: Number.isInteger(status) ? status : null,
    contentType,
    bodyBytes,
    bodySha256,
    parseError,
    candidateCount,
    mode: mode === EvidenceMode.LIVE ? EvidenceMode.LIVE : EvidenceMode.MOCK,
    captureSource: ['CDP', 'NODE_FETCH', 'MOCK_HTTP'].includes(captureSource) ? captureSource : 'UNVERIFIED',
    candidateTextPresent: Boolean(candidateText),
    modelInferenceSucceeded: candidateCount > 0,
    answerValidation,
    errorCode: errorInfo.code,
    errorMessage: errorInfo.message
      ? sanitizeDiagnostic(errorInfo.code, errorInfo.message, sensitiveItems)
      : null,
    transportError: transportError
      ? sanitizeDiagnostic('TRANSPORT_ERROR', String(transportError), sensitiveItems)
      : null,
    bodyRetained: false,
  }
}


const hashPattern = /^[a-f0-9]{64}$/
function modelObservation(request) { return request?.method === 'POST' && typeof request.path === 'string' && /:generateContent$/.test(request.path) }
function context({ requests = [], responses = [], expected = {}, mode = EvidenceMode.MOCK }) {
  mode = mode === EvidenceMode.LIVE ? EvidenceMode.LIVE : EvidenceMode.MOCK
  const all = requests.filter(modelObservation), request = all[0] ?? null
  const matches = request?.networkId ? responses.filter(r => r.networkId === request.networkId) : []
  const response = matches.length === 1 ? matches[0] : null
  const provenance = request?.mode === mode && response?.mode === mode &&
    (mode === EvidenceMode.MOCK ? request.captureSource === 'MOCK_HTTP' && response.captureSource === 'MOCK_HTTP' :
      ['CDP', 'NODE_FETCH'].includes(request.captureSource) && response.captureSource === request.captureSource)
  const host = request?.host?.split(':')[0]
  const endpoint = mode === EvidenceMode.MOCK ? ['localhost', '127.0.0.1'].includes(host) :
    request?.host === 'firebasevertexai.googleapis.com' && request?.protocol === 'https:'
  const criteria = {
    exactlyOneModelRequest: all.length === 1,
    requestCorrelatedToResponse: Boolean(request?.networkId && response && matches.length === 1),
    captureProvenanceMatches: provenance === true,
    expectedEndpoint: endpoint,
    expectedModelMatches: typeof expected.model === 'string' && /^[A-Za-z0-9_.-]{1,100}$/.test(expected.model) &&
      request?.path?.match(/\/models\/([A-Za-z0-9_.-]+):generateContent$/)?.[1] === expected.model,
    expectedReviewDefined: hashPattern.test(expected.reviewedHash ?? '') && Number.isInteger(expected.reviewedBytes) && expected.reviewedBytes > 0,
    reviewedTextPresent: request?.reviewedTextPresent === true,
    reviewedTextHashMatches: request?.reviewedTextSha256 === expected.reviewedHash,
    reviewedBytesMatch: request?.reviewedBytes === expected.reviewedBytes,
    noOriginalLabelsInRequest: request?.noSensitiveContent === true,
    responseBodyObserved: (response?.bodyBytes ?? 0) > 0 && response?.parseError === null && !response?.transportError,
  }
  return { mode, request, response, criteria }
}
function finish(kind, ctx, extra, reasonWhenBlocked) {
  const criteria = { ...ctx.criteria, ...extra }
  const failed = Object.keys(criteria).filter(k => criteria[k] !== true)
  const privacyFailure = ['exactlyOneModelRequest','reviewedTextPresent','reviewedTextHashMatches','reviewedBytesMatch','noOriginalLabelsInRequest'].some(k => failed.includes(k))
  const pass = failed.length === 0
  return { schema: LIVE_EVIDENCE_SCHEMA, kind, mode: ctx.mode, liveEvidence: ctx.mode === EvidenceMode.LIVE && ctx.criteria.captureProvenanceMatches,
    classification: pass ? Verification.PASS : privacyFailure && ctx.request ? Verification.FAIL : Verification.BLOCKED,
    reason: pass ? (kind === 'T7' ? 'EXPECTED_APP_CHECK_REJECTION_OBSERVED' : 'ALL_G2_CRITERIA_MET') : reasonWhenBlocked ?? failed[0],
    criteria, request: ctx.request, response: ctx.response, generatedAt: new Date().toISOString(),
    safety: { rawHeadersRetained:false, appCheckTokenRetained:false, rawRequestBodyRetained:false, rawResponseBodyRetained:false },
    note: ctx.mode === EvidenceMode.MOCK ? 'MOCK only; no live Firebase, Gemini, App Check or SDK inference is established.' : 'Capture classification; receipt labels alone cannot prove network behavior.' }
}
export function classifyG2Evidence(input) {
  const ctx = context(input), receipt = input.receipt
  const answer = ctx.response?.answerValidation
  const exported = receipt?.validatedEdge
  const safeReceipt = receipt ? {
    payloadHash: hashPattern.test(receipt.payloadHash ?? '') ? receipt.payloadHash : null,
    responseValidation: ['VALIDATED', 'INVALID', 'NOT_CHECKED'].includes(receipt.responseValidation) ? receipt.responseValidation : 'NOT_CHECKED',
    inferenceSource: ['in_cloud', 'on_device'].includes(receipt.inferenceSource) ? receipt.inferenceSource : null,
    provenance: ['MOCK', 'SDK_REPORTED', 'UNVERIFIED', 'BLOCKED', 'APP_AUDIT'].includes(receipt.provenance) ? receipt.provenance : 'UNVERIFIED',
    validatedEdge: pseudonymousEdge(exported),
  } : null
  return { ...finish('G2', ctx, {
    appCheckHeaderObserved: ctx.request?.appCheckHeaderPresent === true,
    responseStatusOk: ctx.response?.status === 200,
    answerValidatedIndependently: answer?.valid === true,
    responseValidatedByApp: receipt?.responseValidation === 'VALIDATED',
    receiptEdgeMatches: Boolean(exported && answer && ['source','relationship','target'].every(k => exported[k] === answer[k])),
    inferenceSourceInCloud: receipt?.inferenceSource === 'in_cloud',
    receiptProvenanceMatches: receipt?.provenance === (ctx.mode === EvidenceMode.MOCK ? 'MOCK' : 'SDK_REPORTED'),
    receiptPayloadHashMatches: receipt?.payloadHash === input.expected?.reviewedHash,
    singleAuditedAttempt: receipt?.audit?.totalAttempts === 1,
  }), receipt: safeReceipt }
}
export function classifyT7Evidence(input) {
  const ctx = context(input), response = ctx.response
  const explicit = /app[\s_-]?check/i.test(response?.errorMessage ?? '')
  const noInference = response?.candidateCount === 0 && response?.modelInferenceSucceeded === false && response?.candidateTextPresent === false
  const result = finish('T7', ctx, {
    appCheckHeaderWasPresent: ctx.request?.appCheckHeaderPresent === true,
    // Legacy criterion name: CDP observes browser headers, not independent packets.
    appCheckHeaderRemovedOnWire: ctx.request?.appCheckHeaderRemoved === true &&
      ctx.request?.appCheckHeaderRemovalRequested === true && ctx.request?.headerRemovalAcknowledged === true &&
      ctx.request?.appCheckHeaderPresentAfter === false && ctx.request?.headerObservationSource ===
        (ctx.mode === EvidenceMode.LIVE ? 'CDP_NETWORK_EXTRA_INFO' : 'MOCK_HTTP_RECEIVER'),
    expectedRejectionStatus: [401,403].includes(response?.status),
    explicitAppCheckRejection: explicit && ['UNAUTHENTICATED','PERMISSION_DENIED'].includes(response?.errorCode),
    noSuccessfulInference: noInference,
  })
  if (response?.status === 200 && response?.candidateCount > 0) {
    result.classification = Verification.FAIL; result.reason = 'MODEL_RESPONDED_TO_NEGATIVE_CONTROL'
  }
  return result
}
