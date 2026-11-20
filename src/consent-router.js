import { computePayloadHash, validateInputString } from './privacy-guard.js'

function generateUUID() {
  if (typeof globalThis.crypto?.randomUUID === 'function') {
    return globalThis.crypto.randomUUID()
  }
  throw new ConsentError('CRYPTO_UNAVAILABLE', 'Standard crypto.randomUUID is not available.')
}

export const RoutingState = Object.freeze({
  IDLE: 'IDLE',
  LOCAL_PENDING: 'LOCAL_PENDING',
  LOCAL_COMPLETED: 'LOCAL_COMPLETED',
  LOCAL_FAILED: 'LOCAL_FAILED',
  CONSENT_REQUIRED: 'CONSENT_REQUIRED',
  CONSENT_GRANTED: 'CONSENT_GRANTED',
  CONSENT_DENIED: 'CONSENT_DENIED',
  CONSENT_EXPIRED: 'CONSENT_EXPIRED',
  CONSENT_REVOKED: 'CONSENT_REVOKED',
  CLOUD_PENDING: 'CLOUD_PENDING',
  CLOUD_COMPLETED: 'CLOUD_COMPLETED',
  CLOUD_BLOCKED: 'CLOUD_BLOCKED',
})

export const InferenceClassification = Object.freeze({
  REAL_ON_DEVICE: 'REAL_ON_DEVICE',
  MOCK_LOCAL: 'MOCK_LOCAL',
  CLOUD: 'CLOUD',
})

export class StateTransitionError extends Error {
  constructor(message, fromState, toState) {
    super(message)
    this.name = 'StateTransitionError'
    this.fromState = fromState
    this.toState = toState
  }
}

export class ConsentError extends Error {
  constructor(code, message) {
    super(message)
    this.name = 'ConsentError'
    this.code = code
  }
}

export class InferenceClassificationError extends Error {
  constructor(code, message) {
    super(message)
    this.name = 'InferenceClassificationError'
    this.code = code
  }
}

const VALID_TRANSITIONS = new Map([
  [RoutingState.IDLE, new Set([RoutingState.LOCAL_PENDING, RoutingState.CONSENT_REQUIRED])],
  [RoutingState.LOCAL_PENDING, new Set([RoutingState.LOCAL_COMPLETED, RoutingState.LOCAL_FAILED])],
  [RoutingState.LOCAL_COMPLETED, new Set([RoutingState.CONSENT_REQUIRED, RoutingState.IDLE])],
  [RoutingState.LOCAL_FAILED, new Set([RoutingState.CONSENT_REQUIRED, RoutingState.IDLE])],
  [
    RoutingState.CONSENT_REQUIRED,
    new Set([
      RoutingState.CONSENT_GRANTED,
      RoutingState.CONSENT_DENIED,
      RoutingState.CONSENT_EXPIRED,
      RoutingState.IDLE,
    ]),
  ],
  [
    RoutingState.CONSENT_GRANTED,
    new Set([
      RoutingState.CLOUD_PENDING,
      RoutingState.CONSENT_REVOKED,
      RoutingState.CONSENT_EXPIRED,
      RoutingState.CLOUD_BLOCKED,
      RoutingState.IDLE,
    ]),
  ],
  [RoutingState.CONSENT_DENIED, new Set([RoutingState.CONSENT_REQUIRED, RoutingState.IDLE])],
  [RoutingState.CONSENT_EXPIRED, new Set([RoutingState.CONSENT_REQUIRED, RoutingState.IDLE])],
  [RoutingState.CONSENT_REVOKED, new Set([RoutingState.CONSENT_REQUIRED, RoutingState.IDLE])],
  [RoutingState.CLOUD_PENDING, new Set([RoutingState.CLOUD_COMPLETED, RoutingState.CLOUD_BLOCKED])],
  [RoutingState.CLOUD_COMPLETED, new Set([RoutingState.IDLE])],
  [RoutingState.CLOUD_BLOCKED, new Set([RoutingState.CONSENT_REQUIRED, RoutingState.IDLE])],
])

export const DEFAULT_CONSENT_TTL_MS = 5 * 60 * 1000 // 5 minutes

export class ConsentRouter {
  #currentState = RoutingState.IDLE
  #activeConsent = null
  #consentHistory = []
  #reviewedHash = null

  get state() {
    return this.#currentState
  }

  get activeConsent() {
    return this.#activeConsent ? { ...this.#activeConsent } : null
  }

