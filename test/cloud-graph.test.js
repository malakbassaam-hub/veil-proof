import assert from 'node:assert/strict'
import test from 'node:test'
import {
  createSyntheticGraphPayload,
  isSyntheticGraphPayloadSafe,
  sendApprovedSyntheticGraphPayload,
  SYNTHETIC_GRAPH_REQUEST,
  validateSyntheticGraphAnswer,
} from '../src/cloud-graph.js'

test('creates only the fixed abstract synthetic graph payload', () => {
  const payload = createSyntheticGraphPayload()

  assert.equal(isSyntheticGraphPayloadSafe(payload), true)
  assert.deepEqual(JSON.parse(payload), SYNTHETIC_GRAPH_REQUEST)
  assert.doesNotMatch(payload, /Ada Example|ada@example\.test|\+1-202-555-0147|localMapping/)
})

test('requires explicit consent and sends exactly one approved graph payload', async () => {
  const payload = createSyntheticGraphPayload()
  let sendCount = 0
  let sentPayload
  const send = async (value) => {
    sendCount += 1
    sentPayload = value
    return 'sent'
  }

  await assert.rejects(
    sendApprovedSyntheticGraphPayload({ approved: 'yes', payload, send }),
    /Explicit approval is required/,
  )
  assert.equal(sendCount, 0)

  assert.equal(
    await sendApprovedSyntheticGraphPayload({ approved: true, payload, send }),
    'sent',
  )
  assert.equal(sendCount, 1)
  assert.equal(sentPayload, payload)
})

test('refuses altered graph payloads and ungrounded model answers', async () => {
  const payload = createSyntheticGraphPayload()
  let sendCount = 0

  await assert.rejects(
    sendApprovedSyntheticGraphPayload({
      approved: true,
      payload: `${payload} Ada Example`,
      send: async () => {
        sendCount += 1
      },
    }),
    /does not match the verified synthetic payload/,
  )
  assert.equal(sendCount, 0)

  assert.deepEqual(validateSyntheticGraphAnswer({
    source: 'PERSON_001',
    relationship: 'FOUNDED',
    target: 'COMPANY_001',
  }), {
    source: 'PERSON_001',
    relationship: 'FOUNDED',
    target: 'COMPANY_001',
  })
  assert.throws(() => validateSyntheticGraphAnswer({
    source: 'PERSON_001',
    relationship: 'INTRODUCED',
    target: 'COMPANY_001',
  }), /not grounded in the supplied graph edge/)
})
