import { CloudEgressBoundary } from './cloud-boundary.js'
import { ConsentRouter, RoutingState } from './consent-router.js'
import { computePayloadHash } from './privacy-guard.js'
import { prepareEvidenceBackedGraph } from './graph-preparation.js'
import { G2JourneyState, G2StateMachine } from './g2-state-machine.js'
import { localizeG2CloudAnswer, validateG2CloudAnswer } from './g2-cloud.js'
import {
  EvidenceProvenance,
  resolveCloudProvenance,
  resolveLocalProvenance,
} from './evidence.js'

const GUARD_FAILURE_CODES = new Set([
  'EXPLICIT_APPROVAL_REQUIRED',
  'INACTIVE_TOKEN',
  'INVALID_ROUTER_STATE',
  'CONSENT_ALREADY_USED',
  'CONSENT_EXPIRED',
  'CONSENT_REVOKED',
  'RETRY_REVIEW_REQUIRED',
  'MISSING_TOKEN',
  'PAYLOAD_HASH_MISMATCH',
  'RAW_SENSITIVE_DATA_LEAK',
  'CASE_INSENSITIVE_DATA_LEAK',
  'URL_ENCODED_DATA_LEAK',
  'BASE64_ENCODED_DATA_LEAK',
  'HEX_ENCODED_DATA_LEAK',
  'ZERO_WIDTH_DATA_LEAK',
  'SPLIT_DATA_LEAK',
  'UNREDACTED_SENSITIVE_CONTENT',
  'REHYDRATION_MAP_SERIALIZED',
  'PSEUDONYM_MAP_LEAK',
  'SENSITIVE_GRAPH_PAYLOAD',
  'RELATIONSHIP_ENDPOINT_MISSING',
])

export class G2JourneyError extends Error {
  constructor(code, message) {
    super(message)
    this.name = 'G2JourneyError'
    this.code = code
  }
}

function isGuardFailure(error) {
  return GUARD_FAILURE_CODES.has(error?.code)
}

export class G2Journey {
  #machine = new G2StateMachine()
  #router
  #boundary
  #extraction = null
  #safeGraph = null
  #outgoingPayload = null
  #payloadHash = null
  #vault = null
  #sensitiveItems = []
  #receipt = null
  #localProvenance = EvidenceProvenance.UNVERIFIED

  constructor({ router = new ConsentRouter(), boundary = null } = {}) {
    this.#router = router
    this.#boundary = boundary ?? new CloudEgressBoundary({ router })
  }

  get state() {
    return this.#machine.state
  }

  get history() {
    return this.#machine.history
  }

  get payloadHash() {
    return this.#payloadHash
  }

  get localProvenance() {
    return this.#localProvenance
  }

  get receipt() {
    return this.#receipt ? Object.freeze({ ...this.#receipt }) : null
  }

