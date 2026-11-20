import assert from 'node:assert/strict'
import test from 'node:test'
import {
  assertNoPseudonymMapLeak,
  GraphPreparationError,
  LocalRehydrationVault,
  prepareEvidenceBackedGraph,
  pseudonymizeGraph,
  rehydratePseudonymizedGraph,
} from '../src/graph-preparation.js'

const sourceText = 'Alice Alder founded Cedar Labs.'

const extraction = {
  entities: [
    { label: 'Alice Alder', type: 'PERSON', evidence: 'Alice Alder founded Cedar Labs.' },
    { label: 'Cedar Labs', type: 'COMPANY', evidence: 'Alice Alder founded Cedar Labs.' },
  ],
  relationships: [
    {
      source: 'Alice Alder',
      target: 'Cedar Labs',
      type: 'FOUNDED',
      evidence: 'Alice Alder founded Cedar Labs.',
      confidence: 'explicit',
    },
  ],
}

test('pseudonymizes a grounded graph and keeps the mapping local', () => {
  const prepared = prepareEvidenceBackedGraph({ extraction, sourceText })

  assert.equal(prepared.validation.valid, true)
  assert.equal(prepared.outgoingPayload.includes('Alice Alder'), false)
  assert.equal(prepared.outgoingPayload.includes('Cedar Labs'), false)
  assert.equal(prepared.outgoingPayload.includes('localMapping'), false)
  assert.equal(prepared.safeGraph.nodes[0].label, 'PERSON_001')
  assert.equal(prepared.safeGraph.nodes[1].label, 'COMPANY_001')
  assert.equal(prepared.safeGraph.edges[0].source, 'PERSON_001')
  assert.equal(prepared.safeGraph.edges[0].target, 'COMPANY_001')
  assert.equal(prepared.safeGraph.edges[0].evidence, 'PERSON_001 founded COMPANY_001.')
  assert.deepEqual(prepared.vault.toJSON(), { localOnly: true, pseudonymCount: 2 })
})

test('rehydrates nodes, endpoints, and evidence only from the local vault', () => {
  const prepared = prepareEvidenceBackedGraph({ extraction, sourceText })
  const restored = prepared.vault.rehydrate(prepared.safeGraph)

  assert.deepEqual(
    restored.nodes.map(({ label }) => label),
    ['Alice Alder', 'Cedar Labs'],
  )
  assert.equal(restored.edges[0].source, 'Alice Alder')
  assert.equal(restored.edges[0].target, 'Cedar Labs')
  assert.equal(restored.edges[0].evidence, 'Alice Alder founded Cedar Labs.')
})

test('accepts a local rehydration mapping and rejects serialized mapping fields', () => {
  const prepared = prepareEvidenceBackedGraph({ extraction, sourceText })
  const vault = new LocalRehydrationVault(prepared.localMapping)
  assert.equal(vault.size, 2)
  assert.equal(vault.assertNoLeak(prepared.outgoingPayload), true)
  assert.throws(
    () => assertNoPseudonymMapLeak('{"localMapping":{"PERSON_001":"Alice Alder"}}', prepared.localMapping),
    (error) => error instanceof GraphPreparationError && error.code === 'REHYDRATION_MAP_SERIALIZED',
  )
  assert.throws(
    () => assertNoPseudonymMapLeak('{"note":"Alice Alder"}', prepared.localMapping),
    (error) => error instanceof GraphPreparationError && error.code === 'PSEUDONYM_MAP_LEAK',
  )
})

test('blocks a graph whose evidence still contains sensitive content', () => {
  const sensitiveSource = 'Alice Alder emailed alice@example.com about Cedar Labs.'
  const sensitiveExtraction = {
    entities: [
      {
        label: 'Alice Alder',
        type: 'PERSON',
        evidence: sensitiveSource,
      },
      {
        label: 'Cedar Labs',
        type: 'COMPANY',
        evidence: sensitiveSource,
      },
    ],
    relationships: [{
      source: 'Alice Alder',
      target: 'Cedar Labs',
      type: 'FOUNDED',
      evidence: sensitiveSource,
      confidence: 'explicit',
    }],
  }

  assert.throws(
    () => prepareEvidenceBackedGraph({
      extraction: sensitiveExtraction,
      sourceText: sensitiveSource,
    }),
    (error) =>
      error instanceof GraphPreparationError &&
      error.code === 'SENSITIVE_GRAPH_PAYLOAD',
  )
})

test('blocks ambiguous relationship endpoints instead of guessing a type', () => {
  const ambiguousSource = 'Alex founded Cedar Labs.'
  const ambiguousExtraction = {
    entities: [
      { label: 'Alex', type: 'PERSON', evidence: 'Alex founded Cedar Labs.' },
      { label: 'Alex', type: 'COMPANY', evidence: 'Alex founded Cedar Labs.' },
      { label: 'Cedar Labs', type: 'COMPANY', evidence: 'Alex founded Cedar Labs.' },
    ],
    relationships: [{
      source: 'Alex',
      target: 'Cedar Labs',
      type: 'FOUNDED',
      evidence: 'Alex founded Cedar Labs.',
      confidence: 'explicit',
    }],
  }

  assert.throws(
    () => pseudonymizeGraph(ambiguousExtraction, {
      sourceText: ambiguousSource,
    }),
    (error) =>
      error instanceof GraphPreparationError &&
      error.code === 'RELATIONSHIP_ENDPOINT_MISSING',
  )
})

test('prepares 200 synthetic documents without exposing raw labels', () => {
  for (let index = 1; index <= 200; index += 1) {
    const person = `Person ${String(index).padStart(3, '0')}`
    const company = `Company ${String(index).padStart(3, '0')}`
    const source = `${person} founded ${company}.`
    const docExtraction = {
      entities: [
        { label: person, type: 'PERSON', evidence: source },
        { label: company, type: 'COMPANY', evidence: source },
      ],
      relationships: [{
        source: person,
        target: company,
        type: 'FOUNDED',
        evidence: source,
        confidence: 'explicit',
      }],
    }
    const prepared = prepareEvidenceBackedGraph({
      extraction: docExtraction,
      sourceText: source,
    })
    assert.equal(prepared.outgoingPayload.includes(person), false)
    assert.equal(prepared.outgoingPayload.includes(company), false)
    assert.equal(prepared.safeGraph.nodes.length, 2)
    assert.equal(prepared.safeGraph.edges.length, 1)
    const restored = rehydratePseudonymizedGraph(
      prepared.safeGraph,
      prepared.localMapping,
    )
    assert.equal(restored.edges[0].source, person)
    assert.equal(restored.edges[0].target, company)
  }
})
