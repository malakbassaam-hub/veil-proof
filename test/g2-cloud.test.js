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


test('cloud sender exact bytes, bounded options and unwrapped SDK response', async () => {
  const { createG2CloudSender, G2_REQUEST_TIMEOUT_MS } = await import('../src/g2-cloud.js')
  const calls = [], result = { response: { text: () => '{}' } }, controller = new AbortController()
  const send = createG2CloudSender({ model: { generateContent: async (...args) => { calls.push(args); return result } }, reviewedPayload: 'reviewed', signal: controller.signal })
  await assert.rejects(send('reviewed '), { code: 'PAYLOAD_HASH_MISMATCH' })
  assert.equal(calls.length, 0)
  assert.equal(await send('reviewed'), result)
  assert.equal(calls.length, 1)
  assert.equal(calls[0][0], 'reviewed')
  assert.equal(calls[0][1].timeout, G2_REQUEST_TIMEOUT_MS)
  assert.ok(calls[0][1].signal instanceof AbortSignal)
  assert.equal(calls[0][1].signal.aborted, false)
})
test('pre-aborted sender never invokes SDK', async () => {
  const { createG2CloudSender } = await import('../src/g2-cloud.js')
  let calls = 0; const controller = new AbortController(); controller.abort()
  const send = createG2CloudSender({ model: { generateContent: () => { calls++ } }, reviewedPayload: '{}', signal: controller.signal })
  await assert.rejects(send('{}'), { name: 'AbortError' }); assert.equal(calls, 0)
})
test('in-flight cancellation reaches SDK without retry', async () => {
  const { createG2CloudSender } = await import('../src/g2-cloud.js')
  let calls = 0; const controller = new AbortController()
  const send = createG2CloudSender({ reviewedPayload: '{}', signal: controller.signal, timeoutMs: 1000, model: {
    generateContent: (_, options) => { calls++; return new Promise((resolve, reject) => options.signal.addEventListener('abort', () => reject(options.signal.reason), { once: true })) },
  } })
  const pending = send('{}'); controller.abort()
  await assert.rejects(pending, { name: 'AbortError' }); assert.equal(calls, 1)
})
test('invalid timeout stops before SDK access', async () => {
  const { createG2CloudSender } = await import('../src/g2-cloud.js')
  for (const timeoutMs of [0, -1, Infinity, NaN, 120001]) assert.throws(() => createG2CloudSender({ model: {}, reviewedPayload: '{}', timeoutMs }), RangeError)
})
