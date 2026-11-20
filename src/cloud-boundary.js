import { assertPayloadClean, computePayloadHash, validateInputString } from './privacy-guard.js'
import { ConsentRouter } from './consent-router.js'
import { sanitizeAuditError } from './audit-sanitizer.js'

export const MAX_CLOUD_RETRIES = 2
const RETRYABLE_HTTP_STATUSES = new Set([429, 500, 503])

function readHttpStatus(candidate) {
  if (Number.isInteger(candidate) && candidate >= 400 && candidate <= 599) {
    return candidate
  }
  if (typeof candidate === 'string' && /^[45]\d{2}$/.test(candidate.trim())) {
    return Number(candidate.trim())
  }
  return null
}

export function extractCloudHttpStatus(error) {
  const direct = [
    error?.status,
    error?.statusCode,
    error?.httpStatus,
    error?.response?.status,
    error?.customData?.status,
  ]
  for (const candidate of direct) {
    const status = readHttpStatus(candidate)
    if (status !== null) return status
  }

  const code = String(error?.code ?? '')
  const codeMatch = code.match(/(?:^|[/_])([45]\d{2})$/)
  if (codeMatch) return Number(codeMatch[1])

  const message = String(error?.message ?? '')
  // Firebase AI fetch errors use "[429 Too Many Requests]", not a status field.
  const messageMatch = message.match(/\bHTTP\s+([45]\d{2})\b|\[([45]\d{2})(?:\s[^\]]*)?\]/i)
  return messageMatch ? Number(messageMatch[1] ?? messageMatch[2]) : null
}

export function classifyCloudFailure(error) {
  const status = extractCloudHttpStatus(error)
  if (status !== null) {
    return {
      status,
      retryable: RETRYABLE_HTTP_STATUSES.has(status),
      kind: 'HTTP',
    }
  }

  const name = String(error?.name ?? '')
  const code = String(error?.code ?? '')
  const message = String(error?.message ?? '')
  if (name === 'AbortError' || /timeout|timed out|ETIMEDOUT/i.test(`${code} ${message}`)) {
    return { status: null, retryable: false, kind: 'TIMEOUT' }
  }
  if (/network|ECONN|ENOTFOUND|EAI_AGAIN|ERR_INTERNET_DISCONNECTED/i.test(`${code} ${message}`)) {
    return { status: null, retryable: false, kind: 'NETWORK' }
  }
  return { status: null, retryable: false, kind: 'UNKNOWN' }
}

function generateUUID() {
  if (typeof globalThis.crypto?.randomUUID === 'function') {
    return globalThis.crypto.randomUUID()
  }
  throw new CloudEgressError('CRYPTO_UNAVAILABLE', 'Standard crypto.randomUUID is not available.')
}

function safeMetadataValue(value, fallback, sensitiveItems) {
  if (typeof value !== 'string' || !/^[A-Za-z0-9_.:/-]{1,80}$/.test(value)) return fallback
  try { assertPayloadClean(value, sensitiveItems); return value } catch { return fallback }
}

export class CloudEgressError extends Error {
  constructor(code, message, details = null) {
    super(message)
    this.name = 'CloudEgressError'
    this.code = code
    this.details = details
  }
}

export class CloudEgressBoundary {
  #auditLog = []
  #router = null
  #retryContext = null

  constructor({ router = new ConsentRouter() } = {}) {
    this.#router = router
  }

  get router() {
    return this.#router
  }

