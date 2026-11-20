import assert from 'node:assert/strict'
import test from 'node:test'
import { CloudEgressBoundary } from '../src/cloud-boundary.js'
import { ConsentRouter, RoutingState } from '../src/consent-router.js'
import { extractDeterministicGraph } from '../src/deterministic-extractor.js'
import { localizeG2CloudAnswer, validateG2CloudAnswer } from '../src/g2-cloud.js'
import { G2Journey } from '../src/g2-journey.js'
import { G2JourneyState } from '../src/g2-state-machine.js'
import { SYNTHETIC_GRAPH_DOCUMENT } from '../src/graph-benchmark.js'

const sourceText = 'Alice Alder founded Cedar Labs.'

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

function createJourney() {
  const router = new ConsentRouter()
  const boundary = new CloudEgressBoundary({ router })
  return {
    router,
    boundary,
    journey: new G2Journey({ router, boundary }),
  }
}

async function reachReview(journey) {
  await journey.runLocal(async () => extraction)
  return journey.prepareReview({ sourceText })
}

test('runs the full synthetic journey with explicit consent and one cloud call', async () => {
  const { router, boundary, journey } = createJourney()
  const review = await reachReview(journey)

  assert.equal(journey.state, G2JourneyState.REVIEW)
  assert.equal(review.outgoingPayload.includes('Alice Alder'), false)
  assert.equal(review.outgoingPayload.includes('Cedar Labs'), false)
  assert.match(review.payloadHash, /^[0-9a-f]{64}$/)
  assert.equal(journey.receipt, null)

  let calls = 0
  let sentPayload = null
  const receipt = await journey.approveAndSend({
    approved: true,
    sender: async (payload) => {
      calls += 1
      sentPayload = payload
      return { ok: true, nodes: 2 }
    },
  })

  assert.equal(calls, 1)
  assert.equal(sentPayload, review.outgoingPayload)
  assert.equal(journey.state, G2JourneyState.CLOUD_DONE)
  assert.equal(receipt.route, 'CLOUD')
  assert.equal(receipt.cloudPayloadSent, true)
  assert.equal(receipt.payloadHash, review.payloadHash)
  assert.equal(receipt.auditEntry.status, 'SENT')
  assert.equal(router.state, RoutingState.CLOUD_COMPLETED)
  assert.equal(boundary.getAuditLog().length, 1)
  assert.equal(JSON.stringify(receipt.auditEntry).includes('Alice Alder'), false)
})

test('keeps data local when consent is denied', async () => {
  const { router, boundary, journey } = createJourney()
  await reachReview(journey)

  const receipt = journey.denyConsent()
  assert.equal(journey.state, G2JourneyState.CONSENT_DENIED)
  assert.equal(receipt.route, 'LOCAL_ONLY')
  assert.equal(receipt.cloudPayloadSent, false)
  assert.equal(receipt.graph.nodes[0].label, 'Alice Alder')
  assert.equal(router.state, RoutingState.CONSENT_DENIED)
  assert.equal(boundary.getAuditLog().length, 0)
})

test('requires strict boolean true approval before cloud transmission', async () => {
  const { journey } = createJourney()
  await reachReview(journey)

  let calls = 0
  await assert.rejects(
    journey.approveAndSend({
      approved: false,
      sender: async () => {
        calls += 1
      },
    }),
    (error) => error.code === 'EXPLICIT_APPROVAL_REQUIRED',
  )
  assert.equal(calls, 0)
  assert.equal(journey.state, G2JourneyState.CONSENT_DENIED)
  assert.equal(journey.receipt.route, 'LOCAL_ONLY')
})

test('supports local-unavailable fallback to synthetic review without claiming Nano', async () => {
  const { journey } = createJourney()

  await assert.rejects(
    journey.runLocal(async () => {
      throw new Error('Nano unavailable')
    }),
    /Nano unavailable/,
  )
  assert.equal(journey.state, G2JourneyState.LOCAL_UNAVAILABLE)

  await journey.prepareReview({ sourceText, extraction })
  assert.equal(journey.state, G2JourneyState.REVIEW)
})

test('fails closed before consent when local preparation exposes sensitive content', async () => {
  const { boundary, journey } = createJourney()
  const sensitiveSource = 'Alice Alder emailed alice@example.com about Cedar Labs.'
  const sensitiveExtraction = {
    entities: [
      { label: 'Alice Alder', type: 'PERSON', evidence: sensitiveSource },
      { label: 'Cedar Labs', type: 'COMPANY', evidence: sensitiveSource },
    ],
    relationships: [{
      source: 'Alice Alder',
      target: 'Cedar Labs',
      type: 'FOUNDED',
      evidence: sensitiveSource,
      confidence: 'explicit',
    }],
  }

  await journey.runLocal(async () => sensitiveExtraction)
  await assert.rejects(
    journey.prepareReview({ sourceText: sensitiveSource }),
    (error) => error.code === 'SENSITIVE_GRAPH_PAYLOAD',
  )
  assert.equal(journey.state, G2JourneyState.BLOCKED_BY_GUARD)
  assert.equal(journey.receipt, null)
  assert.equal(boundary.getAuditLog().length, 0)
})

test('sanitizes cloud sender failures in the audit log and journey state', async () => {
  const { boundary, journey } = createJourney()
  const phone = '+1-202-555-0147'
  await journey.runLocal(async () => extraction)
  await journey.prepareReview({
    sourceText,
    sensitiveItems: ['Alice Alder', phone],
  })

  await assert.rejects(
    journey.approveAndSend({
      approved: true,
      sender: async () => {
        throw new Error(`Provider failure for Alice Alder at ${phone}`)
      },
    }),
    (error) => error.code === 'EGRESS_FAILED',
  )

  assert.equal(journey.state, G2JourneyState.CLOUD_ERROR)
  const [auditEntry] = boundary.getAuditLog()
  assert.equal(auditEntry.status, 'FAILED')
  assert.equal(auditEntry.metadata.delivery, 'UNKNOWN_ON_FAILURE')
  assert.equal(auditEntry.error.includes('Alice Alder'), false)
  assert.equal(auditEntry.error.includes(phone), false)
  assert.match(auditEntry.error, /\[REDACTED_SENSITIVE\]/)
})

test('production deterministic path keeps every original label out of the cloud payload', async () => {
  const { journey } = createJourney()
  const deterministic = extractDeterministicGraph()
  const labels = deterministic.extraction.entities.map((entity) => entity.label)

  await journey.runLocal(async () => deterministic.extraction)
  const review = await journey.prepareReview({
    sourceText: SYNTHETIC_GRAPH_DOCUMENT,
    sensitiveItems: labels,
  })

  assert.equal(journey.state, G2JourneyState.REVIEW)
  for (const label of labels) {
    assert.equal(review.outgoingPayload.toLowerCase().includes(label.toLowerCase()), false)
  }
  assert.equal(review.outgoingPayload.includes('localMapping'), false)
  assert.equal(review.outgoingPayload.includes('rehydrationMap'), false)

  const reviewedEdge = review.safeGraph.edges[0]
  const answer = validateG2CloudAnswer({
    source: reviewedEdge.source,
    relationship: reviewedEdge.type,
    target: reviewedEdge.target,
    explanation: 'The answer is grounded in the supplied edge.',
  }, review.safeGraph)
  const localized = localizeG2CloudAnswer(answer, review.safeGraph, journey.rehydrate())

  assert.equal(localized.source, deterministic.extraction.relationships[0].source)
  assert.equal(localized.relationship, deterministic.extraction.relationships[0].type)
  assert.equal(localized.target, deterministic.extraction.relationships[0].target)
})
