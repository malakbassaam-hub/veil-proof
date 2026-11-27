// One explicit, bounded local attempt. No SDK, cloud sender, storage or fallback imports.
import { computePayloadHash } from './privacy-guard.js'
import { requireReadyNano, NanoReadinessError } from './nano-readiness.js'

export const DeviceState = Object.freeze({
  AVAILABLE: 'AVAILABLE', UNAVAILABLE: 'UNAVAILABLE', DOWNLOAD_REQUIRED: 'DOWNLOAD_REQUIRED',
  BLOCKED: 'BLOCKED', VERIFIED_ON_DEVICE: 'VERIFIED_ON_DEVICE',
})

export function deviceStateFor(error) {
  if (error?.code === 'NANO_DOWNLOAD_REQUIRES_APPROVAL') return DeviceState.DOWNLOAD_REQUIRED
  if (['NANO_UNAVAILABLE', 'NANO_API_MISSING'].includes(error?.code)) return DeviceState.UNAVAILABLE
  return DeviceState.BLOCKED
}

export const ON_DEVICE_ANSWER_SCHEMA = Object.freeze({
  type: 'object',
  properties: { source: { type: 'string' }, relationship: { type: 'string' }, target: { type: 'string' }, explanation: { type: 'string' } },
  required: ['source', 'relationship', 'target', 'explanation'], additionalProperties: false,
})

export function localGraphPrompt(payload, requestId) {
  return [
    'You receive a synthetic pseudonymous knowledge graph as JSON.',
    'Select exactly one edge that explicitly exists in the graph. Do not infer a new relationship.',
    'Return JSON only with source, relationship, target and a short explanation.',
    'Copy the selected edge source and target IDs exactly. Use its type as relationship.',
    'Never replace IDs with names. The explanation must refer only to the selected edge.',
    'Local request identifier (do not include in the answer): ' + requestId,
    'GRAPH:', payload,
  ].join('\n')
}

export class OnDeviceRunError extends Error {
  constructor(code, observation) { super(code); this.name = 'OnDeviceRunError'; this.code = code; this.observation = observation }
}

// Return only allowlisted metadata. In particular, never export raw provider errors, text or prompts.
export function sanitizeDeviceObservation(value = {}) {
  const provenance = ['SDK_REPORTED', 'MOCK'].includes(value.provenance)
    ? value.provenance : 'UNVERIFIED'
  const source = ['on_device', 'in_cloud'].includes(value.inferenceSource) ? value.inferenceSource : null
  const validated = value.responseValidation === 'VALIDATED'
  const requestedState = Object.values(DeviceState).includes(value.state) ? value.state : DeviceState.BLOCKED
  const state = requestedState === DeviceState.VERIFIED_ON_DEVICE && !(source === 'on_device' && validated && provenance === 'SDK_REPORTED' && value.initialized === true && value.initializationAttempts === 1 && value.generationAttempts === 1)
    ? DeviceState.BLOCKED : requestedState
  return Object.freeze({
    mode: 'ONLY_ON_DEVICE', state, provenance, inferenceSource: source,
    phase: ['READINESS','MODEL_FACTORY','INITIALIZING','GENERATING','RESPONSE','VALIDATED'].includes(value.phase) ? value.phase : 'READINESS',
    runtimeErrorName: ['FirebaseError','TypeError','AbortError','NotAllowedError','NotSupportedError','InvalidStateError','OperationError','QuotaExceededError','UnknownError'].includes(value.runtimeErrorName) ? value.runtimeErrorName : null,
    runtimeHint: ['kErrorUnknown','api-not-enabled','user activation','model not available'].includes(value.runtimeHint) ? value.runtimeHint : null,
    requestId: /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(value.requestId ?? '') ? value.requestId : null,
    reviewedPayloadHash: /^[a-f0-9]{64}$/.test(value.reviewedPayloadHash ?? '') ? value.reviewedPayloadHash : null,
    promptHash: /^[a-f0-9]{64}$/.test(value.promptHash ?? '') ? value.promptHash : null,
    initializationAttempts: value.initializationAttempts === 1 ? 1 : 0,
    initialized: value.initialized === true,
    generationAttempts: value.generationAttempts === 1 ? 1 : 0,
    responseValidation: validated ? 'VALIDATED' : value.responseValidation === 'INVALID' ? 'INVALID' : 'NOT_CHECKED',
    latencyMs: Number.isFinite(value.latencyMs) ? Math.max(0, Math.min(600000, Math.round(value.latencyMs))) : null,
    failureCode: ['NANO_API_MISSING','NANO_READINESS_TIMEOUT','NANO_DOWNLOAD_REQUIRES_APPROVAL','NANO_UNAVAILABLE','NANO_READINESS_UNVERIFIED','ON_DEVICE_CANCELLED','LOCAL_REVIEW_HASH_MISMATCH','ON_DEVICE_TIMEOUT','ON_DEVICE_SOURCE_UNCONFIRMED','ON_DEVICE_RUNTIME_ERROR','ON_DEVICE_RESPONSE_INVALID','LOCAL_ATTEMPT_NOT_ALLOWED','INVALID_JOURNEY_STATE'].includes(value.failureCode) ? value.failureCode : null,
    model: 'Chrome built-in model via Firebase AI Logic', modelVersion: 'UNVERIFIED',
    offlineProof: 'NOT_ESTABLISHED',
    fieldProvenance: { inferenceSource: provenance, responseValidation: 'APP_AUDIT', initialized: 'APP_AUDIT',
      latencyMs: 'APP_AUDIT', reviewedPayloadHash: 'APP_AUDIT', promptHash: 'APP_AUDIT', modelVersion: 'UNVERIFIED', offlineProof: 'UNVERIFIED' },
  })
}

