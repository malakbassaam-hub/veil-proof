import assert from 'node:assert/strict'
import test from 'node:test'
import { CloudEgressBoundary } from '../src/cloud-boundary.js'
import { ConsentRouter, RoutingState } from '../src/consent-router.js'
import { extractDeterministicGraph } from '../src/deterministic-extractor.js'
import { buildEvidenceReceipt, EvidenceProvenance } from '../src/evidence.js'
import { buildEvidenceReport } from '../src/evidence-report.js'
import { G2Journey } from '../src/g2-journey.js'
import { G2JourneyState } from '../src/g2-state-machine.js'
import { SYNTHETIC_GRAPH_DOCUMENT } from '../src/graph-benchmark.js'
import {
  LOCAL_ANALYSIS_FALLBACK_REASONS,
  LocalAnalysisEngine,
  localAnalysisFallbackReason,
  selectDeterministicEdge,
} from '../src/local-analysis.js'

async function deterministicReview() {
  const router = new ConsentRouter()
  const boundary = new CloudEgressBoundary({ router })
  const journey = new G2Journey({ router, boundary })
  const deterministic = extractDeterministicGraph()
  const labels = deterministic.extraction.entities.map((entity) => entity.label)
  await journey.runLocal(async () => deterministic)
  const review = await journey.prepareReview({
    sourceText: SYNTHETIC_GRAPH_DOCUMENT,
    sensitiveItems: labels,
  })
  return { router, boundary, journey, review, deterministic }
}

function failedObservation(review, failureCode, overrides = {}) {
  return {
    state: 'UNAVAILABLE',
    phase: 'READINESS',
    reviewedPayloadHash: review.payloadHash,
    initialized: false,
    initializationAttempts: 0,
    generationAttempts: 0,
    failureCode,
    ...overrides,
  }
}

test('classifies only bounded local model failures as deterministic-fallback eligible', () => {
  for (const reason of [
    'NANO_API_MISSING',
    'NANO_READINESS_TIMEOUT',
    'NANO_DOWNLOAD_REQUIRES_APPROVAL',
    'NANO_UNAVAILABLE',
    'NANO_READINESS_UNVERIFIED',
    'ON_DEVICE_TIMEOUT',
    'ON_DEVICE_SOURCE_UNCONFIRMED',
    'ON_DEVICE_RUNTIME_ERROR',
    'ON_DEVICE_RESPONSE_INVALID',
  ]) {
    assert.equal(LOCAL_ANALYSIS_FALLBACK_REASONS.has(reason), true)
    assert.equal(localAnalysisFallbackReason({ code: reason }), reason)
  }
  for (const reason of [
    'ON_DEVICE_CANCELLED',
    'LOCAL_REVIEW_HASH_MISMATCH',
    'LOCAL_ATTEMPT_NOT_ALLOWED',
    'INVALID_JOURNEY_STATE',
    'UNKNOWN',
  ]) {
    assert.equal(localAnalysisFallbackReason({ code: reason }), null)
  }
})

test('selects an edge already present in the reviewed graph and rejects unsafe inputs', () => {
  const graph = {
    nodes: [{ id: 'PERSON_001' }, { id: 'COMPANY_001' }],
    edges: [
      { source: 'PERSON_001', target: 'COMPANY_001', type: 'FOUNDED' },
      { source: 'MISSING', target: 'COMPANY_001', type: 'OWNS' },
    ],
  }
  assert.deepEqual(selectDeterministicEdge(graph), {
    source: 'PERSON_001',
    relationship: 'FOUNDED',
    target: 'COMPANY_001',
    explanation: 'Selected by the deterministic local engine from an edge already present in the reviewed graph.',
  })
  assert.throws(() => selectDeterministicEdge({ nodes: [], edges: [] }), /no selectable/)
  assert.throws(() => selectDeterministicEdge({ nodes: [{ id: 'PERSON_001' }], edges: [] }), /no selectable/)
  assert.throws(() => selectDeterministicEdge(null), /reviewed graph/)
})

