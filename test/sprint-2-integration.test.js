import assert from 'node:assert/strict'
import test from 'node:test'
import { G2Journey } from '../src/g2-journey.js'
import { createG2CloudSender } from '../src/g2-cloud.js'
import { extractDeterministicGraph } from '../src/deterministic-extractor.js'
import { SYNTHETIC_GRAPH_DOCUMENT } from '../src/graph-benchmark.js'
import { buildEvidenceReceipt, EvidenceProvenance, resolveLocalProvenance } from '../src/evidence.js'
import { classifyCloudFailure } from '../src/cloud-boundary.js'
import { journeySteps } from '../src/workspace-ui.js'

async function reviewJourney() {
  const journey = new G2Journey()
  await journey.runLocal(async () => extractDeterministicGraph())
  // Intentionally omit sensitiveItems: the journey must derive known labels.
  await journey.prepareReview({ sourceText: SYNTHETIC_GRAPH_DOCUMENT })
  return journey
}

test('full deterministic G2 pipeline validates a mock SDK response and rehydrates locally', async () => {
  const journey = await reviewJourney()
  const review = journey.review
  const edge = review.safeGraph.edges[0]
  let calls = 0
  const sender = createG2CloudSender({ reviewedPayload: review.outgoingPayload, model: {
    generateContent: async (bytes) => {
      calls += 1
      assert.equal(bytes, review.outgoingPayload)
      assert.doesNotMatch(bytes, /Alice Alder|Cedar Labs|localMapping/)
      return { response: { inferenceSource: 'in_cloud', text: () => JSON.stringify({ source: edge.source, target: edge.target, relationship: edge.type }) } }
    },
  } })
  await journey.approveAndSend({ approved: true, sender, provenance: EvidenceProvenance.MOCK, model: 'mock-sdk' })
  const receipt = journey.completeCloudResult()
  assert.equal(calls, 1)
  assert.equal(receipt.responseValidation, 'VALIDATED')
  assert.equal(receipt.localEdge.source, 'Alice Alder')
  assert.equal(receipt.localEdge.target, 'Cedar Labs')
  assert.equal(receipt.localProvenance, EvidenceProvenance.DETERMINISTIC_LOCAL)
  assert.equal(receipt.cloudProvenance, EvidenceProvenance.MOCK)
  const exported = buildEvidenceReceipt({ receipt, route: 'CLOUD' })
  assert.deepEqual(exported.graphSummary, { nodes: 7, edges: 8 })
  assert.equal(exported.payloadHashMatch, true)
  assert.equal(exported.fieldProvenance.payloadHashMatch, EvidenceProvenance.APP_AUDIT)
  assert.equal(exported.fieldProvenance.graphSummary, EvidenceProvenance.APP_AUDIT)
  assert.doesNotMatch(JSON.stringify(exported), /Alice Alder|Cedar Labs|localMapping|rehydrationMap/)
})

test('known originals in provider errors are sanitized even when caller supplies no sensitive list', async () => {
  const journey = await reviewJourney()
  await assert.rejects(journey.approveAndSend({ approved: true, sender: async () => { throw new Error('Alice Alder, Cedar Labs') } }),
    (error) => !error.message.includes('Alice Alder') && !error.message.includes('Cedar Labs'))
})

test('invalid responses never retain parser excerpts or mark response validated', async () => {
  for (const text of ['Alice Alder is not JSON', '{}', '{"source":"PERSON_999","target":"COMPANY_001","relationship":"FOUNDED"}']) {
    const journey = await reviewJourney()
    await journey.approveAndSend({ approved: true, provenance: EvidenceProvenance.MOCK, sender: async () => ({ response: { text: () => text } }) })
    assert.throws(() => journey.completeCloudResult(), (error) => error.code === 'CLOUD_RESPONSE_INVALID' && !error.message.includes('Alice Alder'))
    assert.equal(journey.state, 'CLOUD_RESPONSE_INVALID')
    assert.equal(journey.receipt.responseValidation, 'INVALID')
    assert.equal(journey.receipt.cloudPayloadSent, true)
  }
})

test('denying a renewed retry retains earlier unknown delivery and attempt count', async () => {
  const journey = await reviewJourney()
  let calls = 0
  await assert.rejects(journey.approveAndSend({ approved: true, sender: async () => { calls += 1; throw Object.assign(new Error('busy'), { status: 503 }) } }))
  await journey.prepareRetryReview()
  const receipt = journey.denyConsent()
  assert.equal(calls, 1)
  assert.equal(receipt.cloudPayloadSent, null)
  assert.equal(receipt.egressAttempts, 1)
  assert.equal(receipt.delivery, 'UNKNOWN_ON_FAILURE')
  assert.equal(buildEvidenceReceipt({ receipt, route: 'LOCAL_ONLY' }).audit.status, 'FAILED')
})

