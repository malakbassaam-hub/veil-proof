import assert from 'node:assert/strict'
import test from 'node:test'
import { CloudEgressBoundary } from '../src/cloud-boundary.js'
import { ConsentRouter } from '../src/consent-router.js'
import {
  buildEvidenceReceipt,
  EvidenceProvenance,
  provenanceLabel,
  resolveCloudProvenance,
} from '../src/evidence.js'
import { G2Journey } from '../src/g2-journey.js'
import { G2JourneyState } from '../src/g2-state-machine.js'

const sourceText = 'Alice Alder founded Cedar Labs.'
const extraction = {
  entities: [
    { label: 'Alice Alder', type: 'PERSON', evidence: sourceText },
    { label: 'Cedar Labs', type: 'COMPANY', evidence: sourceText },
  ],
  relationships: [{
    source: 'Alice Alder',
    target: 'Cedar Labs',
    type: 'FOUNDED',
    evidence: sourceText,
    confidence: 'explicit',
  }],
}

async function reachReview() {
  const router = new ConsentRouter()
  const boundary = new CloudEgressBoundary({ router })
  const journey = new G2Journey({ router, boundary })
  await journey.runLocal(async () => extraction, { provenance: EvidenceProvenance.MOCK })
  await journey.prepareReview({ sourceText, sensitiveItems: ['Alice Alder', 'Cedar Labs'] })
  return { journey, boundary }
}

test('never upgrades mock or unattributed results to SDK-reported evidence', () => {
  assert.equal(
    resolveCloudProvenance({
      claimed: EvidenceProvenance.SDK_REPORTED,
      result: { response: { inferenceSource: 'in_cloud' } },
    }),
    EvidenceProvenance.SDK_REPORTED,
  )
  assert.equal(
    resolveCloudProvenance({
      claimed: EvidenceProvenance.SDK_REPORTED,
      result: { ok: true },
    }),
    EvidenceProvenance.UNVERIFIED,
  )
  assert.equal(
    resolveCloudProvenance({
      claimed: EvidenceProvenance.MOCK,
      result: { sdkReported: true },
    }),
    EvidenceProvenance.MOCK,
  )
  assert.equal(
    resolveCloudProvenance({ claimed: undefined, result: { sdkReported: true } }),
    EvidenceProvenance.UNVERIFIED,
  )
})

test('does not render a verified evidence label for mock or unconfirmed data', () => {
  for (const provenance of [
    EvidenceProvenance.MOCK,
    EvidenceProvenance.UNVERIFIED,
    EvidenceProvenance.BLOCKED,
    EvidenceProvenance.DETERMINISTIC_LOCAL,
  ]) {
    assert.doesNotMatch(provenanceLabel(provenance), /verified/i)
  }
  assert.match(provenanceLabel(EvidenceProvenance.SDK_REPORTED), /SDK-REPORTED/)
})

test('tags a mocked cloud receipt as mock and keeps the audit local', async () => {
  const { journey } = await reachReview()
  const receipt = await journey.approveAndSend({
    approved: true,
    provenance: EvidenceProvenance.MOCK,
    model: 'mock-sender',
    sender: async () => ({ sdkReported: true }),
  })

  assert.equal(journey.state, G2JourneyState.CLOUD_DONE)
  assert.equal(receipt.provenance, EvidenceProvenance.MOCK)
  assert.equal(receipt.localProvenance, EvidenceProvenance.MOCK)
  assert.equal(receipt.auditEntry.metadata.provenance, EvidenceProvenance.APP_AUDIT)
  assert.equal(receipt.auditEntry.metadata.attempts, 1)
})

test('marks an SDK claim unconfirmed when the sender returns no SDK marker', async () => {
  const { journey } = await reachReview()
  const receipt = await journey.approveAndSend({
    approved: true,
    provenance: EvidenceProvenance.SDK_REPORTED,
    model: 'mock-sender',
    sender: async () => ({ ok: true }),
  })

  assert.equal(receipt.provenance, EvidenceProvenance.UNVERIFIED)
  assert.equal(receipt.cloudProvenance, EvidenceProvenance.UNVERIFIED)
})

test('accepts SDK attribution only from the SDK inference source field (simulated shape)', async () => {
  const { journey } = await reachReview()
  const receipt = await journey.approveAndSend({
    approved: true,
    provenance: EvidenceProvenance.SDK_REPORTED,
    model: 'mock-sender',
    sender: async () => ({ response: { inferenceSource: 'in_cloud' } }),
  })

  assert.equal(receipt.provenance, EvidenceProvenance.SDK_REPORTED)
})

test('retains explicit mock provenance on local-only denial', async () => {
  const { journey } = await reachReview()
  const receipt = journey.denyConsent()

  assert.equal(receipt.provenance, EvidenceProvenance.MOCK)
  assert.equal(receipt.cloudProvenance, null)
  assert.equal(JSON.stringify(receipt).includes(EvidenceProvenance.SDK_REPORTED), false)
})

test('exports a sanitized receipt with provenance and no original labels', async () => {
  const { journey } = await reachReview()
  const receipt = journey.denyConsent()
  const evidence = buildEvidenceReceipt({
    receipt,
    route: 'LOCAL_ONLY',
    appCheck: { verified: false, provider: 'none' },
    exportedAt: '2026-11-20T00:00:00.000Z',
  })

  assert.equal(evidence.schema, 'veil-proof-evidence-receipt/v1')
  assert.equal(evidence.provenance, EvidenceProvenance.MOCK)
  assert.equal(evidence.audit, null)
  assert.deepEqual(evidence.graphSummary, { nodes: 2, edges: 1 })
  assert.equal(evidence.payloadHash.length, 64)
  const serialized = JSON.stringify(evidence)
  assert.equal(serialized.includes('Alice Alder'), false)
  assert.equal(serialized.includes('Cedar Labs'), false)
  assert.equal(serialized.includes('localMapping'), false)
  assert.equal(serialized.includes('rehydrationMap'), false)
  assert.equal(evidence.privacyGuard.status, 'PASSED')
  assert.equal(evidence.privacyGuard.source, 'APP_AUDIT')
})

test('does not export a forged or malformed privacy-guard PASS', () => {
  const evidence = buildEvidenceReceipt({
    receipt: {
      payloadHash: 'a'.repeat(64),
      privacyGuard: {
        status: 'PASSED',
        source: 'ALICE_ALDER_SECRET',
        scope: 'EVERYTHING',
        checkedAt: 'not-a-date',
      },
    },
    route: 'LOCAL_ONLY',
  })
  assert.equal(evidence.privacyGuard, null)
  assert.equal(JSON.stringify(evidence).includes('ALICE_ALDER_SECRET'), false)
})
