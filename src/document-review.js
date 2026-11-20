import {
  assertPayloadClean,
  computePayloadHash,
  inspectSensitiveContent,
  redactSensitiveContent,
} from './privacy-guard.js'
import { ConsentRouter } from './consent-router.js'

export const MAX_DOCUMENT_INPUT_LENGTH = 20_000
export const DOCUMENT_PAYLOAD_TASK = 'extract_knowledge_graph_from_redacted_document'
export const DOCUMENT_PAYLOAD_VERSION = 1

export const DocumentReviewState = Object.freeze({
  INPUT: 'INPUT',
  INSPECTED: 'INSPECTED',
  REVIEW: 'REVIEW',
  APPROVED: 'APPROVED',
  LOCAL_UNAVAILABLE: 'LOCAL_UNAVAILABLE',
  CLOUD_BLOCKED: 'CLOUD_BLOCKED',
  ERROR: 'ERROR',
})

export class DocumentReviewError extends Error {
  constructor(code, message) {
    super(message)
    this.name = 'DocumentReviewError'
    this.code = code
  }
}

export function validateDocumentInput(input) {
  if (typeof input !== 'string') {
    throw new DocumentReviewError(
      'INVALID_DOCUMENT_TYPE',
      'The document must be plain text.',
    )
  }
  if (input.length > MAX_DOCUMENT_INPUT_LENGTH) {
    throw new DocumentReviewError(
      'DOCUMENT_TOO_LARGE',
      `The document exceeds the ${MAX_DOCUMENT_INPUT_LENGTH.toLocaleString('en-US')}-character limit.`,
    )
  }
  if (input.includes('\0')) {
    throw new DocumentReviewError('NULL_BYTE_DETECTED', 'The document contains null bytes.')
  }
  if (!input.trim()) {
    throw new DocumentReviewError('EMPTY_DOCUMENT', 'Enter a document before inspecting it.')
  }
  return input
}

export function buildDocumentPayload(redactedText) {
  const text = validateDocumentInput(redactedText)
  assertPayloadClean(text)
  return JSON.stringify({
    task: DOCUMENT_PAYLOAD_TASK,
    version: DOCUMENT_PAYLOAD_VERSION,
    document: text,
  })
}

export async function prepareDocumentPayload(candidateText) {
  const input = validateDocumentInput(candidateText)
  const redaction = redactSensitiveContent(input)
  const remaining = inspectSensitiveContent(redaction.redactedText)
  if (remaining.containsSensitiveData) {
    throw new DocumentReviewError(
      'REDACTION_INCOMPLETE',
      'Sensitive content remains after re-redaction. Nothing was approved or sent.',
    )
  }

  const payload = buildDocumentPayload(redaction.redactedText)
  const payloadHash = await computePayloadHash(payload)
  return {
    redactedText: redaction.redactedText,
    findings: redaction.findings,
    payload,
    payloadHash,
  }
}

export class DocumentReviewSession {
  #router
  #state = DocumentReviewState.INPUT
  #original = ''
  #redactedText = ''
  #findings = []
  #payload = null
  #payloadHash = null
  #consentToken = null

  constructor({ router = new ConsentRouter() } = {}) {
    this.#router = router
  }

  get state() {
    return this.#state
  }

  get original() {
    return this.#original
  }

  get redactedText() {
    return this.#redactedText
  }

  get findings() {
    return [...this.#findings]
  }

  get payload() {
    return this.#payload
  }

  get payloadHash() {
    return this.#payloadHash
  }

  get consentToken() {
    return this.#consentToken ? { ...this.#consentToken } : null
  }

  get consentState() {
    return this.#router.state
  }

  resetConsent() {
    this.#router.reset()
    this.#payload = null
    this.#payloadHash = null
    this.#consentToken = null
  }

  reset() {
    this.resetConsent()
    this.#original = ''
    this.#redactedText = ''
    this.#findings = []
    this.#state = DocumentReviewState.INPUT
  }

  inspect(input) {
    this.resetConsent()
    const original = validateDocumentInput(input)
    const inspection = inspectSensitiveContent(original)
    const redaction = redactSensitiveContent(original)
    const remaining = inspectSensitiveContent(redaction.redactedText)
    if (remaining.containsSensitiveData) {
      this.#state = DocumentReviewState.ERROR
      throw new DocumentReviewError(
        'REDACTION_INCOMPLETE',
        'Sensitive content remains after local redaction. Nothing was approved or sent.',
      )
    }

    this.#original = original
    this.#redactedText = redaction.redactedText
    this.#findings = inspection.findings
    this.#state = DocumentReviewState.INSPECTED

    return {
      original: this.#original,
      redactedText: this.#redactedText,
      findings: this.findings,
      hadSensitiveData: inspection.containsSensitiveData,
    }
  }

  editRedacted(text) {
    this.resetConsent()
    try {
      const redactedText = validateDocumentInput(text)
      this.#redactedText = redactedText
      this.#state = DocumentReviewState.REVIEW
      return { redactedText: this.#redactedText }
    } catch (error) {
      this.#state = DocumentReviewState.REVIEW
      throw error
    }
  }

  async prepareConsent() {
    this.resetConsent()
    const prepared = await prepareDocumentPayload(this.#redactedText)
    const request = await this.#router.requestConsent(
      prepared.payload,
      'G2 document graph extraction',
    )
    if (request.payloadHash !== prepared.payloadHash) {
      this.#state = DocumentReviewState.ERROR
      throw new DocumentReviewError(
        'HASH_BINDING_FAILED',
        'The prepared payload hash could not be bound to consent.',
      )
    }

    this.#redactedText = prepared.redactedText
    this.#payload = prepared.payload
    this.#payloadHash = prepared.payloadHash
    this.#state = DocumentReviewState.REVIEW

    return prepared
  }

  async approve(approved) {
    if (approved !== true) {
      throw new DocumentReviewError(
        'EXPLICIT_APPROVAL_REQUIRED',
        'Explicit boolean true approval is required.',
      )
    }
    if (!this.#payload || !this.#payloadHash) {
      throw new DocumentReviewError(
        'CONSENT_NOT_PREPARED',
        'Revalidate and prepare the exact payload before approving it.',
      )
    }

    const token = await this.#router.grantConsent({
      approved: true,
      payload: this.#payload,
    })
    if (token.payloadHash !== this.#payloadHash) {
      throw new DocumentReviewError(
        'HASH_BINDING_FAILED',
        'The approved payload does not match the displayed hash.',
      )
    }

    this.#consentToken = token
    this.#state = DocumentReviewState.APPROVED
    return token
  }

  fail() {
    this.resetConsent()
    this.#state = DocumentReviewState.ERROR
  }

  markLocalUnavailable() {
    if (!this.#payloadHash) {
      throw new DocumentReviewError(
        'CONSENT_NOT_PREPARED',
        'Prepare and approve an exact payload before marking local routing unavailable.',
      )
    }
    this.#state = DocumentReviewState.LOCAL_UNAVAILABLE
    return this.#state
  }
}
