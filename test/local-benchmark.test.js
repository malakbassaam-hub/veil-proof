import assert from 'node:assert/strict'
import test from 'node:test'
import { InferenceSource } from 'firebase/ai'
import {
  createSanitizedBenchmarkExport,
  getSingleRunSummary,
  isOnDeviceInferenceSource,
} from '../scripts/local-benchmark.js'
import { GRAPH_GROUND_TRUTH } from '../src/graph-benchmark.js'

const entityEvidence = {
  'Alice Alder': 'Alice Alder founded Cedar Labs and owns 60% of its shares.',
  'Ben Brooks': "Ben Brooks serves as Cedar Labs' chief financial officer.",
  'Cara Dune': 'Cara Dune is managing director of Delta Works.',
  'Devin Frost': 'Devin Frost introduced Alice Alder to Cara Dune at a conference.',
  'Evan Gray': 'Evan Gray audited Cedar Labs for FY2025.',
  'Cedar Labs': 'Alice Alder founded Cedar Labs and owns 60% of its shares.',
  'Delta Works': 'Cedar Labs paid Delta Works $18,000 for invoice 204 on 2026-03-10.',
}

function relationshipEvidence(relationship) {
  if (relationship.source === 'Alice Alder') {
    return 'Alice Alder founded Cedar Labs and owns 60% of its shares.'
  }
  if (relationship.source === 'Ben Brooks') {
    return "Ben Brooks serves as Cedar Labs' chief financial officer."
  }
  if (relationship.source === 'Cedar Labs') {
    return 'Cedar Labs paid Delta Works $18,000 for invoice 204 on 2026-03-10.'
  }
  if (relationship.source === 'Cara Dune') {
    return 'Cara Dune is managing director of Delta Works.'
  }
  if (relationship.source === 'Devin Frost') {
    return 'Devin Frost introduced Alice Alder to Cara Dune at a conference.'
  }
  return 'Evan Gray audited Cedar Labs for FY2025.'
}

test('reports ON_DEVICE only for Firebase AI Logic ON_DEVICE source value', () => {
  assert.equal(InferenceSource.ON_DEVICE, 'on_device')
  assert.equal(isOnDeviceInferenceSource(InferenceSource.ON_DEVICE), true)
  assert.equal(isOnDeviceInferenceSource('ON_DEVICE'), false)
  assert.equal(isOnDeviceInferenceSource(InferenceSource.IN_CLOUD), false)
  assert.equal(isOnDeviceInferenceSource(null), false)
  assert.equal(isOnDeviceInferenceSource(undefined), false)
})

test('exports validated synthetic results without raw responses, unknown fields, or secrets', () => {
  const extraction = {
    entities: GRAPH_GROUND_TRUTH.entities.map((entity) => ({
      ...entity,
      evidence: entityEvidence[entity.label],
    })),
    relationships: GRAPH_GROUND_TRUTH.relationships.map((relationship) => ({
      ...relationship,
      evidence: relationshipEvidence(relationship),
      confidence: 'explicit',
    })),
    unexpectedSecret: 'should not be exported',
  }
  const report = createSanitizedBenchmarkExport({
    requestedRuns: 1,
    runs: [{
      run: 1,
      inferenceSource: InferenceSource.ON_DEVICE,
      latencyMs: 42,
      entityMetrics: { precision: 1, recall: 1, f1: 1, unexpected: 'omit' },
      relationshipMetrics: { precision: 1, recall: 1, f1: 1 },
      validatedExtraction: extraction,
      response: JSON.stringify(extraction),
      error: null,
    }],
    overallStability: {
      identicalRuns: 1,
      totalRuns: 1,
      scoredRuns: 1,
      agreement: 1,
      diagnostics: {
        structure: { identicalRuns: 1, totalRuns: 1, agreement: 1 },
        evidence: { identicalRuns: 1, totalRuns: 1, agreement: 1 },
        confidence: { identicalRuns: 1, totalRuns: 1, agreement: 1 },
        secret: 'exclude me',
      },
    },
    firebaseConfig: { apiKey: 'must not be exported' },
  })

  const serialized = JSON.stringify(report)
  assert.equal(serialized.includes('unexpectedSecret'), false)
  assert.equal(serialized.includes('should not be exported'), false)
  assert.equal(serialized.includes('firebaseConfig'), false)
  assert.equal(serialized.includes('"response"'), false)
  assert.equal(serialized.includes('"secret"'), false)
  assert.equal(report.overallStability.diagnostics.evidence.agreement, 1)
  assert.equal(report.runs[0].validatedExtraction.entities.length, 7)
  assert.deepEqual(Object.keys(report.runs[0].entityMetrics).sort(), [
    'f1',
    'precision',
    'recall',
  ])
})

