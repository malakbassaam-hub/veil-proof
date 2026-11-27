// Independent local HTTP verification adapted from OpenCode's mock harness. Never a live driver.
import { createServer } from 'node:http'
import { randomUUID } from 'node:crypto'
import { writeFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { ConsentRouter } from '../src/consent-router.js'
import { CloudEgressBoundary } from '../src/cloud-boundary.js'
import { G2Journey } from '../src/g2-journey.js'
import { extractDeterministicGraph } from '../src/deterministic-extractor.js'
import { SYNTHETIC_GRAPH_DOCUMENT } from '../src/graph-benchmark.js'
import { createG2CloudSender } from '../src/g2-cloud.js'
import { buildEvidenceReceipt } from '../src/evidence.js'
import { createRequestObservation, createResponseObservation, classifyG2Evidence, classifyT7Evidence } from '../src/live-evidence.js'

export async function runMockHarness() {
  const received = new Map(), cases = []
  const answer = { source: 'PERSON_001', relationship: 'FOUNDED', target: 'COMPANY_001', explanation: 'Supplied synthetic evidence.' }
  const server = createServer((request, response) => {
    const id = request.headers['x-veil-mock-request-id']
    if (request.method !== 'POST' || !request.url?.startsWith('/v1beta/projects/mock/models/')) { response.writeHead(404); response.end(); return }
    const prior = received.get(id)
    if (typeof id !== 'string' || prior) { response.writeHead(409); response.end(); return }
    received.set(id, { id, headerPresent: typeof request.headers['x-firebase-appcheck'] === 'string', requestCount: 1 })
    let bytes = 0
    request.on('data', chunk => { bytes += chunk.length; if (bytes > 32768) request.destroy() })
    request.on('end', () => {
      const observed = received.get(id)
      const result = observed.headerPresent
        ? { candidates: [{ content: { parts: [{ text: JSON.stringify(answer) }] } }] }
        : { error: { status: 'PERMISSION_DENIED', message: 'Firebase App Check token is missing.' } }
      response.writeHead(observed.headerPresent ? 200 : 403, { 'Content-Type': 'application/json', 'X-Veil-Mock-Request-Id': id })
      response.end(JSON.stringify(result))
    })
  })
  await new Promise((resolve, reject) => { server.once('error', reject); server.listen(0, '127.0.0.1', resolve) })
  const origin = 'http://127.0.0.1:' + server.address().port
  try {
    for (const mode of ['g2', 't7']) {
      const router = new ConsentRouter(), boundary = new CloudEgressBoundary({ router }), journey = new G2Journey({ router, boundary })
      const deterministic = extractDeterministicGraph()
      const sensitiveItems = deterministic.extraction.entities.map(x => x.label)
      await journey.runLocal(async () => deterministic.extraction)
      const review = await journey.prepareReview({ sourceText: SYNTHETIC_GRAPH_DOCUMENT, sensitiveItems })
      const id = randomUUID(), url = origin + '/v1beta/projects/mock/models/gemini-3.5-flash-lite:generateContent?key=fixture'
      let count = 0, requestObservation, responseObservation
      const model = { generateContent: async payload => {
        if (++count !== 1 || new URL(url).origin !== origin) throw Error('SINGLE_LOCAL_REQUEST_REQUIRED')
        const headers = { 'Content-Type': 'application/json', 'X-Firebase-AppCheck': 'synthetic-mock-attestation', 'X-Veil-Mock-Request-Id': id }
        if (mode === 't7') delete headers['X-Firebase-AppCheck']
        const postData = JSON.stringify({ contents: [{ role: 'user', parts: [{ text: payload }] }] })
        const response = await fetch(url, { method: 'POST', headers, body: postData, redirect: 'error', signal: AbortSignal.timeout(10000) })
        const body = await response.text(), observed = received.get(id)
        if (response.headers.get('x-veil-mock-request-id') !== id || observed?.requestCount !== 1) throw Error('MOCK_CORRELATION_FAILED')
        requestObservation = await createRequestObservation({ networkId: id, method: 'POST', url, postData, reviewedPayload: review.outgoingPayload, sensitiveItems,
          captureSource: 'MOCK_HTTP', appCheckHeaderPresent: true, appCheckHeaderRemoved: mode === 't7', headerRemovalAcknowledged: true,
          appCheckHeaderPresentAfter: observed.headerPresent, headerObservationSource: 'MOCK_HTTP_RECEIVER' })
        responseObservation = await createResponseObservation({ networkId: id, status: response.status, contentType: response.headers.get('content-type'), responseBody: body,
          captureSource: 'MOCK_HTTP', safeGraph: review.safeGraph, sensitiveItems })
        if (!response.ok) throw Object.assign(Error('Synthetic rejection'), { status: response.status })
        return { response: { inferenceSource: 'in_cloud', text: () => JSON.parse(body).candidates[0].content.parts[0].text } }
      } }
      let receipt = null
      try {
        await journey.approveAndSend({ approved: true, provenance: 'MOCK', model: 'LOCAL_MOCK_NO_SDK', sender: createG2CloudSender({ model, reviewedPayload: review.outgoingPayload }) })
        journey.completeCloudResult()
        receipt = buildEvidenceReceipt({ receipt: journey.receipt, route: 'CLOUD', appCheck: { provider: 'mock', networkHeaderObserved: true, networkHeaderSource: 'MOCK_HTTP_RECEIVER' } })
      } catch (error) { if (mode !== 't7' || !responseObservation) throw error }
      const input = { requests: [requestObservation], responses: [responseObservation], expected: { model: 'gemini-3.5-flash-lite', reviewedHash: review.payloadHash, reviewedBytes: Buffer.byteLength(review.outgoingPayload) }, receipt }
      const evidence = mode === 'g2' ? classifyG2Evidence(input) : classifyT7Evidence(input)
      if (evidence.classification !== 'PASS' || evidence.mode !== 'MOCK' || evidence.liveEvidence !== false) throw Error('MOCK_VERIFICATION_FAILED')
      cases.push(evidence)
    }
    return { schema: 'veil-g2t7-mock-http/v1', mode: 'MOCK', liveEvidence: false, modelOrCloudCalls: 0,
      scope: 'Real loopback HTTP and product consent/journey classes; synthetic server responses, no Firebase SDK or browser UI inference.', cases }
  } finally { await new Promise(resolve => server.close(resolve)) }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const args = process.argv.slice(2)
    if (args.length && !(args.length === 2 && args[0] === '--out')) throw Error('MOCK_ONLY_FRESH_LIVE_APPROVAL_REQUIRED')
    const result = await runMockHarness()
    if (args[0] === '--out') writeFileSync(args[1], JSON.stringify(result, null, 2), { flag: 'wx' })
    console.log(JSON.stringify({ mode: result.mode, liveEvidence: false, cases: result.cases.map(x => ({ kind: x.kind, classification: x.classification, status: x.response.status })), modelOrCloudCalls: 0 }))
  } catch { console.error('REFUSED: Mock-only verification failed or unsupported arguments. No live execution is provided.'); process.exitCode = 1 }
}
