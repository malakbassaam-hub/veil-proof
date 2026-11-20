import assert from 'node:assert/strict'
import test from 'node:test'
import {
  createPseudonymizedGraph,
  diagnoseGraphExtraction,
  GRAPH_GROUND_TRUTH,
  measureRunStability,
  rehydrateGraph,
  scoreGraphExtraction,
  SYNTHETIC_GRAPH_DOCUMENT,
  validateGraphExtraction,
} from '../src/graph-benchmark.js'

const groundTruthEvidence = {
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

const perfectExtraction = {
  entities: GRAPH_GROUND_TRUTH.entities.map((entity) => ({
    ...entity,
    evidence: groundTruthEvidence[entity.label],
  })),
  relationships: GRAPH_GROUND_TRUTH.relationships.map((relationship) => ({
    ...relationship,
    evidence: relationshipEvidence(relationship),
    confidence: 'explicit',
  })),
}

test('scores entity and relationship precision and recall against the synthetic ground truth', () => {
  const scores = scoreGraphExtraction(perfectExtraction)

  assert.equal(scores.entities.precision, 1)
  assert.equal(scores.entities.recall, 1)
  assert.equal(scores.relationships.precision, 1)
  assert.equal(scores.relationships.recall, 1)

  const withUnsupportedCoLocation = {
    ...perfectExtraction,
    relationships: [
      ...perfectExtraction.relationships,
      {
        source: 'Devin Frost',
        target: 'Evan Gray',
        type: 'INTRODUCED',
        evidence: 'Devin Frost and Evan Gray were seen in the same coffee shop on the same day.',
        confidence: 'ambiguous',
      },
    ],
  }
  assert.throws(
    () => scoreGraphExtraction(withUnsupportedCoLocation),
    /direction, type, endpoints, or evidence are not supported/,
  )
})

test('measures graph-structure agreement across repeated runs', () => {
  const alteredExtraction = {
    ...perfectExtraction,
    entities: perfectExtraction.entities.map((entity, index) =>
      index === perfectExtraction.entities.length - 1
        ? { ...entity, type: 'PERSON' }
        : entity,
    ),
  }

  assert.deepEqual(measureRunStability([
    perfectExtraction,
    structuredClone(perfectExtraction),
    alteredExtraction,
  ]), {
    identicalRuns: 2,
    totalRuns: 3,
    agreement: 2 / 3,
    diagnostics: {
      structure: { identicalRuns: 2, totalRuns: 3, agreement: 2 / 3 },
      evidence: { identicalRuns: 3, totalRuns: 3, agreement: 1 },
      confidence: { identicalRuns: 3, totalRuns: 3, agreement: 1 },
    },
  })

  const sameGraphDifferentEvidenceAndConfidence = structuredClone(perfectExtraction)
  sameGraphDifferentEvidenceAndConfidence.entities[3].evidence =
    'Devin Frost and Evan Gray were seen in the same coffee shop on the same day. No communication or prior association was recorded.'
  sameGraphDifferentEvidenceAndConfidence.relationships[0].confidence = 'ambiguous'
  assert.equal(measureRunStability([
    perfectExtraction,
    sameGraphDifferentEvidenceAndConfidence,
  ]).agreement, 1)
  const diagnostics = measureRunStability([
    perfectExtraction,
    sameGraphDifferentEvidenceAndConfidence,
  ]).diagnostics
  assert.equal(diagnostics.structure.agreement, 1)
  assert.equal(diagnostics.evidence.agreement, 0.5)
  assert.equal(diagnostics.confidence.agreement, 0.5)

  const confidenceOnlyChange = structuredClone(perfectExtraction)
  confidenceOnlyChange.relationships[0].confidence = 'ambiguous'
  const confidenceDiagnostics = measureRunStability([
    perfectExtraction,
    confidenceOnlyChange,
  ]).diagnostics
  assert.equal(confidenceDiagnostics.structure.agreement, 1)
  assert.equal(confidenceDiagnostics.evidence.agreement, 1)
  assert.equal(confidenceDiagnostics.confidence.agreement, 0.5)
})

test('relationship scoring preserves direction and counts duplicate predictions as false positives', () => {
  const reversedExtraction = {
    ...perfectExtraction,
    relationships: perfectExtraction.relationships.map((relationship, index) =>
      index === 0
        ? { ...relationship, source: relationship.target, target: relationship.source }
        : relationship,
    ),
  }
  assert.throws(
    () => scoreGraphExtraction(reversedExtraction),
    /direction, type, endpoints, or evidence are not supported/,
  )

  const duplicateExtraction = {
    entities: [...perfectExtraction.entities, perfectExtraction.entities[0]],
    relationships: [
      ...perfectExtraction.relationships,
      perfectExtraction.relationships[0],
    ],
  }
  const duplicateScores = scoreGraphExtraction(duplicateExtraction)
  assert.equal(duplicateScores.entities.truePositives, 7)
  assert.equal(duplicateScores.entities.falsePositives, 1)
  assert.equal(duplicateScores.relationships.truePositives, 8)
  assert.equal(duplicateScores.relationships.falsePositives, 1)
})

test('rejects entity evidence not mentioning its label and relationship evidence not supporting its claim', () => {
  const unrelatedEvidence = {
    ...perfectExtraction,
    entities: perfectExtraction.entities.map((entity) => ({
      ...entity,
      evidence: 'Fictional case note:',
    })),
  }

  assert.throws(
    () => scoreGraphExtraction(unrelatedEvidence),
    (error) => error.code === 'ENTITY_LABEL_NOT_IN_EVIDENCE',
  )

  const excerptVariation = structuredClone(perfectExtraction)
  excerptVariation.entities[0].evidence = '  ALICE ALDER, founded CEDAR LABS!  '
  excerptVariation.relationships[1].evidence = 'ALICE ALDER, FOUNDED CEDAR LABS!'
  assert.equal(scoreGraphExtraction(excerptVariation).entities.f1, 1)
  assert.equal(scoreGraphExtraction(excerptVariation).relationships.f1, 1)

  const unrelatedRelationshipEvidence = structuredClone(perfectExtraction)
  unrelatedRelationshipEvidence.relationships[0].evidence =
    'Evan Gray audited Cedar Labs for FY2025.'
  assert.throws(
    () => scoreGraphExtraction(unrelatedRelationshipEvidence),
    (error) => error.code === 'RELATIONSHIP_CLAIM_NOT_SUPPORTED',
  )

  const unsupportedButVerbatim = {
    ...perfectExtraction,
    relationships: [
      ...perfectExtraction.relationships,
      {
        source: 'Devin Frost',
        target: 'Evan Gray',
        type: 'INTRODUCED',
        evidence: 'Devin Frost and Evan Gray were seen in the same coffee shop on the same day. No communication or prior association was recorded.',
        confidence: 'ambiguous',
      },
    ],
  }
  assert.throws(
    () => scoreGraphExtraction(unsupportedButVerbatim),
    (error) => error.code === 'RELATIONSHIP_CLAIM_NOT_SUPPORTED',
  )
})

test('accepts fixture-specific supported relationship paraphrases without changing the graph', () => {
  const withParaphrases = structuredClone(perfectExtraction)
  withParaphrases.relationships[0].evidence = 'Alice Alder owns 60% of Cedar Labs.'
  withParaphrases.relationships[2].evidence = "Ben Brooks serves as Cedar Labs' CFO."

  const scores = scoreGraphExtraction(withParaphrases)
  assert.equal(scores.entities.f1, 1)
  assert.equal(scores.relationships.f1, 1)
})

test('rejects relationships whose endpoints are absent from extracted entities', () => {
  const missingEndpointExtraction = {
    entities: perfectExtraction.entities.filter((entity) => entity.label !== 'Cedar Labs'),
    relationships: perfectExtraction.relationships,
  }

  assert.throws(
    () => scoreGraphExtraction(missingEndpointExtraction),
    (error) => error.code === 'RELATIONSHIP_ENDPOINT_NOT_EXTRACTED',
  )
})

test('accepts only the ground-truth directed relationship with its mapped evidence and valid confidence', () => {
  const incorrectType = structuredClone(perfectExtraction)
  incorrectType.relationships[0].type = 'PAID'
  assert.throws(
    () => validateGraphExtraction(incorrectType),
    (error) => error.code === 'RELATIONSHIP_CLAIM_NOT_SUPPORTED',
  )

  const incorrectDirection = structuredClone(perfectExtraction)
  incorrectDirection.relationships[0].source = 'Cedar Labs'
  incorrectDirection.relationships[0].target = 'Alice Alder'
  assert.throws(
    () => validateGraphExtraction(incorrectDirection),
    (error) => error.code === 'RELATIONSHIP_CLAIM_NOT_SUPPORTED',
  )

  const ambiguousButMappedRelation = structuredClone(perfectExtraction)
  ambiguousButMappedRelation.relationships[0].confidence = 'ambiguous'
  assert.equal(validateGraphExtraction(ambiguousButMappedRelation), ambiguousButMappedRelation)
})

test('rejects malformed or unsupported extraction output', () => {
  assert.throws(
    () => validateGraphExtraction({ entities: [], relationships: null }),
    (error) => error.category === 'STRUCTURE' && error.code === 'ARRAYS_REQUIRED',
  )
  assert.throws(() => validateGraphExtraction({
    entities: [{ label: 'Alice Alder', type: 'PERSON', evidence: 'Alice Alder.' }],
    relationships: [{
      source: 'Alice Alder',
      target: 'Cedar Labs',
      type: 'UNSUPPORTED',
      evidence: 'Alice Alder founded Cedar Labs and owns 60% of its shares.',
      confidence: 'explicit',
    }],
  }), (error) => error.category === 'SCHEMA' && error.code === 'RELATIONSHIP_TYPE_UNSUPPORTED')
  assert.throws(() => validateGraphExtraction({
    entities: [{ label: 'Alice Alder', type: 'PERSON', evidence: 'Alice Alder.' }],
    relationships: [{
      source: 'Alice Alder',
      target: 'Cedar Labs',
      type: 'FOUNDED',
      evidence: '',
      confidence: 'explicit',
    }],
  }), (error) => error.category === 'SCHEMA' && error.code === 'RELATIONSHIP_EVIDENCE_REQUIRED')
  assert.throws(() => validateGraphExtraction({
    entities: [{ label: 'Alice Alder', type: 'PERSON', evidence: 'Alice Alder.' }],
    relationships: [{
      source: 'Alice Alder',
      target: 'Cedar Labs',
      type: 'FOUNDED',
      evidence: 'Alice Alder founded Cedar Labs.',
      confidence: 'unknown',
    }],
  }), (error) => error.category === 'SCHEMA' && error.code === 'RELATIONSHIP_CONFIDENCE_UNSUPPORTED')
  assert.equal(
    SYNTHETIC_GRAPH_DOCUMENT.includes(perfectExtraction.relationships[0].evidence),
    true,
  )
})

test('keeps entity names out of the abstract graph payload and rehydrates locally', () => {
  const { safeGraph, outgoingPayload, localMapping } =
    createPseudonymizedGraph(perfectExtraction)

  for (const entity of perfectExtraction.entities) {
    assert.equal(outgoingPayload.includes(entity.label), false)
  }
  assert.equal(outgoingPayload.includes('localMapping'), false)
  assert.equal(Object.keys(localMapping).length, GRAPH_GROUND_TRUTH.entities.length)

  const restored = rehydrateGraph(safeGraph, localMapping)
  assert.deepEqual(
    restored.nodes.map(({ label }) => label),
    perfectExtraction.entities.map(({ label }) => label),
  )
  assert.match(restored.edges[0].evidence, /Alice Alder/)
})

test('collects detailed per-item diagnostics without exposing sensitive source text', () => {
  const multiErrorExtraction = {
    entities: [
      { label: 'Alice Alder', type: 'PERSON', evidence: 'Alice Alder founded Cedar Labs.' },
      { label: 'Cedar Labs', type: 'COMPANY', evidence: 'Alice Alder founded Cedar Labs and owns 60% of its shares.' },
      { label: 'Ben Brooks', type: 'PERSON', evidence: 'Fictional case note:' }, // LABEL_NOT_IN_EVIDENCE
      { label: 'Cara Dune', type: 'UNKNOWN', evidence: 'Cara Dune is managing director of Delta Works.' }, // ENTITY_TYPE_UNSUPPORTED
      { label: 'Devin Frost', type: 'PERSON', evidence: 'Devin Frost introduced Alice Alder to Cara Dune at a conference.' },
      { label: 'Evan Gray', type: 'PERSON', evidence: 'Evan Gray audited Cedar Labs for FY2025.' },
    ],
    relationships: [
      {
        source: 'Cedar Labs',
        target: 'Alice Alder',
        type: 'FOUNDED',
        evidence: 'Alice Alder founded Cedar Labs and owns 60% of its shares.',
        confidence: 'explicit',
      }, // REVERSED_DIRECTION
      {
        source: 'Devin Frost',
        target: 'Evan Gray',
        type: 'INTRODUCED',
        evidence: 'Devin Frost and Evan Gray were seen in the same coffee shop on the same day. No communication or prior association was recorded.',
        confidence: 'ambiguous',
      }, // CO_OCCURRENCE_DECOY
    ],
  }

  const diagnosis = diagnoseGraphExtraction(multiErrorExtraction)
  assert.equal(diagnosis.valid, false)
  assert.equal(diagnosis.entityCount, 6)
  assert.equal(diagnosis.relationshipCount, 2)
  assert.ok(diagnosis.failures.length >= 4)

  // Verify entity diagnostics
  const entityFailures = diagnosis.failures.filter((f) => f.itemType === 'entity')
  assert.ok(entityFailures.some((f) => f.code === 'ENTITY_LABEL_NOT_IN_EVIDENCE' && f.index === 2))
  assert.ok(entityFailures.some((f) => f.code === 'ENTITY_TYPE_UNSUPPORTED' && f.index === 3))

  // Verify relationship diagnostics and specific detail codes
  const relFailures = diagnosis.failures.filter((f) => f.itemType === 'relationship')
  const reversed = relFailures.find((f) => f.index === 0)
  assert.ok(reversed)
  assert.equal(reversed.detailCode, 'REVERSED_DIRECTION')

  const decoy = relFailures.find((f) => f.index === 1)
  assert.ok(decoy)
  assert.equal(decoy.detailCode, 'CO_OCCURRENCE_DECOY')

  // validateGraphExtraction throws an error that retains all failures
  try {
    validateGraphExtraction(multiErrorExtraction)
    assert.fail('Should have thrown')
  } catch (err) {
    assert.equal(err.category, 'GROUNDING')
    assert.equal(err.code, 'ENTITY_LABEL_NOT_IN_EVIDENCE')
    assert.ok(Array.isArray(err.failures))
    assert.equal(err.failures.length, diagnosis.failures.length)
  }
})

test('accepts digit grouping comma normalization and shares paraphrase in OWNS relation', () => {
  const withNumberVariation = structuredClone(perfectExtraction)
  // $18000 instead of $18,000
  withNumberVariation.relationships[3].evidence =
    'Cedar Labs paid Delta Works $18000 for invoice 204 on 2026-03-10.'
  const scores1 = scoreGraphExtraction(withNumberVariation)
  assert.equal(scores1.relationships.f1, 1)

  const withSharesParaphrase = structuredClone(perfectExtraction)
  withSharesParaphrase.relationships[0].evidence =
    "Alice Alder owns 60% of Cedar Labs' shares."
  const scores2 = scoreGraphExtraction(withSharesParaphrase)
  assert.equal(scores2.relationships.f1, 1)
})