test('completes a valid local result with deterministic fallback and zero cloud egress', async () => {
  const { router, boundary, journey, review, deterministic } = await deterministicReview()
  journey.beginOnDevice()

  const receipt = journey.completeDeterministicFallback({
    observation: failedObservation(review, 'NANO_UNAVAILABLE'),
    reason: 'NANO_UNAVAILABLE',
  })

  assert.equal(journey.state, G2JourneyState.LOCAL_AI_DONE)
  assert.equal(router.state, RoutingState.CONSENT_DENIED)
  assert.equal(boundary.getAuditLog().length, 0)
  assert.equal(receipt.route, 'LOCAL_ONLY')
  assert.equal(receipt.cloudPayloadSent, false)
  assert.equal(receipt.delivery, 'NOT_ATTEMPTED')
  assert.equal(receipt.egressAttempts, 0)
  assert.equal(receipt.provenance, EvidenceProvenance.DETERMINISTIC_LOCAL)
  assert.equal(receipt.localProvenance, EvidenceProvenance.DETERMINISTIC_LOCAL)
  assert.equal(receipt.analysisEngine, LocalAnalysisEngine.DETERMINISTIC_LOCAL)
  assert.deepEqual(receipt.fallback, {
    used: true,
    from: LocalAnalysisEngine.GEMINI_NANO,
    to: LocalAnalysisEngine.DETERMINISTIC_LOCAL,
    reason: 'NANO_UNAVAILABLE',
  })
  assert.equal(receipt.onDevice.state, 'UNAVAILABLE')
  assert.equal(receipt.onDevice.failureCode, 'NANO_UNAVAILABLE')
  assert.equal(receipt.responseValidation, 'NOT_CHECKED')
  assert.equal(receipt.answer.source, review.safeGraph.edges[0].source)
  assert.equal(receipt.answer.relationship, review.safeGraph.edges[0].type)
  assert.equal(receipt.answer.target, review.safeGraph.edges[0].target)
  assert.equal(receipt.localEdge.source, deterministic.extraction.relationships[0].source)
  assert.equal(receipt.localEdge.target, deterministic.extraction.relationships[0].target)
  assert.equal(JSON.stringify(receipt).includes('Nano 4'), false)
  assert.equal(JSON.stringify(receipt).includes('Gemini Nano verified'), false)
})

test('bounded timeout and runtime failure use the same deterministic local fallback', async () => {
  for (const reason of ['ON_DEVICE_TIMEOUT', 'ON_DEVICE_RUNTIME_ERROR']) {
    const { journey, review } = await deterministicReview()
    journey.beginOnDevice()
    const receipt = journey.completeDeterministicFallback({
      observation: failedObservation(review, reason),
      reason,
    })
    assert.equal(receipt.fallback.reason, reason)
    assert.equal(receipt.provenance, EvidenceProvenance.DETERMINISTIC_LOCAL)
  }
})

test('cancellation, review-hash mismatch, and unexpected cloud source never silently fall back', async () => {
  {
    const { journey, review } = await deterministicReview()
    journey.beginOnDevice()
    assert.throws(() => journey.completeDeterministicFallback({
      observation: failedObservation(review, 'ON_DEVICE_CANCELLED'),
      reason: 'ON_DEVICE_CANCELLED',
    }), { code: 'LOCAL_FALLBACK_NOT_ALLOWED' })
    assert.equal(journey.state, G2JourneyState.REVIEW)
    assert.equal(journey.receipt, null)
  }
  {
    const { journey, review } = await deterministicReview()
    journey.beginOnDevice()
    assert.throws(() => journey.completeDeterministicFallback({
      observation: failedObservation(review, 'LOCAL_REVIEW_HASH_MISMATCH'),
      reason: 'LOCAL_REVIEW_HASH_MISMATCH',
    }), { code: 'LOCAL_FALLBACK_NOT_ALLOWED' })
    assert.equal(journey.state, G2JourneyState.REVIEW)
  }
  {
    const { boundary, journey, review } = await deterministicReview()
    journey.beginOnDevice()
    assert.throws(() => journey.completeDeterministicFallback({
      observation: failedObservation(review, 'ON_DEVICE_SOURCE_UNCONFIRMED', {
        inferenceSource: 'in_cloud',
      }),
      reason: 'ON_DEVICE_SOURCE_UNCONFIRMED',
    }), { code: 'UNEXPECTED_SDK_SOURCE' })
    assert.equal(journey.state, G2JourneyState.BLOCKED_BY_GUARD)
    assert.equal(journey.receipt.route, 'LOCAL_ATTEMPT_FAILED')
    assert.equal(boundary.getAuditLog().length, 0)
  }
})

