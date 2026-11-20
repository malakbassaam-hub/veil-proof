import assert from 'node:assert/strict'
import test from 'node:test'
import {
  assertEvidenceBackedGraph,
  DEFAULT_GRAPH_ENTITY_TYPES,
  GraphSchemaError,
  normalizeGraphText,
  validateEvidenceBackedGraph,
} from '../src/graph-schema.js'

const sourceText = 'Alice Alder founded Cedar Labs. Ben Brooks serves as Cedar Labs chief financial officer.'

const extraction = {
  entities: [
    { label: 'Alice Alder', type: 'PERSON', evidence: 'Alice Alder founded Cedar Labs.' },
    { label: 'Cedar Labs', type: 'COMPANY', evidence: 'Alice Alder founded Cedar Labs.' },
    {
      label: 'Ben Brooks',
      type: 'PERSON',
      evidence: 'Ben Brooks serves as Cedar Labs chief financial officer.',
    },
  ],
  relationships: [
    {
      source: 'Alice Alder',
      target: 'Cedar Labs',
      type: 'FOUNDED',
      evidence: 'Alice Alder founded Cedar Labs.',
      confidence: 'explicit',
    },
    {
      source: 'Ben Brooks',
      target: 'Cedar Labs',
      type: 'CFO_OF',
      evidence: 'Ben Brooks serves as Cedar Labs chief financial officer.',
      confidence: 'explicit',
    },
  ],
}

test('normalizes punctuation, case, and digit grouping for deterministic matching', () => {
  assert.equal(normalizeGraphText('  ALICE, Alder!  '), 'alice alder')
  assert.equal(normalizeGraphText('Paid $18,000.00'), 'paid 18000 00')
  assert.equal(normalizeGraphText('Cedar—Labs'), 'cedar labs')
})

test('accepts a grounded evidence-backed graph', () => {
  const diagnosis = validateEvidenceBackedGraph(extraction, { sourceText })
  assert.equal(diagnosis.valid, true)
  assert.equal(diagnosis.entityCount, 3)
  assert.equal(diagnosis.relationshipCount, 2)
  assert.equal(assertEvidenceBackedGraph(extraction, { sourceText }), extraction)
})

test('rejects unsupported entity and relationship fields', () => {
  const withEntityField = structuredClone(extraction)
  withEntityField.entities[0].rawText = 'Alice Alder'
  const entityDiagnosis = validateEvidenceBackedGraph(withEntityField, { sourceText })
  assert.equal(entityDiagnosis.valid, false)
  assert.equal(entityDiagnosis.failures[0].code, 'ENTITY_UNKNOWN_FIELD')

  const withRelationshipField = structuredClone(extraction)
  withRelationshipField.relationships[0].score = 0.99
  const relationshipDiagnosis = validateEvidenceBackedGraph(withRelationshipField, { sourceText })
  assert.equal(relationshipDiagnosis.valid, false)
  assert.equal(relationshipDiagnosis.failures[0].code, 'RELATIONSHIP_UNKNOWN_FIELD')
})

test('rejects unsupported types, duplicate entities, and duplicate relationships', () => {
  const unsupported = structuredClone(extraction)
  unsupported.entities[0].type = 'UNKNOWN'
  assert.equal(
    validateEvidenceBackedGraph(unsupported, { sourceText }).failures[0].code,
    'ENTITY_TYPE_UNSUPPORTED',
  )
  assert.deepEqual(DEFAULT_GRAPH_ENTITY_TYPES, ['PERSON', 'COMPANY'])

  const duplicateEntity = structuredClone(extraction)
  duplicateEntity.entities.push({ ...duplicateEntity.entities[0] })
  assert.equal(
    validateEvidenceBackedGraph(duplicateEntity, { sourceText }).failures[0].code,
    'DUPLICATE_ENTITY',
  )

  const duplicateRelationship = structuredClone(extraction)
  duplicateRelationship.relationships.push({ ...duplicateRelationship.relationships[0] })
  assert.equal(
    validateEvidenceBackedGraph(duplicateRelationship, { sourceText }).failures[0].code,
    'DUPLICATE_RELATIONSHIP',
  )
})

test('rejects evidence not present in the source and labels absent from evidence', () => {
  const ungrounded = structuredClone(extraction)
  ungrounded.entities[0].evidence = 'Alice Alder founded Moon Labs.'
  assert.equal(
    validateEvidenceBackedGraph(ungrounded, { sourceText }).failures[0].code,
    'ENTITY_EVIDENCE_NOT_IN_SOURCE',
  )

  const labelMissing = structuredClone(extraction)
  labelMissing.entities[0].evidence = 'founded Cedar Labs.'
  assert.equal(
    validateEvidenceBackedGraph(labelMissing, { sourceText }).failures[0].code,
    'ENTITY_LABEL_NOT_IN_EVIDENCE',
  )
})

test('rejects self loops and failed claim support checks', () => {
  const selfLoop = structuredClone(extraction)
  selfLoop.relationships[0].target = 'Alice Alder'
  selfLoop.relationships[0].evidence = 'Alice Alder founded Alice Alder.'
  const selfLoopSource = `${sourceText} Alice Alder founded Alice Alder.`
  assert.equal(
    validateEvidenceBackedGraph(selfLoop, { sourceText: selfLoopSource }).failures[0].code,
    'RELATIONSHIP_SELF_LOOP',
  )

  const diagnosis = validateEvidenceBackedGraph(extraction, {
    sourceText,
    claimSupport: () => false,
  })
  assert.equal(diagnosis.valid, false)
  assert.equal(diagnosis.failures[0].code, 'RELATIONSHIP_CLAIM_NOT_SUPPORTED')
})

test('throws a GraphSchemaError with all failures', () => {
  const invalid = {
    entities: [
      { label: 'Alice Alder', type: 'UNKNOWN', evidence: 'Alice Alder.' },
      { label: 'Cedar Labs', type: 'UNKNOWN', evidence: 'Cedar Labs.' },
    ],
    relationships: [],
  }
  assert.throws(
    () => assertEvidenceBackedGraph(invalid, { sourceText }),
    (error) =>
      error instanceof GraphSchemaError &&
      error.code === 'ENTITY_TYPE_UNSUPPORTED' &&
      error.failures.length === 2,
  )
})
