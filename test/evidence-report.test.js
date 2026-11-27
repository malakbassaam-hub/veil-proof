import assert from 'node:assert/strict'
import test from 'node:test'
import { buildEvidenceReceipt, EvidenceProvenance } from '../src/evidence.js'
import { buildEvidenceReport } from '../src/evidence-report.js'
import { G2Journey } from '../src/g2-journey.js'
import { extractDeterministicGraph } from '../src/deterministic-extractor.js'
import { SYNTHETIC_GRAPH_DOCUMENT } from '../src/graph-benchmark.js'

async function localEvidence() {
  const journey = new G2Journey()
  await journey.runLocal(async () => extractDeterministicGraph())
  await journey.prepareReview({ sourceText: SYNTHETIC_GRAPH_DOCUMENT })
  return buildEvidenceReceipt({
    receipt: journey.denyConsent(),
    route: 'LOCAL_ONLY',
    exportedAt: '2026-11-23T00:00:00.000Z',
  })
}

test('builds a sanitized, allowlisted report from a sanitized receipt', async () => {
  const evidence = await localEvidence()
  const report = buildEvidenceReport({
    ...evidence,
    secret: 'CANARY_SECRET',
    graph: { nodes: 99, edges: 99 },
  })

  assert.equal(report.schema, 'veil-proof-evidence-report/v1')
  assert.equal(report.sourceSchema, 'veil-proof-evidence-receipt/v1')
  assert.equal(report.generatedAt, '2026-11-23T00:00:00.000Z')
  assert.equal(report.route, 'LOCAL_ONLY')
  assert.match(report.decision, /LOCAL ONLY/)
  assert.equal(report.privacyGuard.status, 'PASSED')
  assert.equal(report.consent.egressAttempts, 0)
  assert.equal(report.consent.delivery, 'NOT_ATTEMPTED')
  assert.equal(report.consent.responseValidation, 'NOT_CHECKED')
  assert.equal(report.payload.hash.length, 64)
  assert.equal(report.provenance.localCode, EvidenceProvenance.DETERMINISTIC_LOCAL)
  assert.deepEqual(report.graph, { nodes: 7, edges: 8 })
  assert.ok(report.proven.includes('No cloud sender was called for this decision.'))
  assert.equal(report.appCheck.provenance, EvidenceProvenance.APP_AUDIT)
  assert.ok(report.notProven.some((claim) => /anonymity/i.test(claim)))
  assert.ok(report.notProven.some((claim) => /App Check/i.test(claim)))

  const serialized = JSON.stringify(report)
  assert.equal(serialized.includes('CANARY_SECRET'), false)
  assert.doesNotMatch(serialized, /Alice Alder|Cedar Labs|localMapping|rehydrationMap/)
})

test('includes a sanitized graph projection without original labels', async () => {
  const journey = new G2Journey()
  await journey.runLocal(async () => extractDeterministicGraph())
  await journey.prepareReview({ sourceText: SYNTHETIC_GRAPH_DOCUMENT })
  const evidence = buildEvidenceReceipt({
    receipt: journey.denyConsent(),
    route: 'LOCAL_ONLY',
    exportedAt: '2026-11-23T00:00:00.000Z',
  })
  const report = buildEvidenceReport({
    ...evidence,
    graphProjection: journey.review.safeGraph,
  })

  assert.deepEqual(report.graph, { nodes: 7, edges: 8 })
  assert.equal(report.graphProjection.nodes.length, 7)
  assert.equal(report.graphProjection.edges.length, 8)
  assert.ok(report.graphProjection.nodes.every((item) => /^(PERSON|COMPANY)_\d{3,}$/.test(item.id)))
  assert.ok(report.graphProjection.nodes.every((item) => item.label === item.id))
  assert.ok(report.summary.metrics.some((item) => item.value === '7 nodes / 8 relationships'))
  assert.match(report.summary.narrative, /7 pseudonymous nodes with 8 directed relationships/)
  assert.doesNotMatch(JSON.stringify(report), /Alice Alder|Cedar Labs|localMapping|rehydrationMap/)
})