test('sanitizes failure diagnostics and keeps failed raw responses out of exports', () => {
  const report = createSanitizedBenchmarkExport({
    requestedRuns: 1,
    runs: [{
      run: 1,
      inferenceSource: null,
      latencyMs: 115069,
      entityMetrics: null,
      relationshipMetrics: null,
      validatedExtraction: null,
      response: 'untrusted raw response',
      error: 'API key=AIzaSy123456789012345678901234567890123 Bearer private-token',
      diagnostic: {
        name: 'FirebaseError',
        code: 'AIzaSy123456789012345678901234567890123',
        category: 'GROUNDING',
        reasonCode: 'RELATIONSHIP_CLAIM_NOT_SUPPORTED',
        message: 'Relationship claim rejected. API key=AIzaSy123456789012345678901234567890123 Bearer private-token',
      },
    }],
    overallStability: {
      identicalRuns: null,
      totalRuns: 0,
      scoredRuns: 0,
      agreement: null,
      error: 'No eligible successful extractions.',
    },
  })

  const serialized = JSON.stringify(report)
  assert.equal(serialized.includes('AIzaSy123456789012345678901234567890123'), false)
  assert.equal(serialized.includes('private-token'), false)
  assert.equal(serialized.includes('untrusted raw response'), false)
  assert.equal(report.runs[0].inferenceSource, null)
  assert.equal(report.runs[0].error.code, null)
  assert.equal(report.runs[0].error.category, 'GROUNDING')
  assert.equal(report.runs[0].error.reasonCode, 'RELATIONSHIP_CLAIM_NOT_SUPPORTED')
  assert.match(report.runs[0].error.message, /\[REDACTED_SECRET\]/)
})

test('refuses to export unvalidated model extraction data', () => {
  assert.throws(() => createSanitizedBenchmarkExport({
    requestedRuns: 1,
    runs: [{
      run: 1,
      inferenceSource: InferenceSource.ON_DEVICE,
      latencyMs: 42,
      entityMetrics: { f1: 1 },
      relationshipMetrics: { f1: 1 },
      validatedExtraction: {
        entities: [{ label: 'Alice Alder', type: 'PERSON', evidence: 'Invented evidence.' }],
        relationships: [],
      },
      response: 'untrusted model response',
      error: null,
    }],
  }), (error) => error.code === 'ENTITY_EVIDENCE_NOT_IN_SOURCE')
})

test('exports sanitized per-item failure diagnostics and notes diagnostic limitations', () => {
  const report = createSanitizedBenchmarkExport({
    requestedRuns: 1,
    runs: [{
      run: 1,
      inferenceSource: InferenceSource.ON_DEVICE,
      latencyMs: 50,
      entityMetrics: null,
      relationshipMetrics: null,
      validatedExtraction: null,
      error: 'Validation failed with multiple errors',
      diagnostic: {
        name: 'Error',
        code: null,
        category: 'GROUNDING',
        reasonCode: 'RELATIONSHIP_CLAIM_NOT_SUPPORTED',
        message: 'Validation failed with multiple errors',
        failures: [
          {
            itemType: 'entity',
            index: 1,
            category: 'SCHEMA',
            reasonCode: 'ENTITY_LABEL_REQUIRED',
            detailCode: null,
            message: 'Each entity requires a non-empty label. Secret: AIzaSy123456789012345678901234567890123',
          },
          {
            itemType: 'relationship',
            index: 0,
            category: 'GROUNDING',
            reasonCode: 'RELATIONSHIP_CLAIM_NOT_SUPPORTED',
            detailCode: 'REVERSED_DIRECTION',
            message: 'Relationship direction reversed.',
          },
        ],
      },
    }],
  })

  assert.ok(report.diagnosticLimitations)
  assert.match(report.diagnosticLimitations, /historical runs were not retained/i)
  assert.ok(Array.isArray(report.runs[0].error.failures))
  assert.equal(report.runs[0].error.failures.length, 2)
  assert.equal(report.runs[0].error.failures[0].itemType, 'entity')
  assert.equal(report.runs[0].error.failures[0].reasonCode, 'ENTITY_LABEL_REQUIRED')
  assert.match(report.runs[0].error.failures[0].message, /\[REDACTED_SECRET\]/)
  assert.equal(report.runs[0].error.failures[1].itemType, 'relationship')
  assert.equal(report.runs[0].error.failures[1].detailCode, 'REVERSED_DIRECTION')
})