export async function runOnDeviceReview({ review, createModel, readiness = requireReadyNano, signal, timeoutMs = 180000, onStage = () => {} }) {
  const observation = { state: DeviceState.BLOCKED, phase: 'READINESS', initializationAttempts: 0, generationAttempts: 0, initialized: false,
    requestId: crypto.randomUUID(), reviewedPayloadHash: review?.payloadHash }
  const started = performance.now(), controller = new AbortController()
  let timer, abortListener
  const aborted = new Promise((_, reject) => {
    abortListener = () => reject(new OnDeviceRunError('ON_DEVICE_CANCELLED', sanitizeDeviceObservation(observation)))
    controller.signal.addEventListener('abort', abortListener, { once: true })
  })
  const externalAbort = () => controller.abort()
  signal?.addEventListener('abort', externalAbort, { once: true })
  if (signal?.aborted) controller.abort()
  const task = async () => {
    if (signal?.aborted) throw new OnDeviceRunError('ON_DEVICE_CANCELLED')
    if (!review || typeof createModel !== 'function' || await computePayloadHash(review.outgoingPayload) !== review.payloadHash) throw new OnDeviceRunError('LOCAL_REVIEW_HASH_MISMATCH')
    // These checks perform availability() only. Never initialize downloadable/downloading models.
    await readiness()
    if (controller.signal.aborted) throw new OnDeviceRunError('ON_DEVICE_CANCELLED')
    observation.state = DeviceState.AVAILABLE
    onStage('AVAILABLE', sanitizeDeviceObservation(observation))
    const prompt = localGraphPrompt(review.outgoingPayload, observation.requestId)
    observation.promptHash = await computePayloadHash(prompt)
    await readiness()
    if (controller.signal.aborted) throw new OnDeviceRunError('ON_DEVICE_CANCELLED')
    observation.phase = 'MODEL_FACTORY'
    const descriptor = await createModel({ signal: controller.signal, responseConstraint: ON_DEVICE_ANSWER_SCHEMA })
    if (controller.signal.aborted) throw new OnDeviceRunError('ON_DEVICE_CANCELLED')
    observation.provenance = descriptor.provenance
    observation.initializationAttempts = 1
    observation.phase = 'INITIALIZING'
    onStage('INITIALIZING', sanitizeDeviceObservation(observation))
    await descriptor.model.initializeDeviceModel(progress => {
      if (Number.isFinite(progress) && progress < 1) {
        observation.failureCode = 'NANO_DOWNLOAD_REQUIRES_APPROVAL'
        observation.state = DeviceState.DOWNLOAD_REQUIRED
        controller.abort()
      }
    })
    observation.initialized = true
    await readiness()
    if (controller.signal.aborted) throw new OnDeviceRunError('ON_DEVICE_CANCELLED')
    observation.generationAttempts = 1
    observation.phase = 'GENERATING'
    onStage('GENERATING', sanitizeDeviceObservation(observation))
    const result = await descriptor.model.generateContent(prompt)
    observation.phase = 'RESPONSE'
    observation.inferenceSource = result?.response?.inferenceSource ?? null
    observation.latencyMs = performance.now() - started
    if (observation.inferenceSource !== 'on_device') throw new OnDeviceRunError('ON_DEVICE_SOURCE_UNCONFIRMED')
    if (controller.signal.aborted) throw new OnDeviceRunError('ON_DEVICE_CANCELLED')
    return { result, observation: sanitizeDeviceObservation(observation) }
  }
  try {
    return await Promise.race([task(), aborted, new Promise((_, reject) => {
      timer = setTimeout(() => { observation.failureCode = 'ON_DEVICE_TIMEOUT'; reject(new OnDeviceRunError('ON_DEVICE_TIMEOUT')); controller.abort() }, timeoutMs)
    })])
  } catch (error) {
    observation.runtimeErrorName = error?.name
    observation.runtimeHint = ['kErrorUnknown','api-not-enabled','user activation','model not available'].find(hint => String(error?.message ?? '').includes(hint))
    const code = observation.failureCode ?? (error instanceof NanoReadinessError || error instanceof OnDeviceRunError ? error.code : 'ON_DEVICE_RUNTIME_ERROR')
    observation.state = deviceStateFor({ code }); observation.failureCode = code; observation.latencyMs = performance.now() - started
    throw new OnDeviceRunError(code, sanitizeDeviceObservation(observation))
  } finally {
    clearTimeout(timer); signal?.removeEventListener('abort', externalAbort)
    controller.signal.removeEventListener('abort', abortListener)
    controller.abort()
  }
}
