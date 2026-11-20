import assert from 'node:assert/strict'
import test from 'node:test'
import { CloudEgressBoundary, classifyCloudFailure, MAX_CLOUD_RETRIES } from '../src/cloud-boundary.js'
import { ConsentRouter, RoutingState } from '../src/consent-router.js'

function httpError(status) {
  return Object.assign(new Error(`Provider HTTP ${status}: Alice Alder`), { status })
}

async function approvedContext() {
  const payload = '{"nodes":[{"id":"PERSON_001"}],"edges":[]}'
  const router = new ConsentRouter()
  const boundary = new CloudEgressBoundary({ router })
  await router.requestConsent(payload)
  const consentToken = await router.grantConsent({ approved: true, payload })
  return { router, boundary, payload, consentToken }
}

for (const status of [400, 401, 403, 429, 500, 503]) {
  test(`HTTP ${status}: one attempt, no automatic retry, honest sanitized audit`, async () => {
    const { boundary, router, payload, consentToken } = await approvedContext()
    const sent = []
    await assert.rejects(boundary.executeCloudEgress({
      payload, consentToken, sensitiveItems: ['Alice Alder'],
      retry: { maxRetries: 100, delayMs: 0, onRetry: () => assert.fail('No retry callback may run') },
      sender: async (bytes) => { sent.push(bytes); throw httpError(status) },
    }))
    assert.deepEqual(sent, [payload])
    const audit = boundary.getAuditLog().at(-1)
    assert.equal(audit.status, 'FAILED')
    assert.equal(audit.metadata.attempts, 1)
    assert.equal(audit.metadata.delivery, 'UNKNOWN_ON_FAILURE')
    assert.equal(audit.metadata.retryEligible, [429, 500, 503].includes(status))
    assert.equal(audit.payloadHash, consentToken.payloadHash)
    assert.doesNotMatch(JSON.stringify(audit), /Alice Alder/)
    assert.equal(router.state, RoutingState.CLOUD_BLOCKED)
    if (![429, 500, 503].includes(status)) {
      await assert.rejects(boundary.prepareRetryReview(payload), { code: 'RETRY_NOT_ALLOWED' })
    }
  })
}

test('eligible retries each require new review and approval, retain exact bytes, stop after two', async () => {
  for (const status of [429, 500, 503]) {
    const { boundary, router, payload, consentToken } = await approvedContext()
    const sent = []
    let token = consentToken
    for (let attempt = 0; attempt <= MAX_CLOUD_RETRIES; attempt += 1) {
      await assert.rejects(boundary.executeCloudEgress({
        payload, consentToken: token, sensitiveItems: ['Alice Alder'],
        sender: async (bytes) => { sent.push(bytes); throw httpError(status) },
      }))
      assert.equal(sent.length, attempt + 1)
      assert.equal(router.activeConsent.usageCount, 1)
      if (attempt < MAX_CLOUD_RETRIES) {
        const review = await boundary.prepareRetryReview(payload)
        assert.equal(review.payloadHash, consentToken.payloadHash)
        assert.equal(sent.length, attempt + 1, 'Opening review does not send')
        await assert.rejects(boundary.executeCloudEgress({
          payload, consentToken: token, sender: async () => assert.fail('Old consent cannot send again'),
        }))
        token = await router.grantConsent({ approved: true, payload })
      }
    }
    assert.deepEqual(sent, [payload, payload, payload])
    await assert.rejects(boundary.prepareRetryReview(payload), { code: 'RETRY_NOT_ALLOWED' })
    assert.equal(boundary.getAuditLog().at(-1).metadata.totalAttempts, 3)
  }
})

test('retries cannot alter reviewed payload or bypass fresh explicit boolean approval', async () => {
  const { boundary, router, payload, consentToken } = await approvedContext()
  let calls = 0
  await assert.rejects(boundary.executeCloudEgress({
    payload, consentToken, sender: async () => { calls += 1; throw httpError(503) },
  }))
  await assert.rejects(boundary.prepareRetryReview(`${payload} `), { code: 'PAYLOAD_HASH_MISMATCH' })
  await assert.rejects(boundary.executeCloudEgress({
    payload, consentToken, sender: async () => { calls += 1 },
  }), { code: 'RETRY_REVIEW_REQUIRED' })
  await boundary.prepareRetryReview(payload)
  await assert.rejects(router.grantConsent({ approved: 'true', payload }), { code: 'EXPLICIT_APPROVAL_REQUIRED' })
  assert.equal(calls, 1)
})

test('timeout, network and unknown failures never retry', async () => {
  for (const error of [
    Object.assign(new Error('Request timed out'), { name: 'AbortError' }),
    Object.assign(new Error('Network unavailable'), { code: 'ENOTFOUND' }),
    new Error('Unknown provider failure'),
  ]) {
    const { boundary, payload, consentToken } = await approvedContext()
    let calls = 0
    await assert.rejects(boundary.executeCloudEgress({
      payload, consentToken, sender: async () => { calls += 1; throw error },
    }))
    assert.equal(calls, 1)
    await assert.rejects(boundary.prepareRetryReview(payload), { code: 'RETRY_NOT_ALLOWED' })
  }
})

test('consent and privacy failures never call the sender', async () => {
  for (const leak of [false, true]) {
    const { boundary, router, payload, consentToken } = await approvedContext()
    const bytes = leak ? '{"note":"Alice Alder"}' : payload
    if (leak) {
      router.reset()
      await router.requestConsent(bytes)
    }
    const token = leak ? await router.grantConsent({ approved: true, payload: bytes }) : null
    await assert.rejects(boundary.executeCloudEgress({
      payload: bytes, consentToken: token, sensitiveItems: ['Alice Alder'],
      sender: async () => assert.fail('Sender must not run'),
    }))
    assert.equal(boundary.getAuditLog().at(-1).metadata.attempts, 0)
    assert.equal(consentToken.usageCount, 0)
  }
})

test('a newly approved retry can succeed with the same payload', async () => {
  const { boundary, router, payload, consentToken } = await approvedContext()
  await assert.rejects(boundary.executeCloudEgress({ payload, consentToken, sender: async () => { throw httpError(500) } }))
  await boundary.prepareRetryReview(payload)
  const token = await router.grantConsent({ approved: true, payload })
  const { auditEntry } = await boundary.executeCloudEgress({
    payload, consentToken: token, sender: async (bytes) => { assert.equal(bytes, payload); return 'ok' },
  })
  assert.equal(auditEntry.status, 'SENT')
  assert.equal(auditEntry.metadata.totalAttempts, 2)
  assert.equal(auditEntry.metadata.attempts, 1)
})

test('classifies Firebase HTTP messages without assuming all SDK failures are retryable', () => {
  assert.deepEqual(classifyCloudFailure({ message: 'HTTP 503: busy' }), { status: 503, retryable: true, kind: 'HTTP' })
  assert.equal(classifyCloudFailure({ code: 'AI/fetch-error' }).retryable, false)
})