test('fallback refuses an unattributed graph instead of upgrading it to deterministic evidence', async () => {
  const router = new ConsentRouter()
  const boundary = new CloudEgressBoundary({ router })
  const journey = new G2Journey({ router, boundary })
  const extraction = {
    entities: [
      { label: 'Alice Alder', type: 'PERSON', evidence: 'Alice Alder founded Cedar Labs.' },
      { label: 'Cedar Labs', type: 'COMPANY', evidence: 'Alice Alder founded Cedar Labs.' },
    ],
    relationships: [{
      source: 'Alice Alder',
      target: 'Cedar Labs',
      type: 'FOUNDED',
      evidence: 'Alice Alder founded Cedar Labs.',
      confidence: 'explicit',
    }],
  }
  await journey.runLocal(async () => extraction)
  const review = await journey.prepareReview({ sourceText: 'Alice Alder founded Cedar Labs.' })
  journey.beginOnDevice()

  assert.throws(() => journey.completeDeterministicFallback({
    observation: failedObservation(review, 'NANO_UNAVAILABLE'),
    reason: 'NANO_UNAVAILABLE',
  }), { code: 'LOCAL_FALLBACK_UNAVAILABLE' })
  assert.equal(journey.state, G2JourneyState.REVIEW)
  assert.equal(boundary.getAuditLog().length, 0)
})

test('fallback evidence remains sanitized, attributed, and explicit about Nano limits', async () => {
  const { journey, review } = await deterministicReview()
  journey.beginOnDevice()
  const receipt = journey.completeDeterministicFallback({
    observation: failedObservation(review, 'ON_DEVICE_TIMEOUT'),
    reason: 'ON_DEVICE_TIMEOUT',
  })
  const exported = buildEvidenceReceipt({
    receipt,
    route: 'LOCAL_ONLY',
    exportedAt: '2026-11-26T00:00:00.000Z',
  })

  assert.equal(exported.analysisEngine, LocalAnalysisEngine.DETERMINISTIC_LOCAL)
  assert.deepEqual(exported.fallback, {
    used: true,
    from: LocalAnalysisEngine.GEMINI_NANO,
    to: LocalAnalysisEngine.DETERMINISTIC_LOCAL,
    reason: 'ON_DEVICE_TIMEOUT',
  })
  assert.equal(exported.egressAttempts, 0)
  assert.equal(exported.route, 'LOCAL_ONLY')
  assert.doesNotMatch(JSON.stringify(exported), /Alice Alder|Cedar Labs|localMapping|rehydrationMap/)

  const report = buildEvidenceReport(exported)
  assert.equal(report.route, 'LOCAL_ONLY')
  assert.equal(report.decision, 'LOCAL FALLBACK / deterministic engine completed; no cloud sender was called')
  assert.equal(report.localAnalysis.engine, LocalAnalysisEngine.DETERMINISTIC_LOCAL)
  assert.equal(report.localAnalysis.fallback.reason, 'ON_DEVICE_TIMEOUT')
  assert.match(report.provenance.local, /DETERMINISTIC LOCAL/)
  assert.ok(report.proven.some((claim) => /not Gemini Nano inference/.test(claim)))
  assert.ok(report.notProven.some((claim) => /deterministic fallback is Gemini Nano/.test(claim)))
  assert.doesNotMatch(JSON.stringify(report), /Alice Alder|Cedar Labs/)
})

test('receipt export strips hostile fallback metadata and never upgrades it', () => {
  const exported = buildEvidenceReceipt({
    receipt: {
      payloadHash: 'c'.repeat(64),
      analysisEngine: 'ALICE_ALDER_SECRET',
      fallback: {
        used: true,
        from: 'ALICE_ALDER_SECRET',
        to: LocalAnalysisEngine.DETERMINISTIC_LOCAL,
        reason: 'ALICE_ALDER_SECRET',
      },
    },
    route: 'LOCAL_ONLY',
  })
  assert.equal(exported.analysisEngine, null)
  assert.equal(exported.fallback, null)
  assert.ok(!JSON.stringify(exported).includes('ALICE_ALDER_SECRET'))
})


