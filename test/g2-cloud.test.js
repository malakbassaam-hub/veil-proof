import assert from 'node:assert/strict'
import test from 'node:test'
import {
  G2CloudAnswerError,
  localizeG2CloudAnswer,
  validateG2CloudAnswer,
} from '../src/g2-cloud.js'

const safeGraph = {
  nodes: [
    { id: 'PERSON_001', type: 'PERSON', label: 'PERSON_001' },
    { id: 'COMPANY_001', type: 'COMPANY', label: 'COMPANY_001' },
  ],
  edges: [
    {
      source: 'PERSON_001',
      target: 'COMPANY_001',
      type: 'FOUNDED',
      evidence: 'PERSON_001 founded COMPANY_001',
      confidence: 'explicit',
    },
  ],
}

const localGraph = {
  nodes: [
    { id: 'PERSON_001', type: 'PERSON', label: 'Alice Alder' },
    { id: 'COMPANY_001', type: 'COMPANY', label: 'Cedar Labs' },
  ],
  edges: [
    {
      source: 'Alice Alder',
      target: 'Cedar Labs',
      type: 'FOUNDED',
      evidence: 'Alice Alder founded Cedar Labs',
      confidence: 'explicit',
    },
  ],
}

test('accepts a grounded pseudonymous edge', () => {
  const answer = validateG2CloudAnswer({
    source: 'PERSON_001',
    relationship: 'FOUNDED',
    target: 'COMPANY_001',
    explanation: 'The supplied edge states the person founded the company.',
  }, safeGraph)

  assert.deepEqual({ ...answer }, {
    source: 'PERSON_001',
    relationship: 'FOUNDED',
    target: 'COMPANY_001',
    explanation: 'The supplied edge states the person founded the company.',
  })
  assert.equal(Object.isFrozen(answer), true)
})

test('rejects an invented source node', () => {
  assert.throws(
    () => validateG2CloudAnswer({
      source: 'PERSON_999',
      relationship: 'FOUNDED',
      target: 'COMPANY_001',
    }, safeGraph),
    (error) => error instanceof G2CloudAnswerError && error.code === 'UNKNOWN_SOURCE',
  )
})

test('rejects an unsupported edge', () => {
  assert.throws(
    () => validateG2CloudAnswer({
      source: 'COMPANY_001',
      relationship: 'FOUNDED',
      target: 'PERSON_001',
    }, safeGraph),
    (error) => error instanceof G2CloudAnswerError && error.code === 'UNSUPPORTED_EDGE',
  )
})

test('rejects a self edge', () => {
  assert.throws(
    () => validateG2CloudAnswer({
      source: 'PERSON_001',
      relationship: 'FOUNDED',
      target: 'PERSON_001',
    }, safeGraph),
    (error) => error instanceof G2CloudAnswerError && error.code === 'SELF_EDGE',
  )
})

test('rejects an answer that fails the local leak scanner', () => {
  assert.throws(
    () => validateG2CloudAnswer({
      source: 'PERSON_001',
      relationship: 'FOUNDED',
      target: 'COMPANY_001',
      explanation: 'Contact ada@example.test for details.',
    }, safeGraph),
    (error) => error instanceof G2CloudAnswerError && error.code === 'UNSAFE_ANSWER',
  )
})

test('localizes a validated answer against the local rehydrated graph', () => {
  const answer = validateG2CloudAnswer({
    source: 'PERSON_001',
    relationship: 'FOUNDED',
    target: 'COMPANY_001',
  }, safeGraph)
  const localized = localizeG2CloudAnswer(answer, safeGraph, localGraph)

  assert.deepEqual({ ...localized }, {
    source: 'Alice Alder',
    relationship: 'FOUNDED',
    target: 'Cedar Labs',
  })
})