  transitionTo(nextState, reason = '') {
    const allowed = VALID_TRANSITIONS.get(this.#currentState)
    if (!allowed || !allowed.has(nextState)) {
      throw new StateTransitionError(
        `Invalid state transition from ${this.#currentState} to ${nextState}. Reason: ${reason || 'unspecified'}.`,
        this.#currentState,
        nextState,
      )
    }
    this.#currentState = nextState
    return this.#currentState
  }

  async requestConsent(payload, description = 'Cloud inference request') {
    validateInputString(payload)
    this.transitionTo(RoutingState.CONSENT_REQUIRED, 'Payload ready for user consent review')
    const payloadHash = await computePayloadHash(payload)
    this.#reviewedHash = payloadHash
    return {
      state: this.#currentState,
      payloadHash,
      description,
    }
  }

  async grantConsent({ approved, payload, ttlMs = DEFAULT_CONSENT_TTL_MS }) {
    if (this.#currentState !== RoutingState.CONSENT_REQUIRED) {
      throw new ConsentError(
        'CONSENT_NOT_REQUESTED',
        `Cannot grant consent when router state is ${this.#currentState}.`,
      )
    }

    if (approved !== true) {
      this.transitionTo(RoutingState.CONSENT_DENIED, 'User declined consent or approval is not strictly boolean true')
      throw new ConsentError(
        'EXPLICIT_APPROVAL_REQUIRED',
        'Informed, explicit boolean true consent is required before any cloud processing.',
      )
    }

    validateInputString(payload)
    if (!Number.isFinite(ttlMs)) {
      throw new ConsentError('INVALID_CONSENT_TTL', 'Consent expiry must be a finite number of milliseconds.')
    }
    const payloadHash = await computePayloadHash(payload)
    if (payloadHash !== this.#reviewedHash) {
      throw new ConsentError('PAYLOAD_HASH_MISMATCH', 'Approval must match the payload presented for review.')
    }
    const now = Date.now()

    const consentToken = {
      tokenId: generateUUID(),
      payloadHash,
      grantedAt: now,
      expiresAt: now + ttlMs,
      status: 'ACTIVE',
      usageCount: 0,
    }

    this.#activeConsent = consentToken
    this.#consentHistory.push({ ...consentToken })
    this.transitionTo(RoutingState.CONSENT_GRANTED, 'Explicit consent granted for payload hash')
    return { ...consentToken }
  }

  revokeConsent(tokenId) {
    if (!this.#activeConsent || this.#activeConsent.tokenId !== tokenId) {
      throw new ConsentError('TOKEN_NOT_FOUND', 'Active consent token not found for revocation.')
    }
    this.#activeConsent.status = 'REVOKED'
    this.transitionTo(RoutingState.CONSENT_REVOKED, 'User or system revoked consent')
    return { status: 'REVOKED', tokenId }
  }

  async verifyConsentForTransmission({ consentToken, payload }) {
    if (!consentToken || typeof consentToken !== 'object') {
      throw new ConsentError('MISSING_TOKEN', 'A valid consent token is required.')
    }

    if (!this.#activeConsent || this.#activeConsent.tokenId !== consentToken.tokenId) {
      throw new ConsentError('INACTIVE_TOKEN', 'The provided consent token is not active in this router session.')
    }

    if (this.#activeConsent.status === 'REVOKED') {
      throw new ConsentError('CONSENT_REVOKED', 'Consent was revoked and cannot be used for transmission.')
    }

    if (this.#activeConsent.usageCount !== 0) {
      throw new ConsentError('CONSENT_ALREADY_USED', 'Each approval authorizes exactly one transmission attempt.')
    }

    const now = Date.now()
    if (now >= this.#activeConsent.expiresAt) {
      this.#activeConsent.status = 'EXPIRED'
      this.transitionTo(RoutingState.CONSENT_EXPIRED, 'Consent TTL expired')
      throw new ConsentError('CONSENT_EXPIRED', 'Consent token has expired.')
    }

    validateInputString(payload)
    const currentPayloadHash = await computePayloadHash(payload)
    if (currentPayloadHash !== this.#activeConsent.payloadHash) {
      this.transitionTo(RoutingState.CLOUD_BLOCKED, 'Payload altered after consent granted')
      throw new ConsentError(
        'PAYLOAD_HASH_MISMATCH',
        'The outgoing payload does not match the exact payload for which consent was granted.',
      )
    }

    if (this.#currentState !== RoutingState.CONSENT_GRANTED) {
      throw new ConsentError(
        'INVALID_ROUTER_STATE',
        `Router must be in CONSENT_GRANTED state; current state is ${this.#currentState}.`,
      )
    }

    if (Date.now() >= this.#activeConsent.expiresAt) {
      this.#activeConsent.status = 'EXPIRED'
      this.transitionTo(RoutingState.CONSENT_EXPIRED, 'Consent expired during verification')
      throw new ConsentError('CONSENT_EXPIRED', 'Consent expired before transmission could begin.')
    }

    this.#activeConsent.usageCount += 1
    this.transitionTo(RoutingState.CLOUD_PENDING, 'Consent verified; cloud transmission initiated')
    return true
  }

  completeTransmission(success = true) {
    if (this.#currentState !== RoutingState.CLOUD_PENDING) {
      throw new StateTransitionError(
        `Cannot complete transmission from state ${this.#currentState}.`,
        this.#currentState,
        success ? RoutingState.CLOUD_COMPLETED : RoutingState.CLOUD_BLOCKED,
      )
    }
    const nextState = success ? RoutingState.CLOUD_COMPLETED : RoutingState.CLOUD_BLOCKED
    this.transitionTo(nextState, success ? 'Cloud response received' : 'Cloud request blocked or failed')
    return this.#currentState
  }

  reset() {
    this.#currentState = RoutingState.IDLE
    this.#activeConsent = null
    this.#reviewedHash = null
  }
}

export function assertInferenceClassification({ classification, isNativePromptApi, sdkSource }) {
  if (classification === InferenceClassification.REAL_ON_DEVICE) {
    if (!isNativePromptApi) {
      throw new InferenceClassificationError(
        'SIMULATION_LABELED_AS_REAL',
        'Cannot label execution as REAL_ON_DEVICE when native Chrome Prompt API is not used.',
      )
    }
    if (sdkSource !== 'on_device') {
      throw new InferenceClassificationError(
        'UNVERIFIED_ON_DEVICE_SOURCE',
        `Cannot label execution as REAL_ON_DEVICE without strict SDK on_device confirmation (got: ${sdkSource}).`,
      )
    }
    return true
  }

  if (classification === InferenceClassification.MOCK_LOCAL) {
    return true
  }

  if (classification === InferenceClassification.CLOUD) {
    return true
  }

  throw new InferenceClassificationError(
    'UNKNOWN_CLASSIFICATION',
    `Unrecognized inference classification: ${classification}.`,
  )
}