  get review() {
    if (!this.#outgoingPayload) return null
    return Object.freeze({
      safeGraph: this.#safeGraph,
      outgoingPayload: this.#outgoingPayload,
      payloadHash: this.#payloadHash,
      vault: this.#vault,
    })
  }

  async runLocal(extractor, { provenance = EvidenceProvenance.UNVERIFIED } = {}) {
    if (this.#machine.state !== G2JourneyState.IDLE) {
      throw new G2JourneyError(
        'INVALID_JOURNEY_STATE',
        `Local extraction requires IDLE; current state is ${this.#machine.state}.`,
      )
    }
    if (typeof extractor !== 'function') {
      throw new G2JourneyError('EXTRACTOR_REQUIRED', 'A local extractor function is required.')
    }

    this.#machine.transitionTo(G2JourneyState.LOCAL_RUNNING, 'Local extraction started')
    try {
      const result = await extractor()
      const extraction = result?.extraction ?? result
      if (!extraction || typeof extraction !== 'object') {
        throw new G2JourneyError('INVALID_EXTRACTION', 'Local extraction returned no graph.')
      }
      this.#extraction = extraction
      this.#localProvenance = resolveLocalProvenance({ claimed: provenance, result })
      this.#machine.transitionTo(G2JourneyState.LOCAL_DONE, 'Local extraction returned a graph')
      return extraction
    } catch (error) {
      if (this.#machine.state === G2JourneyState.LOCAL_RUNNING) {
        this.#machine.transitionTo(G2JourneyState.LOCAL_UNAVAILABLE, 'Local extraction failed')
      }
      throw error
    }
  }

  async prepareReview({
    sourceText,
    extraction = this.#extraction,
    entityTypes,
    relationshipTypes,
    claimSupport = null,
    sensitiveItems = [],
  } = {}) {
    const state = this.#machine.state
    if (state !== G2JourneyState.LOCAL_DONE && state !== G2JourneyState.LOCAL_UNAVAILABLE) {
      throw new G2JourneyError(
        'INVALID_JOURNEY_STATE',
        `Review preparation requires LOCAL_DONE or LOCAL_UNAVAILABLE; current state is ${state}.`,
      )
    }
    if (!extraction) {
      throw new G2JourneyError('MISSING_EXTRACTION', 'A graph extraction is required before review.')
    }

    this.#machine.transitionTo(G2JourneyState.SANITIZING, 'Preparing safe review payload')
    try {
      const prepared = prepareEvidenceBackedGraph({
        extraction,
        sourceText,
        entityTypes,
        relationshipTypes,
        claimSupport,
        sensitiveItems,
      })
      const payloadHash = await computePayloadHash(prepared.outgoingPayload)
      const consent = await this.#router.requestConsent(
        prepared.outgoingPayload,
        'G2 graph review: explicit approval required before any cloud transmission',
      )
      if (consent.payloadHash !== payloadHash) {
        throw new G2JourneyError(
          'PAYLOAD_HASH_MISMATCH',
          'The consent request hash does not match the prepared payload.',
        )
      }

      this.#safeGraph = prepared.safeGraph
      this.#outgoingPayload = prepared.outgoingPayload
      this.#payloadHash = payloadHash
      this.#vault = prepared.vault
      // Derive the known labels ourselves, even if the caller omitted a list.
      this.#sensitiveItems = [...new Set([...sensitiveItems, ...Object.values(prepared.localMapping)])]
      this.#machine.transitionTo(G2JourneyState.REVIEW, 'Safe payload ready for explicit consent')
      return this.review
    } catch (error) {
      if (this.#machine.state === G2JourneyState.SANITIZING) {
        this.#machine.transitionTo(
          G2JourneyState.BLOCKED_BY_GUARD,
          'Review preparation failed closed',
        )
      }
      throw error
    }
  }

  denyConsent() {
    if (this.#machine.state !== G2JourneyState.REVIEW) {
      throw new G2JourneyError(
        'INVALID_JOURNEY_STATE',
        `Consent denial requires REVIEW; current state is ${this.#machine.state}.`,
      )
    }
    this.#router.transitionTo(RoutingState.CONSENT_DENIED, 'User declined cloud processing')
    this.#machine.transitionTo(G2JourneyState.CONSENT_DENIED, 'User declined cloud processing')
    const localGraph = this.#vault.rehydrate(this.#safeGraph)
    const audits = this.#boundary.getAuditLog()
    const egressAttempts = audits.reduce((sum, entry) => sum + entry.metadata.attempts, 0)
    this.#receipt = {
      route: 'LOCAL_ONLY',
      cloudPayloadSent: egressAttempts ? null : false,
      delivery: egressAttempts ? 'UNKNOWN_ON_FAILURE' : 'NOT_ATTEMPTED',
      egressAttempts,
      payloadHash: this.#payloadHash,
      provenance: this.#localProvenance,
      localProvenance: this.#localProvenance,
      cloudProvenance: egressAttempts ? EvidenceProvenance.BLOCKED : null,
      graph: localGraph,
      ...(egressAttempts ? { auditEntry: audits.at(-1) } : {}),
    }
    return this.receipt
  }

  async prepareRetryReview() {
    if (this.state !== G2JourneyState.CLOUD_ERROR) {
      throw new G2JourneyError('INVALID_JOURNEY_STATE', 'A retry review requires a failed cloud attempt.')
    }
    await this.#boundary.prepareRetryReview(this.#outgoingPayload)
    this.#machine.transitionTo(G2JourneyState.REVIEW, 'Same bytes; additional transmission needs fresh explicit approval')
    return this.review
  }

  recordResponseValidation(valid) {
    if (this.state !== G2JourneyState.CLOUD_DONE) {
      throw new G2JourneyError('INVALID_JOURNEY_STATE', 'Response validation requires a completed transmission.')
    }
    this.#receipt.responseValidation = valid === true ? 'VALIDATED' : 'INVALID'
    if (valid !== true) this.#machine.transitionTo(G2JourneyState.CLOUD_RESPONSE_INVALID, 'Response did not match the reviewed graph')
    return this.receipt
  }

  completeCloudResult() {
    if (this.state !== G2JourneyState.CLOUD_DONE) {
      throw new G2JourneyError('INVALID_JOURNEY_STATE', 'A completed transmission is required before response validation.')
    }
    try {
      const text = this.#receipt.result?.response?.text?.()
      if (typeof text !== 'string' || !text.trim()) {
        throw new G2JourneyError('EMPTY_CLOUD_RESPONSE', 'The cloud sender returned no response text.')
      }
      const answer = validateG2CloudAnswer(JSON.parse(text), this.#safeGraph, {
        sensitiveItems: this.#sensitiveItems,
      })
      const graph = this.rehydrate()
      const localEdge = localizeG2CloudAnswer(answer, this.#safeGraph, graph)
      this.#receipt.graph = graph
      this.#receipt.answer = answer
      this.#receipt.localEdge = localEdge
      this.recordResponseValidation(true)
      return this.receipt
    } catch (error) {
      this.recordResponseValidation(false)
      // Never retain or propagate an arbitrary model response or parser excerpt.
      throw new G2JourneyError('CLOUD_RESPONSE_INVALID', 'The response did not validate against the exact reviewed graph.')
    }
  }

  async approveAndSend({
    approved,
    sender,
    model = 'synthetic-test-sender',
    provenance = EvidenceProvenance.UNVERIFIED,
  } = {}) {
    if (this.#machine.state !== G2JourneyState.REVIEW) {
      throw new G2JourneyError(
        'INVALID_JOURNEY_STATE',
        `Cloud approval requires REVIEW; current state is ${this.#machine.state}.`,
      )
    }
    if (approved !== true) {
      this.denyConsent()
      throw new G2JourneyError(
        'EXPLICIT_APPROVAL_REQUIRED',
        'Strict boolean true approval is required before cloud transmission.',
      )
    }
    if (typeof sender !== 'function') {
      throw new G2JourneyError('SENDER_REQUIRED', 'A cloud sender function is required.')
    }

    const consentToken = await this.#router.grantConsent({
      approved: true,
      payload: this.#outgoingPayload,
    })
    if (consentToken.payloadHash !== this.#payloadHash) {
      this.#machine.transitionTo(G2JourneyState.BLOCKED_BY_GUARD, 'Consent token hash mismatch')
      throw new G2JourneyError(
        'PAYLOAD_HASH_MISMATCH',
        'The consent token is not bound to the prepared payload.',
      )
    }

    this.#machine.transitionTo(G2JourneyState.SENDING, 'Explicit consent granted')
    try {
      const { result, auditEntry } = await this.#boundary.executeCloudEgress({
        payload: this.#outgoingPayload,
        consentToken,
        sender,
        sensitiveItems: this.#sensitiveItems,
        metadata: {
          model,
          caller: 'g2-synthetic-journey',
        },
      })
      const cloudProvenance = resolveCloudProvenance({ claimed: provenance, result })
      this.#receipt = {
        route: 'CLOUD',
        cloudPayloadSent: true,
        payloadHash: this.#payloadHash,
        provenance: cloudProvenance,
        localProvenance: this.#localProvenance,
        cloudProvenance,
        auditEntry,
        result,
        responseValidation: 'NOT_CHECKED',
        egressAttempts: auditEntry.metadata.totalAttempts,
        delivery: 'SENDER_RETURNED',
      }
      this.#machine.transitionTo(G2JourneyState.CLOUD_DONE, 'Cloud transmission completed')
      return this.receipt
    } catch (error) {
      this.#machine.transitionTo(
        isGuardFailure(error) ? G2JourneyState.BLOCKED_BY_GUARD : G2JourneyState.CLOUD_ERROR,
        'Cloud transmission did not complete',
      )
      throw error
    }
  }

  rehydrate() {
    if (!this.#vault || !this.#safeGraph) {
      throw new G2JourneyError('NO_REVIEW_GRAPH', 'No review graph is available for rehydration.')
    }
    return this.#vault.rehydrate(this.#safeGraph)
  }
}