// Mocked inference only: exercise the real bounded workflow before completing fallback.
for (const scenario of ['unavailable', 'runtime failure', 'timeout']) test('mocked workflow '+scenario+' completes locally without cloud authorization', async t => {
  const { journey, boundary, review } = await deterministicReview()
  journey.beginOnDevice(); let generations=0, release
  if(scenario==='timeout')t.mock.timers.enable({apis:['setTimeout']})
  const { runOnDeviceReview }=await import('../src/on-device-workflow.js')
  const { requireReadyNano }=await import('../src/nano-readiness.js')
  const pending=runOnDeviceReview({review,timeoutMs:30,
    readiness:()=>requireReadyNano({availability:async()=>scenario==='unavailable'?'unavailable':'available'}),
    createModel:async()=>({provenance:'MOCK',model:{initializeDeviceModel:async()=>{},generateContent:async()=>{
      generations++; if(scenario==='runtime failure')throw new DOMException('kErrorUnknown synthetic','UnknownError')
      return new Promise(r=>{release=r})
    }}})})
  const outcome=pending.then(()=>{throw Error('Mock must fail')},e=>e)
  if(scenario==='timeout'){for(let i=0;i<100&&generations===0;i++)await new Promise(setImmediate);assert.equal(generations,1);t.mock.timers.tick(30)}
  const error=await outcome
  const receipt=journey.completeDeterministicFallback({observation:error.observation,reason:localAnalysisFallbackReason(error)})
  assert.equal(receipt.analysisEngine,'DETERMINISTIC_LOCAL');assert.equal(receipt.cloudPayloadSent,false)
  assert.equal(receipt.egressAttempts,0);assert.equal(boundary.getAuditLog().length,0)
  assert.equal(receipt.payloadHash,review.payloadHash);assert.equal(journey.review.outgoingPayload,review.outgoingPayload)
  await assert.rejects(journey.approveAndSend({approved:true,sender:async()=>{throw Error('UNAUTHORIZED_SENDER')}}),{code:'INVALID_JOURNEY_STATE'})
  release?.({response:{inferenceSource:'on_device',text:()=>'{"late":true}'}});await Promise.resolve()
  assert.equal(journey.receipt.analysisEngine,'DETERMINISTIC_LOCAL')
})

test('fallback refuses mismatched review hashes and contradictory failure evidence', async()=>{
 for(const overrides of [{reviewedPayloadHash:'f'.repeat(64)},{failureCode:'ON_DEVICE_CANCELLED'}]){
  const {journey,review,boundary}=await deterministicReview();journey.beginOnDevice()
  assert.throws(()=>journey.completeDeterministicFallback({observation:failedObservation(review,'NANO_UNAVAILABLE',overrides),reason:'NANO_UNAVAILABLE'}),{code:'LOCAL_REVIEW_HASH_MISMATCH'})
  assert.equal(journey.receipt,null);assert.equal(journey.state,'REVIEW');assert.equal(boundary.getAuditLog().length,0)
 }
})

test('simulated successful SDK observation records the requested engine; mock provenance cannot upgrade it',async()=>{
 for(const provenance of ['SDK_REPORTED','MOCK']){
  const {journey,review}=await deterministicReview();journey.beginOnDevice();const edge=review.safeGraph.edges[0]
  const receipt=journey.completeOnDevice({result:{response:{inferenceSource:'on_device',text:()=>JSON.stringify({source:edge.source,relationship:edge.type,target:edge.target,explanation:'Explicit synthetic relation.'})}},observation:{reviewedPayloadHash:review.payloadHash,initialized:true,initializationAttempts:1,generationAttempts:1,provenance}})
  assert.equal(receipt.analysisEngine,provenance==='SDK_REPORTED'?'GEMINI_NANO':null)
  assert.equal(receipt.egressAttempts,0);assert.equal(receipt.onDevice.modelVersion,'UNVERIFIED')
 }
})