test('local extractor provenance cannot be inferred from an unattributed graph', async () => {
  const journey = new G2Journey()
  await journey.runLocal(async () => extractDeterministicGraph().extraction)
  await journey.prepareReview({ sourceText: SYNTHETIC_GRAPH_DOCUMENT })
  assert.equal(journey.denyConsent().localProvenance, EvidenceProvenance.UNVERIFIED)
  assert.equal(resolveLocalProvenance({ claimed: EvidenceProvenance.MOCK, result: extractDeterministicGraph() }), EvidenceProvenance.MOCK)
})

test('Firebase-style HTTP failures are eligible only by the allowed status matrix', () => {
  for (const status of [400, 401, 403, 429, 500, 503]) {
    const result = classifyCloudFailure({ code: 'AI/fetch-error', message: `AI: Error fetching: [${status} Provider Error]` })
    assert.equal(result.status, status)
    assert.equal(result.retryable, [429, 500, 503].includes(status))
  }
})

test('five-stage stepper shows validation and export gating without inventing cloud success', () => {
  assert.equal(journeySteps('IDLE')[0].status, 'current')
  assert.equal(journeySteps('LOCAL_RUNNING')[1].status, 'current')
  assert.equal(journeySteps('REVIEW')[2].status, 'current')
  assert.equal(journeySteps('CLOUD_DONE')[3].status, 'current')
  assert.equal(journeySteps('CLOUD_DONE', 'VALIDATED')[3].status, 'current')
  assert.equal(journeySteps('CLOUD_DONE', 'VALIDATED', 0, true)[4].status, 'current')
  assert.equal(journeySteps('CLOUD_RESPONSE_INVALID')[3].status, 'error')
  assert.equal(journeySteps('CONSENT_DENIED')[3].status, 'complete')
  assert.equal(journeySteps('CONSENT_DENIED')[3].detail, 'kept local')
  assert.equal(journeySteps('CONSENT_DENIED', 'NOT_CHECKED', 1)[3].detail, 'delivery unknown')
  assert.equal(journeySteps('CONSENT_DENIED', 'NOT_CHECKED', 0, true)[4].status, 'current')
  assert.equal(journeySteps('LOCAL_UNAVAILABLE')[0].status, 'complete')
  assert.equal(journeySteps('LOCAL_UNAVAILABLE')[1].status, 'unavailable')
  assert.equal(journeySteps('BLOCKED_BY_GUARD')[2].status, 'blocked')
  assert.equal(journeySteps('BLOCKED_BY_GUARD')[3].status, 'not-authorized')
  assert.equal(journeySteps('IDLE').length, 5)
})

test('every journey state maps to the approved five-stage presentation', () => {
  const cases = [
    ['IDLE', ['current', 'pending', 'pending', 'pending', 'pending']],
    ['LOCAL_RUNNING', ['complete', 'current', 'pending', 'pending', 'pending']],
    ['REVIEW', ['complete', 'complete', 'current', 'pending', 'pending']],
    ['CONSENT_DENIED', ['complete', 'complete', 'complete', 'complete', 'current'], 'NOT_CHECKED', 0, true],
    ['SENDING', ['complete', 'complete', 'complete', 'current', 'pending']],
    ['CLOUD_DONE', ['complete', 'complete', 'complete', 'current', 'current'], 'VALIDATED', 0, true],
    ['CLOUD_ERROR', ['complete', 'complete', 'complete', 'error', 'current'], 'NOT_CHECKED', 1, true],
    ['CLOUD_RESPONSE_INVALID', ['complete', 'complete', 'complete', 'error', 'current'], 'INVALID', 1, true],
    ['BLOCKED_BY_GUARD', ['complete', 'complete', 'blocked', 'not-authorized', 'pending']],
    ['LOCAL_UNAVAILABLE', ['complete', 'unavailable', 'pending', 'pending', 'pending']],
    ['LOCAL_AI_RUNNING', ['complete', 'current', 'complete', 'pending', 'pending']],
    ['LOCAL_AI_DONE', ['complete', 'complete', 'complete', 'complete', 'current'], 'NOT_CHECKED', 0, true],
  ]
  for (const [state, expected, validation, attempts, exportAvailable] of cases) {
    assert.deepEqual(
      journeySteps(state, validation, attempts, exportAvailable).map((step) => step.status),
      expected,
      state,
    )
  }
})
