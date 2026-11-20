import assert from 'node:assert/strict'
import test from 'node:test'
import { CloudEgressBoundary } from '../src/cloud-boundary.js'
import { ConsentRouter } from '../src/consent-router.js'
import { extractDeterministicGraph } from '../src/deterministic-extractor.js'
import { localizeG2CloudAnswer, validateG2CloudAnswer } from '../src/g2-cloud.js'
import { G2Journey } from '../src/g2-journey.js'
import { G2JourneyState } from '../src/g2-state-machine.js'
import { SYNTHETIC_GRAPH_DOCUMENT } from '../src/graph-benchmark.js'

function createJourney() {
  const router = new ConsentRouter()
  const boundary = new CloudEgressBoundary({ router })
  return {
    router,
    boundary,
    journey: new G2Journey({ router, boundary }),
  }
}

async function reachProductionReview() {
  const context = createJourney()
  const deterministic = extractDeterministicGraph()
  const labels = deterministic.extraction.entities.map((entity) => entity.label)
  await context.journey.runLocal(async () => deterministic.extraction)
  const review = await context.journey.prepareReview({
    sourceText: SYNTHETIC_GRAPH_DOCUMENT,
    sensitiveItems: labels,
  })
  return { ...context, deterministic, labels, review }
}

test('mocked-sender cloud path sends the exact payload once and keeps the audit sanitized', async () => {
  const { boundary, journey, deterministic, labels, review } = await reachProductionReview()
  const reviewedEdge = review.safeGraph.edges.find((edge) => edge.type === 'FOUNDED')
  const mockedAnswer = {
    source: reviewedEdge.source,
    relationship: reviewedEdge.type,
    target: reviewedEdge.target,
    explanation: 'Mocked sender returned an edge present in the reviewed graph.',
  }

  let senderCalls = 0
  let sentPayload = null
  const receipt = await journey.approveAndSend({
    approved: true,
    model: 'mock-gemini-3.5-flash-lite',
    sender: async (payload) => {
      senderCalls += 1
      sentPayload = payload
      return {
        response: {
          text: () => JSON.stringify(mockedAnswer),
        },
      }
    },
  })

  assert.equal(senderCalls, 1)
  assert.equal(sentPayload, review.outgoingPayload)
  assert.equal(journey.state, G2JourneyState.CLOUD_DONE)
  assert.equal(receipt.route, 'CLOUD')
  assert.equal(receipt.cloudPayloadSent, true)
  assert.equal(receipt.payloadHash, review.payloadHash)
  assert.equal(receipt.auditEntry.status, 'SENT')
  assert.equal(receipt.auditEntry.metadata.model, 'mock-gemini-3.5-flash-lite')
  assert.equal(boundary.getAuditLog().length, 1)

  const auditText = JSON.stringify(receipt.auditEntry)
  assert.equal(auditText.includes(review.outgoingPayload), false)
  assert.equal(auditText.includes('localMapping'), false)
  for (const label of labels) {
    assert.equal(auditText.toLowerCase().includes(label.toLowerCase()), false)
  }

  const validated = validateG2CloudAnswer(
    JSON.parse(receipt.result.response.text()),
    review.safeGraph,
  )
  assert.equal(validated.source, reviewedEdge.source)
  assert.equal(validated.target, reviewedEdge.target)

  const localEdge = localizeG2CloudAnswer(validated, review.safeGraph, journey.rehydrate())
  const expected = deterministic.extraction.relationships.find(
    (relationship) => relationship.type === 'FOUNDED',
  )
  assert.equal(localEdge.source, expected.source)
  assert.equal(localEdge.relationship, expected.type)
  assert.equal(localEdge.target, expected.target)
})

test('mutating the payload after consent blocks transmission and never calls the mocked sender', async () => {
  const router = new ConsentRouter()
  const boundary = new CloudEgressBoundary({ router })
  const payload = JSON.stringify({
    nodes: [{ id: 'PERSON_001', type: 'PERSON' }],
    edges: [],
  })

  await router.requestConsent(payload, 'Consent invalidation test')
  const consentToken = await router.grantConsent({ approved: true, payload })
  let senderCalls = 0

  await assert.rejects(
    boundary.executeCloudEgress({
      payload: `${payload} `,
      consentToken,
      sender: async () => {
        senderCalls += 1
      },
    }),
    (error) => error.code === 'PAYLOAD_HASH_MISMATCH',
  )

  assert.equal(senderCalls, 0)
  const [auditEntry] = boundary.getAuditLog()
  assert.equal(auditEntry.status, 'BLOCKED')
  assert.match(auditEntry.error, /payload|consent|mismatch/i)
})

test('mocked sender failures move to CLOUD_ERROR and sanitize every original label', async () => {
  const { boundary, journey, labels, review } = await reachProductionReview()
  const phone = '+1-202-555-0147'

  await assert.rejects(
    journey.approveAndSend({
      approved: true,
      model: 'mock-gemini-3.5-flash-lite',
      sender: async () => {
        throw new Error(`Mock provider failure for ${labels[0]} at ${phone}`)
      },
    }),
    (error) => error.code === 'EGRESS_FAILED',
  )

  assert.equal(journey.state, G2JourneyState.CLOUD_ERROR)
  const [auditEntry] = boundary.getAuditLog()
  assert.equal(auditEntry.status, 'FAILED')
  assert.equal(auditEntry.metadata.delivery, 'UNKNOWN_ON_FAILURE')
  assert.equal(auditEntry.payloadHash, review.payloadHash)
  const auditText = JSON.stringify(auditEntry)
  assert.equal(auditText.includes(labels[0]), false)
  assert.equal(auditText.includes(phone), false)
  assert.match(auditText, /\[REDACTED/i)
})
