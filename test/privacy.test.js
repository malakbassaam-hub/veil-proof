import assert from 'node:assert/strict'
import test from 'node:test'
import {
  createSyntheticPayload,
  isSyntheticPayloadSafe,
  redactSyntheticData,
  sendApprovedSyntheticPayload,
  SYNTHETIC_NOTE,
} from '../src/privacy.js'

test('redacts the one synthetic email and phone before payload creation', () => {
  const { redacted, emailCount, phoneCount } = redactSyntheticData()
  const payload = createSyntheticPayload()

  assert.equal(emailCount, 1)
  assert.equal(phoneCount, 1)
  assert.match(redacted, /\[REDACTED_EMAIL\]/)
  assert.match(redacted, /\[REDACTED_PHONE\]/)
  assert.doesNotMatch(payload, /ada@example\.test/i)
  assert.doesNotMatch(payload, /\+1-202-555-0147/)
  assert.equal(isSyntheticPayloadSafe(SYNTHETIC_NOTE, payload), true)
})

test('requires explicit approval before calling the cloud sender', async () => {
  let sendCount = 0

  await assert.rejects(
    sendApprovedSyntheticPayload({
      approved: false,
      note: SYNTHETIC_NOTE,
      payload: createSyntheticPayload(),
      send: async () => {
        sendCount += 1
      },
    }),
    /Explicit approval is required/,
  )
  assert.equal(sendCount, 0)
})

test('requires a boolean approval rather than another truthy value', async () => {
  let sendCount = 0

  await assert.rejects(
    sendApprovedSyntheticPayload({
      approved: 'yes',
      note: SYNTHETIC_NOTE,
      payload: createSyntheticPayload(),
      send: async () => {
        sendCount += 1
      },
    }),
    /Explicit approval is required/,
  )
  assert.equal(sendCount, 0)
})

test('sends exactly the verified redacted payload after approval', async () => {
  const payload = createSyntheticPayload()
  const sent = []

  await sendApprovedSyntheticPayload({
    approved: true,
    note: SYNTHETIC_NOTE,
    payload,
    send: async (outgoingPayload) => sent.push(outgoingPayload),
  })

  assert.deepEqual(sent, [payload])
  assert.equal(sent[0], createSyntheticPayload())
  assert.equal(isSyntheticPayloadSafe(SYNTHETIC_NOTE, sent[0]), true)
})

test('outgoing synthetic payload contains no raw or base64-encoded identifier', () => {
  const payload = createSyntheticPayload()
  const { emails, phones } = redactSyntheticData()
  const base64 = (value) => Buffer.from(value).toString('base64')

  for (const identifier of [...emails, ...phones]) {
    assert.equal(payload.includes(identifier), false)
    assert.equal(payload.includes(base64(identifier)), false)
  }
})

test('never calls the cloud sender for raw or modified payloads', async () => {
  let sendCount = 0
  const send = async () => {
    sendCount += 1
  }

  await assert.rejects(
    sendApprovedSyntheticPayload({
      approved: true,
      note: SYNTHETIC_NOTE,
      payload: SYNTHETIC_NOTE,
      send,
    }),
    /does not match the verified redacted synthetic payload/,
  )
  await assert.rejects(
    sendApprovedSyntheticPayload({
      approved: true,
      note: SYNTHETIC_NOTE,
      payload: `${createSyntheticPayload()} ada@example.test`,
      send,
    }),
    /does not match the verified redacted synthetic payload/,
  )
  assert.equal(sendCount, 0)
})

test('accepts only the predefined synthetic input', () => {
  const realData = 'Contact: person@real-domain.example, phone 415-555-0198'
  assert.equal(isSyntheticPayloadSafe(realData, createSyntheticPayload(realData)), false)
})
