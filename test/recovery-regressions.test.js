import assert from 'node:assert/strict'
import test from 'node:test'
import { createG2CloudSender, validateG2CloudAnswer } from '../src/g2-cloud.js'
import { ConsentRouter } from '../src/consent-router.js'
import { CloudEgressBoundary } from '../src/cloud-boundary.js'
import { buildEvidenceReceipt, EvidenceProvenance, resolveCloudProvenance } from '../src/evidence.js'
import { sanitizeAuditError } from '../src/audit-sanitizer.js'
import { extractDeterministicGraph } from '../src/deterministic-extractor.js'
import { measureRunStability } from '../src/graph-benchmark.js'
import { G2Journey } from '../src/g2-journey.js'
import { SYNTHETIC_GRAPH_DOCUMENT } from '../src/graph-benchmark.js'

test('G2 sender preserves actual Firebase result nesting and validates its text (mock SDK)', async () => {
  const graph = { nodes: [{ id: 'PERSON_001' }, { id: 'COMPANY_001' }], edges: [{ source: 'PERSON_001', target: 'COMPANY_001', type: 'FOUNDED' }] }
  const payload = JSON.stringify(graph)
  const answer = { source: 'PERSON_001', target: 'COMPANY_001', relationship: 'FOUNDED' }
  const sdkResult = { response: { inferenceSource: 'in_cloud', text: () => JSON.stringify(answer) } }
  let calls = 0
  const sender = createG2CloudSender({ reviewedPayload: payload, model: {
    generateContent: async (bytes) => { calls += 1; assert.equal(bytes, payload); return sdkResult },
  } })
  assert.equal(await sender(payload), sdkResult)
  assert.equal(validateG2CloudAnswer(JSON.parse(sdkResult.response.text()), graph).source, answer.source)
  await assert.rejects(sender(`${payload} `), { code: 'PAYLOAD_HASH_MISMATCH' })
  assert.equal(calls, 1)
})

test('review hash cannot change at approval and an approval cannot be reused', async () => {
  const router = new ConsentRouter()
  const payload = '{"safe":"graph"}'
  await router.requestConsent(payload)
  await assert.rejects(router.grantConsent({ approved: true, payload: `${payload} ` }), { code: 'PAYLOAD_HASH_MISMATCH' })
  const token = await router.grantConsent({ approved: true, payload })
  await router.verifyConsentForTransmission({ consentToken: token, payload })
  router.completeTransmission(false)
  await router.requestConsent(payload)
  // Even a caller moving the state directly cannot reuse the consumed token.
  router.transitionTo('CONSENT_GRANTED')
  await assert.rejects(router.verifyConsentForTransmission({ consentToken: token, payload }), { code: 'CONSENT_ALREADY_USED' })
})

test('audit nested metadata cannot be changed through returned copies', async () => {
  const router = new ConsentRouter()
  const boundary = new CloudEgressBoundary({ router })
  const payload = '{"safe":"graph"}'
  await router.requestConsent(payload)
  const consentToken = await router.grantConsent({ approved: true, payload })
  const { auditEntry } = await boundary.executeCloudEgress({ payload, consentToken, sender: async () => 'ok' })
  auditEntry.metadata.provenance = 'FORGED'
  const copy = boundary.getAuditLog()
  copy[0].metadata.attempts = 999
  assert.equal(boundary.getAuditLog()[0].metadata.provenance, 'APP_AUDIT')
  assert.equal(boundary.getAuditLog()[0].metadata.attempts, 1)
})

test('audit errors remove split and zero-width originals including encoded variants', () => {
  const name = 'SecretCanary'
  for (const variant of [name, name.toLowerCase(), name.split('').join(' '), name.split('').join('\u200B'), Buffer.from(name).toString('base64').split('').join(' ')]) {
    const message = sanitizeAuditError(new Error(`Provider rejected ${variant}`), { sensitiveItems: [name] })
    assert.match(message, /REDACTED/)
    assert.doesNotMatch(message, /SecretCanary/i)
    assert.equal(message.includes(variant), false)
  }
})

test('boolean SDK marker is unverified; explicit mock attribution always wins', () => {
  assert.equal(resolveCloudProvenance({ claimed: EvidenceProvenance.SDK_REPORTED, result: { sdkReported: true } }), EvidenceProvenance.UNVERIFIED)
  assert.equal(resolveCloudProvenance({ claimed: EvidenceProvenance.MOCK, result: { response: { inferenceSource: 'in_cloud' } } }), EvidenceProvenance.MOCK)
})

test('provider error codes and metadata cannot carry known originals into an error or audit', async () => {
  const router = new ConsentRouter()
  const boundary = new CloudEgressBoundary({ router })
  const payload = '{"safe":"graph"}'
  await router.requestConsent(payload)
  const consentToken = await router.grantConsent({ approved: true, payload })
  await assert.rejects(boundary.executeCloudEgress({
    payload, consentToken, sensitiveItems: ['SecretCanary'],
    metadata: { model: 'SecretCanary', caller: 'SecretCanary' },
    sender: async () => { throw Object.assign(new Error('SecretCanary'), { code: 'SecretCanary' }) },
  }), (error) => !JSON.stringify(error).includes('SecretCanary') && !error.message.includes('SecretCanary'))
  assert.equal(JSON.stringify(boundary.getAuditLog()).includes('SecretCanary'), false)
})

test('receipts retain unknown delivery and field provenance without claiming network attestation', () => {
  const receipt = { cloudPayloadSent: null, provenance: EvidenceProvenance.BLOCKED, auditEntry: {
    status: 'FAILED', metadata: { attempts: 1, delivery: 'UNKNOWN_ON_FAILURE' },
  } }
  const exported = buildEvidenceReceipt({ receipt, route: 'CLOUD_FAILED', appCheck: { verified: true } })
  assert.equal(exported.cloudPayloadSent, null)
  assert.equal(exported.delivery, 'UNKNOWN_ON_FAILURE')
  assert.equal(exported.appCheck.networkHeaderObserved, false)
  assert.equal(exported.fieldProvenance.payloadHash, EvidenceProvenance.APP_AUDIT)
})

test('T13 runs actual deterministic extraction ten times, independent of Nano', () => {
  const runs = Array.from({ length: 10 }, () => extractDeterministicGraph())
  for (const run of runs) {
    assert.equal(run.metrics.entities.precision, 1)
    assert.equal(run.metrics.entities.recall, 1)
    assert.equal(run.metrics.relationships.f1, 1)
    assert.equal(run.isGenerativeModel, false)
  }
  assert.equal(measureRunStability(runs.map((run) => run.extraction)).agreement, 1)
})

test('invalid cloud response is a failure state; sent and validated remain separate', async () => {
  const journey = new G2Journey()
  await journey.runLocal(async () => extractDeterministicGraph())
  await journey.prepareReview({ sourceText: SYNTHETIC_GRAPH_DOCUMENT })
  await journey.approveAndSend({ approved: true, provenance: EvidenceProvenance.MOCK, sender: async () => ({ response: { text: () => '{}' } }) })
  assert.equal(journey.receipt.responseValidation, 'NOT_CHECKED')
  const receipt = journey.recordResponseValidation(false)
  assert.equal(receipt.cloudPayloadSent, true)
  assert.equal(receipt.responseValidation, 'INVALID')
  assert.equal(journey.state, 'CLOUD_RESPONSE_INVALID')
})