test('summarizes one confirmed on-device benchmark result with accuracy metrics', () => {
  const summary = getSingleRunSummary({
    runs: [{
      inferenceSource: InferenceSource.ON_DEVICE,
      entityMetrics: { precision: 0.9, recall: 0.8, f1: 0.847 },
      relationshipMetrics: { precision: 0.75, recall: 0.5, f1: 0.6 },
      diagnostic: null,
    }],
  })

  assert.equal(summary.source, 'on_device (confirmed)')
  assert.equal(summary.entityAccuracy, 'Precision 90.0%; recall 80.0%; F1 84.7%')
  assert.equal(summary.relationshipAccuracy, 'Precision 75.0%; recall 50.0%; F1 60.0%')
  assert.equal(summary.validationFailures, '0')
  assert.deepEqual(summary.diagnosticCodes, [])
})

test('never reports cloud or missing inference source as confirmed on-device', () => {
  const cloudSummary = getSingleRunSummary({
    runs: [{
      inferenceSource: InferenceSource.IN_CLOUD,
      entityMetrics: { precision: 1, recall: 1, f1: 1 },
      relationshipMetrics: { precision: 1, recall: 1, f1: 1 },
      diagnostic: null,
    }],
  })
  const missingSourceSummary = getSingleRunSummary({
    runs: [{
      inferenceSource: null,
      entityMetrics: { precision: 1, recall: 1, f1: 1 },
      relationshipMetrics: { precision: 1, recall: 1, f1: 1 },
      diagnostic: null,
    }],
  })

  assert.equal(cloudSummary.source, 'in_cloud (not confirmed on-device)')
  assert.equal(cloudSummary.entityAccuracy, 'Not scored')
  assert.equal(missingSourceSummary.source, 'Not confirmed')
  assert.equal(missingSourceSummary.relationshipAccuracy, 'Not scored')
})

test('single-run summary presents only allowlisted validation diagnostic codes', () => {
  const summary = getSingleRunSummary({
    runs: [{
      inferenceSource: InferenceSource.ON_DEVICE,
      entityMetrics: null,
      relationshipMetrics: null,
      diagnostic: {
        category: 'GROUNDING',
        reasonCode: 'RELATIONSHIP_CLAIM_NOT_SUPPORTED',
        failures: [
          {
            reasonCode: 'RELATIONSHIP_CLAIM_NOT_SUPPORTED',
            detailCode: 'REVERSED_DIRECTION',
          },
          {
            reasonCode: 'SECRET_VALUE',
            detailCode: 'UNRECOGNIZED_DETAIL',
          },
        ],
      },
    }],
  })

  assert.equal(summary.validationFailures, '2 (GROUNDING)')
  assert.deepEqual(summary.diagnosticCodes, [
    'RELATIONSHIP_CLAIM_NOT_SUPPORTED',
    'REVERSED_DIRECTION',
  ])
})

test('single-run summary distinguishes inference errors from validation failures', () => {
  const summary = getSingleRunSummary({
    runs: [{
      inferenceSource: null,
      entityMetrics: null,
      relationshipMetrics: null,
      diagnostic: {
        name: 'UnknownError',
        code: 'kErrorUnknown',
        category: null,
        reasonCode: null,
        failures: null,
      },
    }],
  })

  assert.equal(summary.source, 'Not confirmed')
  assert.equal(summary.validationFailures, 'Not reached')
  assert.deepEqual(summary.diagnosticCodes, ['kErrorUnknown'])
})
