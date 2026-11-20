import assert from 'node:assert/strict'
import test from 'node:test'
import { getAIWithAppCheck } from '../src/firebase-ai.js'

test('initializes App Check before creating the cached Firebase AI service', () => {
  const calls = []
  const ai = { name: 'ai' }

  const result = getAIWithAppCheck({
    appCheckConfigured: true,
    initializeAppCheck: () => calls.push('app-check'),
    createAI: () => {
      calls.push('ai')
      return ai
    },
  })

  assert.deepEqual(calls, ['app-check', 'ai'])
  assert.equal(result, ai)
})

test('does not initialize App Check when it is not configured', () => {
  let created = false

  const result = getAIWithAppCheck({
    appCheckConfigured: false,
    initializeAppCheck: () => {
      throw new Error('must not initialize')
    },
    createAI: () => {
      created = true
      return 'ai'
    },
  })

  assert.equal(created, true)
  assert.equal(result, 'ai')
})
