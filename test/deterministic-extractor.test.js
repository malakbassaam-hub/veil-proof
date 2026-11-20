import assert from 'node:assert/strict'
import test from 'node:test'
import {
  assertDeterministicResult,
  DeterministicExtractionError,
  DETERMINISTIC_ENTITY_RULES,
  extractDeterministicGraph,
  ResultClassification,
} from '../src/deterministic-extractor.js'
import {
  GRAPH_GROUND_TRUTH,
  SYNTHETIC_GRAPH_DOCUMENT,
} from '../src/graph-benchmark.js'
import { CloudEgressBoundary } from '../src/cloud-boundary.js'
import {
  assertInferenceClassification,
  ConsentRouter,
  InferenceClassification,
} from '../src/consent-router.js'

test('deterministically extracts the approved synthetic graph with perfect fixture scores', () => {
  const result = extractDeterministicGraph()

  assert.deepEqual(
    result.extraction.entities.map(({ label, type }) => ({ label, type })),
    GRAPH_GROUND_TRUTH.entities,
  )
  assert.deepEqual(
    result.extraction.relationships.map(({ source, target, type }) => ({
      source,
      target,
      type,
    })),
    GRAPH_GROUND_TRUTH.relationships,
  )
  assert.equal(result.metrics.entities.f1, 1)
  assert.equal(result.metrics.relationships.f1, 1)
  assert.equal(result.extraction.entities.length, DETERMINISTIC_ENTITY_RULES.length)
  assert.equal(result.extraction.relationships.length, GRAPH_GROUND_TRUTH.relationships.length)
})

test('deterministic extraction is repeatable and excludes the co-occurrence decoy', () => {
  const first = extractDeterministicGraph()
  const second = extractDeterministicGraph()

  assert.deepEqual(first, second)
  assert.equal(
    first.extraction.relationships.some(
      (relationship) =>
        relationship.source === 'Devin Frost' && relationship.target === 'Evan Gray',
    ),
    false,
  )
})

test('attributes results to the deterministic demo engine, never to Gemini Nano', () => {
  const result = extractDeterministicGraph()

  assert.equal(result.classification, ResultClassification.DETERMINISTIC)
  assert.equal(result.source, ResultClassification.DEMO_SYNTHETIC)
  assert.equal(result.isGenerativeModel, false)
  assert.equal(result.model, null)
  assert.equal(assertDeterministicResult(result), true)
  assert.notEqual(result.classification, ResultClassification.REAL_ON_DEVICE)
  assert.throws(
    () => assertInferenceClassification({
      classification: InferenceClassification.REAL_ON_DEVICE,
      isNativePromptApi: false,
      sdkSource: 'on_device',
    }),
    /Cannot label execution as REAL_ON_DEVICE/,
  )
})

test('rejects documents outside the approved synthetic demonstration dataset', () => {
  assert.throws(
    () => extractDeterministicGraph(`${SYNTHETIC_GRAPH_DOCUMENT}\nMallory Example founded Outside Corp.`),
    (error) =>
      error instanceof DeterministicExtractionError &&
      error.code === 'UNSUPPORTED_DOCUMENT',
  )
})

test('deterministic output cannot reach the cloud without explicit consent', async () => {
  const result = extractDeterministicGraph()
  const router = new ConsentRouter()
  const boundary = new CloudEgressBoundary({ router })
  let sent = false

  await assert.rejects(
    boundary.executeCloudEgress({
      payload: JSON.stringify(result.extraction),
      consentToken: { tokenId: 'unapproved', payloadHash: 'unapproved' },
      sender: async () => {
        sent = true
        return 'unexpected cloud response'
      },
    }),
    /active|consent|token/i,
  )

  assert.equal(sent, false)
  assert.equal(router.state, 'IDLE')
  assert.equal(boundary.getAuditLog().at(-1).status, 'BLOCKED')
})
