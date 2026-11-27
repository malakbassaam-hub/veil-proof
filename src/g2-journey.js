import { CloudEgressBoundary } from './cloud-boundary.js'
import { ConsentRouter, RoutingState } from './consent-router.js'
import { computePayloadHash } from './privacy-guard.js'
import { prepareEvidenceBackedGraph } from './graph-preparation.js'
import { G2JourneyState, G2StateMachine } from './g2-state-machine.js'
import { localizeG2CloudAnswer, validateG2CloudAnswer } from './g2-cloud.js'
import { sanitizeDeviceObservation, DeviceState } from './on-device-workflow.js'
import {
  LOCAL_ANALYSIS_FALLBACK_REASONS,
  LocalAnalysisEngine,
  selectDeterministicEdge,
} from './local-analysis.js'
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
  #privacyGuard = null
  #localProvenance = EvidenceProvenance.UNVERIFIED
  #onDevice = null
  #onDeviceAttempted = false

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

  get privacyGuard() {
    return this.#privacyGuard
  }

  get receipt() {
    return this.#receipt ? Object.freeze({ ...this.#receipt }) : null
  }

  get onDeviceObservation() { return this.#onDevice }

  beginOnDevice() {
    if (this.state !== G2JourneyState.REVIEW || this.#onDeviceAttempted || this.#boundary.getAuditLog().length) {
      throw new G2JourneyError('LOCAL_ATTEMPT_NOT_ALLOWED', 'One explicitly chosen local attempt is allowed per fresh review before any cloud attempt.')
    }
    this.#onDeviceAttempted = true
    this.#machine.transitionTo(G2JourneyState.LOCAL_AI_RUNNING, 'User selected on-device reasoning; cloud remains unauthorized')
    return this.review
  }

  completeOnDevice({ result, observation }) {
    if (this.state !== G2JourneyState.LOCAL_AI_RUNNING) throw new G2JourneyError('INVALID_JOURNEY_STATE', 'No local inference is in progress.')
    this.#onDevice = sanitizeDeviceObservation({ ...observation, inferenceSource: result?.response?.inferenceSource,
      state: DeviceState.BLOCKED, responseValidation: 'INVALID' })
    if (result?.response?.inferenceSource !== 'on_device') throw new G2JourneyError('ON_DEVICE_SOURCE_UNCONFIRMED', 'The SDK did not attribute this result to on-device inference.')
    if (observation?.reviewedPayloadHash !== this.#payloadHash || observation?.initialized !== true || observation?.generationAttempts !== 1) {
      throw new G2JourneyError('LOCAL_REVIEW_HASH_MISMATCH', 'The local result is not bound to this reviewed graph.')
    }
    let answer
    try {
      const text = result.response.text()
      if (typeof text !== 'string' || text.length > 4096) throw Error()
      answer = validateG2CloudAnswer(JSON.parse(text), this.#safeGraph, { sensitiveItems: this.#sensitiveItems })
    } catch { throw new G2JourneyError('ON_DEVICE_RESPONSE_INVALID', 'The local answer did not validate against the reviewed graph.') }
    this.#onDevice = sanitizeDeviceObservation({ ...observation, inferenceSource: 'on_device',
      state: DeviceState.VERIFIED_ON_DEVICE, responseValidation: 'VALIDATED' })
    const graph = this.rehydrate()
    this.#router.transitionTo(RoutingState.CONSENT_DENIED, 'On-device result selected; no cloud authorization granted')
    this.#receipt = { route: 'ON_DEVICE', cloudPayloadSent: false, delivery: 'NOT_ATTEMPTED', egressAttempts: 0,
      payloadHash: this.#payloadHash, provenance: this.#onDevice.provenance,
      localProvenance: this.#localProvenance, cloudProvenance: null, onDevice: this.#onDevice,
      analysisEngine: this.#onDevice.state === DeviceState.VERIFIED_ON_DEVICE ? LocalAnalysisEngine.GEMINI_NANO : null,
      responseValidation: 'VALIDATED', graph, answer,
      ...(this.#privacyGuard ? { privacyGuard: this.#privacyGuard } : {}),
      localEdge: localizeG2CloudAnswer(answer, this.#safeGraph, graph) }
    this.#machine.transitionTo(G2JourneyState.LOCAL_AI_DONE, 'SDK local response validated and rehydrated; graph extraction remains deterministic')
    return this.receipt
  }

  failOnDevice(observation) {
    if (this.state !== G2JourneyState.LOCAL_AI_RUNNING) throw new G2JourneyError('INVALID_JOURNEY_STATE', 'No local inference is in progress.')
    this.#onDevice = sanitizeDeviceObservation(observation)
    const unexpected = this.#onDevice.inferenceSource === 'in_cloud'
    this.#machine.transitionTo(unexpected ? G2JourneyState.BLOCKED_BY_GUARD : G2JourneyState.REVIEW,
      unexpected ? 'Unexpected SDK cloud source; no verified local result' : 'Local attempt stopped; exact review retained; no automatic retry')
    if (unexpected) this.#receipt = { route: 'LOCAL_ATTEMPT_FAILED', cloudPayloadSent: null, delivery: 'UNEXPECTED_SDK_SOURCE',
      egressAttempts: 0, payloadHash: this.#payloadHash, provenance: EvidenceProvenance.BLOCKED,
      localProvenance: this.#localProvenance, cloudProvenance: EvidenceProvenance.UNVERIFIED, onDevice: this.#onDevice,
      ...(this.#privacyGuard ? { privacyGuard: this.#privacyGuard } : {}) }
  }

  completeDeterministicFallback({ observation, reason } = {}) {
    if (this.state !== G2JourneyState.LOCAL_AI_RUNNING) {
      throw new G2JourneyError('INVALID_JOURNEY_STATE', 'No local inference is in progress.')
    }
    const failed = sanitizeDeviceObservation({ ...observation, failureCode: observation?.failureCode ?? reason })
    this.#onDevice = failed
    if (failed.inferenceSource === 'in_cloud') {
      this.#receipt = { route: 'LOCAL_ATTEMPT_FAILED', cloudPayloadSent: null, delivery: 'UNEXPECTED_SDK_SOURCE',
        egressAttempts: 0, payloadHash: this.#payloadHash, provenance: EvidenceProvenance.BLOCKED,
        localProvenance: this.#localProvenance, cloudProvenance: EvidenceProvenance.UNVERIFIED, onDevice: failed,
        ...(this.#privacyGuard ? { privacyGuard: this.#privacyGuard } : {}) }
      this.#machine.transitionTo(G2JourneyState.BLOCKED_BY_GUARD, 'Unexpected SDK cloud source; deterministic fallback refused')
      throw new G2JourneyError('UNEXPECTED_SDK_SOURCE', 'The SDK reported an unexpected cloud source; no local fallback was taken.')
    }
    if (!LOCAL_ANALYSIS_FALLBACK_REASONS.has(reason)) {
      this.#machine.transitionTo(G2JourneyState.REVIEW, 'Deterministic fallback was not permitted for this local failure')
      throw new G2JourneyError('LOCAL_FALLBACK_NOT_ALLOWED', 'This local failure is not eligible for deterministic fallback.')
    }
    if (failed.reviewedPayloadHash !== this.#payloadHash || failed.failureCode !== reason) {
      this.#machine.transitionTo(G2JourneyState.REVIEW, 'Fallback evidence does not match the reviewed local attempt')
      throw new G2JourneyError('LOCAL_REVIEW_HASH_MISMATCH', 'Fallback evidence must match the reviewed payload and failure.')
    }
    if (this.#localProvenance !== EvidenceProvenance.DETERMINISTIC_LOCAL) {
      this.#machine.transitionTo(G2JourneyState.REVIEW, 'Deterministic fallback requires verified deterministic extraction')
      throw new G2JourneyError('LOCAL_FALLBACK_UNAVAILABLE', 'The reviewed graph is not attributed to the deterministic local engine.')
    }

    let answer, graph, localEdge
    try {
      answer = validateG2CloudAnswer(selectDeterministicEdge(this.#safeGraph), this.#safeGraph, {
        sensitiveItems: this.#sensitiveItems,
      })
      graph = this.rehydrate()
      localEdge = localizeG2CloudAnswer(answer, this.#safeGraph, graph)
    } catch {
      this.#machine.transitionTo(G2JourneyState.REVIEW, 'Deterministic fallback could not produce a reviewed edge')
      throw new G2JourneyError('LOCAL_FALLBACK_UNAVAILABLE', 'The deterministic local engine could not produce a reviewed result.')
    }

    this.#router.transitionTo(RoutingState.CONSENT_DENIED, 'Deterministic local fallback selected; no cloud authorization granted')
    this.#receipt = {
      route: 'LOCAL_ONLY',
      cloudPayloadSent: false,
      delivery: 'NOT_ATTEMPTED',
      egressAttempts: 0,
      payloadHash: this.#payloadHash,
      provenance: EvidenceProvenance.DETERMINISTIC_LOCAL,
      localProvenance: this.#localProvenance,
      cloudProvenance: null,
      responseValidation: 'NOT_CHECKED',
      graph,
      answer,
      localEdge,
      analysisEngine: LocalAnalysisEngine.DETERMINISTIC_LOCAL,
      fallback: { used: true, from: LocalAnalysisEngine.GEMINI_NANO,
        to: LocalAnalysisEngine.DETERMINISTIC_LOCAL, reason },
      onDevice: failed,
      ...(this.#privacyGuard ? { privacyGuard: this.#privacyGuard } : {}),
    }
    this.#machine.transitionTo(G2JourneyState.LOCAL_AI_DONE, 'Deterministic local fallback produced a reviewed edge; no cloud sender was called')
    return this.receipt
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
      this.#privacyGuard = prepared.privacyGuard ?? null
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
      ...(this.#onDevice ? { onDevice: this.#onDevice } : {}),
      ...(this.#privacyGuard ? { privacyGuard: this.#privacyGuard } : {}),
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
        ...(this.#onDevice ? { onDevice: this.#onDevice } : {}),
        ...(this.#privacyGuard ? { privacyGuard: this.#privacyGuard } : {}),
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