  getAuditLog() {
    return Object.freeze(structuredClone(this.#auditLog))
  }

  // A failed sender may already have transmitted. Never retry automatically.
  // Reopen the identical payload for a NEW explicit, single-use approval.
  async prepareRetryReview(payload) {
    const context = this.#retryContext
    if (!context?.eligible) {
      throw new CloudEgressError('RETRY_NOT_ALLOWED', 'This failure is not eligible for another attempt.')
    }
    if (await computePayloadHash(payload) !== context.payloadHash) {
      throw new CloudEgressError('PAYLOAD_HASH_MISMATCH', 'A retry must use the exact previously approved bytes.')
    }
    const review = await this.#router.requestConsent(payload, 'Additional cloud transmission: fresh approval required')
    context.reviewRequested = true
    return review
  }

  async executeCloudEgress({
    payload,
    consentToken,
    sender,
    sensitiveItems = [],
    metadata = {},
  }) {
    const requestId = generateUUID()
    const startedAt = Date.now()
    let payloadHash = null
    let attempts = 0
    const previous = this.#retryContext
    const retryStatuses = [...(previous?.retryStatuses ?? [])]
    let failure = null
    const modelLabel = safeMetadataValue(metadata.model, 'unknown', sensitiveItems)
    const callerLabel = safeMetadataValue(metadata.caller, 'app', sensitiveItems)

    try {
      validateInputString(payload)
      payloadHash = await computePayloadHash(payload)

      if (typeof sender !== 'function') {
        throw new CloudEgressError('SENDER_REQUIRED', 'A cloud sender function is required.')
      }

      if (previous && (!previous.eligible || !previous.reviewRequested)) {
        throw new CloudEgressError('RETRY_REVIEW_REQUIRED', 'Another transmission requires a new eligible retry review and explicit approval.')
      }
      if (previous && payloadHash !== previous.payloadHash) {
        throw new CloudEgressError('PAYLOAD_HASH_MISMATCH', 'A retry must use the exact previously approved bytes.')
      }

      // Step 1: Verify informed, explicit consent via state machine
      await this.#router.verifyConsentForTransmission({ consentToken, payload })

      // Step 2: Privacy Guard assert payload is clean of sensitive items
      assertPayloadClean(payload, sensitiveItems)

      // Exactly ONE sender invocation for this consent token, including errors.
      attempts = 1
      if (previous) previous.reviewRequested = false
      const result = await sender(payload)

      const latencyMs = Date.now() - startedAt

      this.#router.completeTransmission(true)

      const auditEntry = {
        requestId,
        timestamp: startedAt,
        payloadHash,
        status: 'SENT',
        latencyMs,
        error: null,
        metadata: {
          model: modelLabel,
          caller: callerLabel,
          attempts,
          totalAttempts: (previous?.totalAttempts ?? 0) + attempts,
          retryStatuses,
          retryEligible: false,
          retryOf: previous?.requestId ?? null,
          provenance: 'APP_AUDIT',
        },
      }
      this.#auditLog.push(auditEntry)

      return {
        result,
        auditEntry: structuredClone(auditEntry),
      }
    } catch (error) {
      const latencyMs = Date.now() - startedAt
      const sanitizedError = sanitizeAuditError(error, {
        sensitiveItems,
        payload,
      })
      const code = sanitizedError.slice(0, sanitizedError.indexOf(':'))
      failure = classifyCloudFailure(error)
      const totalAttempts = (previous?.totalAttempts ?? 0) + attempts
      if (attempts && failure.retryable) retryStatuses.push(failure.status)
      const retryEligible = attempts === 1 && failure.retryable && totalAttempts <= MAX_CLOUD_RETRIES
      if (attempts) {
        this.#retryContext = {
          requestId, payloadHash, totalAttempts, retryStatuses,
          eligible: retryEligible, reviewRequested: false,
        }
      }

      // Ensure router transitions to CLOUD_BLOCKED if it was in CLOUD_PENDING
      try {
        if (this.#router.state === 'CLOUD_PENDING') {
          this.#router.completeTransmission(false)
        }
      } catch {
        // Router state error handled
      }

      const auditEntry = {
        requestId,
        timestamp: startedAt,
        payloadHash: payloadHash ?? 'unhashed_invalid_input',
        status: attempts ? 'FAILED' : 'BLOCKED',
        latencyMs,
        error: sanitizedError,
        metadata: {
          model: modelLabel,
          caller: callerLabel,
          attempts,
          totalAttempts,
          retryStatuses,
          httpStatus: failure.status,
          failureKind: failure.kind,
          retryEligible,
          retryOf: previous?.requestId ?? null,
          delivery: attempts ? 'UNKNOWN_ON_FAILURE' : 'NOT_ATTEMPTED',
          provenance: 'APP_AUDIT',
        },
      }
      this.#auditLog.push(auditEntry)

      throw new CloudEgressError(code, sanitizedError, {
        requestId,
        latencyMs,
        attempts,
        totalAttempts,
        retryEligible,
        retryStatuses: [...retryStatuses],
      })
    }
  }

  clearAuditLog() {
    this.#auditLog = []
  }
}