test('rejects an unsafe graph projection instead of rendering it', async () => {
  const evidence = await localEvidence()
  const journey = new G2Journey()
  await journey.runLocal(async () => extractDeterministicGraph())
  await journey.prepareReview({ sourceText: SYNTHETIC_GRAPH_DOCUMENT })
  const unsafe = structuredClone(journey.review.safeGraph)
  unsafe.edges[0].type = 'INVENTED_RELATIONSHIP'
  unsafe.nodes[0].id = 'Alice Alder'

  const report = buildEvidenceReport({ ...evidence, graphProjection: unsafe })

  assert.equal(report.graphProjection, null)
  assert.deepEqual(report.graph, { nodes: 7, edges: 8 })
  assert.doesNotMatch(JSON.stringify(report), /Alice Alder|INVENTED_RELATIONSHIP/)
})

test('does not invent a privacy-guard PASS when the receipt has no verified scan', async () => {
  const evidence = await localEvidence()
  const report = buildEvidenceReport({ ...evidence, privacyGuard: null })

  assert.equal(report.privacyGuard.status, 'NOT INCLUDED')
  assert.doesNotMatch(JSON.stringify(report), /privacyGuard":"PASSED/)
  assert.match(report.privacyGuard.note, /No PASS is claimed/)
})

test('labels deterministic local and mock evidence without upgrading it to live verification', async () => {
  const journey = new G2Journey()
  await journey.runLocal(async () => extractDeterministicGraph(), {
    provenance: EvidenceProvenance.MOCK,
  })
  await journey.prepareReview({ sourceText: SYNTHETIC_GRAPH_DOCUMENT })
  const evidence = buildEvidenceReceipt({
    receipt: journey.denyConsent(),
    route: 'LOCAL_ONLY',
  })
  const report = buildEvidenceReport(evidence)

  assert.equal(report.provenance.localCode, EvidenceProvenance.MOCK)
  assert.match(report.provenance.local, /MOCK/)
  assert.doesNotMatch(report.provenance.local, /verified/i)
  assert.equal(report.provenance.cloud, 'NOT ATTEMPTED')
  assert.ok(report.provenance.classes.some((item) => /MOCK/.test(item.value)))
})

test('keeps SDK-reported on-device evidence separate from deterministic extraction and unverified model metadata', () => {
  const evidence = buildEvidenceReceipt({
    receipt: {
      payloadHash: 'b'.repeat(64),
      route: 'ON_DEVICE',
      cloudPayloadSent: false,
      delivery: 'NOT_ATTEMPTED',
      egressAttempts: 0,
      responseValidation: 'VALIDATED',
      provenance: EvidenceProvenance.SDK_REPORTED,
      localProvenance: EvidenceProvenance.DETERMINISTIC_LOCAL,
      onDevice: {
        state: 'VERIFIED_ON_DEVICE',
        provenance: EvidenceProvenance.SDK_REPORTED,
        inferenceSource: 'on_device',
        responseValidation: 'VALIDATED',
        initialized: true,
        initializationAttempts: 1,
        generationAttempts: 1,
        modelVersion: 'Nano 4',
        offlineProof: 'PASS',
      },
    },
    route: 'ON_DEVICE',
  })
  const report = buildEvidenceReport(evidence)

  assert.equal(report.decision, 'ON-DEVICE RESULT / no cloud sender was called')
  assert.equal(report.onDevice.provenance, EvidenceProvenance.SDK_REPORTED)
  assert.equal(report.onDevice.inferenceSource, 'on_device')
  assert.equal(report.onDevice.modelVersion, 'UNVERIFIED')
  assert.equal(report.onDevice.offlineProof, 'NOT_ESTABLISHED')
  assert.match(report.provenance.local, /DETERMINISTIC LOCAL/)
  assert.match(report.provenance.onDevice, /SDK-REPORTED/)
})

test('refuses to build a report from an unsanitized or hashless object', () => {
  assert.throws(() => buildEvidenceReport({ route: 'LOCAL_ONLY' }), /sanitized evidence receipt/)
  assert.throws(() => buildEvidenceReport({
    schema: 'veil-proof-evidence-receipt/v1',
    route: 'LOCAL_ONLY',
  }), /SHA-256/)
})
