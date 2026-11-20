import assert from 'node:assert/strict'
import test from 'node:test'
import { CloudEgressBoundary, CloudEgressError } from '../src/cloud-boundary.js'
import { ConsentRouter, RoutingState } from '../src/consent-router.js'

test('centralizes cloud egress and audits successfully transmitted requests', async () => {
  const router = new ConsentRouter()
  const boundary = new CloudEgressBoundary({ router })

  const payload = '{"nodes":[{"id":"PERSON_001","type":"PERSON"}],"query":"founder"}'
  await router.requestConsent(payload)
  const consentToken = await router.grantConsent({ approved: true, payload })

  let mockSenderCalled = 0
  let receivedPayload = null
  const mockSender = async (data) => {
    mockSenderCalled += 1
    receivedPayload = data
    return { text: () => '{"answer":"PERSON_001"}' }
  }

  const { result, auditEntry } = await boundary.executeCloudEgress({
    payload,
    consentToken,
    sender: mockSender,
    metadata: { model: 'gemini-3.5-flash-lite' },
  })

  assert.equal(mockSenderCalled, 1)
  assert.equal(receivedPayload, payload)
  assert.equal(auditEntry.status, 'SENT')
  assert.ok(auditEntry.latencyMs >= 0)
  assert.equal(auditEntry.metadata.model, 'gemini-3.5-flash-lite')
  assert.equal(router.state, RoutingState.CLOUD_COMPLETED)

  const log = boundary.getAuditLog()
  assert.equal(log.length, 1)
  assert.equal(log[0].status, 'SENT')
})

test('blocks cloud egress and audits attempts without valid consent', async () => {
  const router = new ConsentRouter()
  const boundary = new CloudEgressBoundary({ router })
  const payload = '{"data":"abstract_test"}'

  let mockSenderCalled = 0
  const mockSender = async () => {
    mockSenderCalled += 1
  }

  // Attempt without consentToken
  await assert.rejects(
    boundary.executeCloudEgress({
      payload,
      consentToken: null,
      sender: mockSender,
    }),
    (err) => err instanceof CloudEgressError && err.code === 'MISSING_TOKEN',
  )
  assert.equal(mockSenderCalled, 0)

  const log = boundary.getAuditLog()
  assert.equal(log.length, 1)
  assert.equal(log[0].status, 'BLOCKED')
  assert.match(log[0].error, /MISSING_TOKEN/)
})

test('blocks cloud egress when payload is altered after consent', async () => {
  const router = new ConsentRouter()
  const boundary = new CloudEgressBoundary({ router })

  const originalPayload = '{"nodes":[{"id":"PERSON_001"}]}'
  await router.requestConsent(originalPayload)
  const consentToken = await router.grantConsent({ approved: true, payload: originalPayload })

  let mockSenderCalled = 0
  const mockSender = async () => {
    mockSenderCalled += 1
  }

  const alteredPayload = '{"nodes":[{"id":"PERSON_001"}],"injected":"secret"}'

  await assert.rejects(
    boundary.executeCloudEgress({
      payload: alteredPayload,
      consentToken,
      sender: mockSender,
    }),
    (err) => err instanceof CloudEgressError && err.code === 'PAYLOAD_HASH_MISMATCH',
  )
  assert.equal(mockSenderCalled, 0)

  const log = boundary.getAuditLog()
  assert.equal(log.length, 1)
  assert.equal(log[0].status, 'BLOCKED')
  assert.match(log[0].error, /PAYLOAD_HASH_MISMATCH/)
})

test('blocks cloud egress when sensitive data leaks into payload', async () => {
  const router = new ConsentRouter()
  const boundary = new CloudEgressBoundary({ router })

  const rawPhone = '+1-202-555-0147'
  const leakingPayload = `{"note":"Call ${rawPhone}"}`

  await router.requestConsent(leakingPayload)
  const consentToken = await router.grantConsent({ approved: true, payload: leakingPayload })

  let mockSenderCalled = 0
  const mockSender = async () => {
    mockSenderCalled += 1
  }

  await assert.rejects(
    boundary.executeCloudEgress({
      payload: leakingPayload,
      consentToken,
      sender: mockSender,
      sensitiveItems: [rawPhone],
    }),
    (err) => err instanceof CloudEgressError && err.code === 'UNREDACTED_SENSITIVE_CONTENT',
  )
  assert.equal(mockSenderCalled, 0)

  const log = boundary.getAuditLog()
  assert.equal(log.length, 1)
  assert.equal(log[0].status, 'BLOCKED')
  assert.match(log[0].error, /UNREDACTED_SENSITIVE_CONTENT/)
})

test('ensures audit log cannot be modified externally', async () => {
  const router = new ConsentRouter()
  const boundary = new CloudEgressBoundary({ router })
  const payload = '{"test":"audit_log_test"}'

  await router.requestConsent(payload)
  const consentToken = await router.grantConsent({ approved: true, payload })

  await boundary.executeCloudEgress({
    payload,
    consentToken,
    sender: async () => 'ok',
  })

  const log = boundary.getAuditLog()
  assert.throws(() => {
    log.push({ forged: true })
  })
})
