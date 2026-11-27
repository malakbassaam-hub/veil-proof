import assert from 'node:assert/strict'
import test from 'node:test'
import { computePayloadHash } from '../src/privacy-guard.js'
import { createRequestObservation, createResponseObservation, classifyG2Evidence, classifyT7Evidence, findExactString } from '../src/live-evidence.js'
import { buildEvidenceReceipt } from '../src/evidence.js'

const graph = { nodes: [{ id: 'PERSON_001', type: 'PERSON', label: 'PERSON_001' }, { id: 'COMPANY_001', type: 'COMPANY', label: 'COMPANY_001' }],
  edges: [{ source: 'PERSON_001', target: 'COMPANY_001', type: 'FOUNDED', evidence: 'PERSON_001 founded COMPANY_001.', confidence: 'explicit' }] }
const payload = JSON.stringify(graph)
const expected = { model: 'gemini-3.5-flash-lite', reviewedHash: await computePayloadHash(payload), reviewedBytes: Buffer.byteLength(payload) }
const edge = { source: 'PERSON_001', relationship: 'FOUNDED', target: 'COMPANY_001' }
const body = text => JSON.stringify({ contents: [{ role: 'user', parts: [{ text }] }] })
const url = 'http://127.0.0.1:1234/v1beta/projects/mock/models/gemini-3.5-flash-lite:generateContent?key=fixture-value'
const request = (extra = {}) => createRequestObservation({ networkId: 'request-1', method: 'POST', url, postData: body(payload), reviewedPayload: payload,
  captureSource: 'MOCK_HTTP', appCheckHeaderPresent: true, appCheckHeaderRemoved: true, headerRemovalAcknowledged: true,
  appCheckHeaderPresentAfter: false, headerObservationSource: 'MOCK_HTTP_RECEIVER', ...extra })
const response = (message = 'Firebase App Check token is invalid.', extra = {}) => createResponseObservation({ networkId: 'request-1', status: 401,
  responseBody: JSON.stringify({ error: { status: 'UNAUTHENTICATED', message } }), captureSource: 'MOCK_HTTP', safeGraph: graph, ...extra })
const receipt = { payloadHash: expected.reviewedHash, responseValidation: 'VALIDATED', inferenceSource: 'in_cloud', provenance: 'MOCK',
  validatedEdge: edge, audit: { totalAttempts: 1 } }

test('sanitized POST/path observations classify a complete mock negative, never live evidence', async () => {
  const result = classifyT7Evidence({ requests: [await request()], responses: [await response()], expected })
  assert.equal(result.classification, 'PASS'); assert.equal(result.mode, 'MOCK'); assert.equal(result.liveEvidence, false)
  assert.equal(JSON.stringify(result).includes('fixture-value'), false)
})
test('request must contain the exact reviewed text at the SDK user-content path', async () => {
  for (const postData of [body(payload + ' '), JSON.stringify({ metadata: payload, contents: [{ role: 'user', parts: [{ text: '{}' }] }] }), JSON.stringify({ [payload]: true })]) {
    assert.equal((await request({ postData })).reviewedTextPresent, false)
  }
  assert.equal(findExactString(JSON.stringify({ [payload]: true }), payload), false)
})
test('generic permission, billing and attestation messages cannot prove App Check rejection', async () => {
  for (const message of ['Permission denied.', 'Billing must be enabled.', 'Attestation unavailable.']) {
    assert.equal(classifyT7Evidence({ requests: [await request()], responses: [await response(message)], expected }).classification, 'BLOCKED')
  }
})
test('absent-before, intent-only, unacknowledged and unobserved removal never pass', async () => {
  for (const extra of [{ appCheckHeaderPresent: false }, { appCheckHeaderPresentAfter: null }, { headerRemovalAcknowledged: false }, { headerObservationSource: null }]) {
    assert.equal(classifyT7Evidence({ requests: [await request(extra)], responses: [await response()], expected }).classification, 'BLOCKED')
  }
})
test('duplicate model requests fail even if one correlated response rejects App Check', async () => {
  const result = classifyT7Evidence({ requests: [await request(), await request({ networkId: 'request-2' })], responses: [await response()], expected })
  assert.equal(result.classification, 'FAIL'); assert.equal(result.criteria.exactlyOneModelRequest, false)
})
test('uncorrelated or ambiguous responses cannot pass a negative control', async () => {
  for (const responses of [[await response('', { networkId: 'navigation' })], [await response(), await response()]]) {
    assert.equal(classifyT7Evidence({ requests: [await request()], responses, expected }).classification, 'BLOCKED')
  }
})
test('changed reviewed bytes or leaked labels cannot be excused by a 401', async () => {
  for (const extra of [{ postData: body(payload + ' ') }, { postData: body(payload).replace('PERSON_001 founded', 'Alice Alder founded'), sensitiveItems: ['Alice Alder'] }]) {
    assert.equal(classifyT7Evidence({ requests: [await request(extra)], responses: [await response()], expected }).classification, 'FAIL')
  }
})
test('HTML, unrelated 500, and missing response bodies remain blocked', async () => {
  for (const extra of [{ status: 200, responseBody: '<html>navigation</html>' }, { status: 500 }, { responseBody: '' }]) {
    assert.equal(classifyT7Evidence({ requests: [await request()], responses: [await response('Firebase App Check error.', extra)], expected }).classification, 'BLOCKED')
  }
})
test('a model answer to the negative control fails rather than proving enforcement', async () => {
  const positive = await response('', { status: 200, responseBody: JSON.stringify({ candidates: [{ content: { parts: [{ text: JSON.stringify(edge) }] } }] }) })
  assert.equal(classifyT7Evidence({ requests: [await request()], responses: [positive], expected }).classification, 'FAIL')
})
test('G2 requires independent response/receipt edge agreement and explicit mock provenance', async () => {
  const positive = await response('', { status: 200, responseBody: JSON.stringify({ candidates: [{ content: { parts: [{ text: JSON.stringify(edge) }] } }] }) })
  const input = { requests: [await request()], responses: [positive], expected, receipt }
  assert.equal(classifyG2Evidence(input).classification, 'PASS')
  assert.notEqual(classifyG2Evidence({ ...input, receipt: { ...receipt, provenance: 'SDK_REPORTED' } }).classification, 'PASS')
  assert.notEqual(classifyG2Evidence({ ...input, receipt: { ...receipt, validatedEdge: { ...edge, target: 'COMPANY_999' } } }).classification, 'PASS')
})
test('mock-shaped observations cannot become live capture evidence by changing the classifier mode', async () => {
  const result = classifyT7Evidence({ mode: 'LIVE', requests: [await request()], responses: [await response()], expected })
  assert.equal(result.liveEvidence, false); assert.notEqual(result.classification, 'PASS')
})
test('synthetic live-shaped observations cannot pass over an insecure or unexpected endpoint', async () => {
  const req = await request({ mode: 'LIVE', captureSource: 'CDP', url: url.replace('127.0.0.1:1234', 'firebasevertexai.googleapis.com'), headerObservationSource: 'CDP_NETWORK_EXTRA_INFO' })
  const res = await response('Firebase App Check rejected.', { mode: 'LIVE', captureSource: 'CDP' })
  assert.notEqual(classifyT7Evidence({ mode: 'LIVE', requests: [req], responses: [res], expected }).classification, 'PASS')
})
test('a hostile receipt is reduced to safe enums, hashes and pseudonymous IDs', async () => {
  const result = classifyG2Evidence({ requests: [await request()], responses: [await response()], expected,
    receipt: { payloadHash: 'Alice Alder', responseValidation: 'Alice Alder', provenance: 'Alice Alder', inferenceSource: 'Alice Alder', validatedEdge: { ...edge, source: 'Alice Alder' } } })
  assert.equal(JSON.stringify(result.receipt).includes('Alice Alder'), false)
  assert.equal(result.receipt.validatedEdge, null)
})
test('error status and diagnostics cannot retain arbitrary response fields or original labels', async () => {
  const result = await response('Alice Alder cannot attest.', { sensitiveItems: ['Alice Alder'], responseBody: JSON.stringify({ error: { status: 'Alice Alder', message: 'Alice Alder cannot attest.' } }) })
  assert.equal(JSON.stringify(result).includes('Alice Alder'), false)
})
test('receipt exports only a validated pseudonymous tuple, never explanation or original labels', () => {
  const exported = buildEvidenceReceipt({ receipt: { ...receipt, answer: { ...edge, explanation: 'Not retained' } }, route: 'CLOUD', appCheck: { verified: true } })
  assert.deepEqual(exported.validatedEdge, edge)
  assert.equal(exported.appCheck.networkHeaderObserved, false)
  assert.equal(JSON.stringify(exported).includes('Not retained'), false)
  assert.equal(exported.fieldProvenance.validatedEdge, 'MOCK')
})
test('receipt refuses unvalidated, original-label, self-edge and coercible-object tuples', () => {
  for (const change of [{ responseValidation: 'NOT_CHECKED', answer: edge }, { answer: { ...edge, source: 'Alice Alder' } },
    { answer: { ...edge, target: edge.source } }, { answer: { ...edge, source: { toString: () => 'PERSON_001', privateName: 'Alice Alder' } } }]) {
    assert.equal(buildEvidenceReceipt({ receipt: { ...receipt, ...change }, route: 'CLOUD' }).validatedEdge, null)
  }
})
test('App Check verification alone is not network header observation', () => {
  for (const appCheck of [{ verified: true }, { verified: true, networkHeaderObserved: true }]) {
    assert.equal(buildEvidenceReceipt({ receipt, route: 'CLOUD', appCheck }).appCheck.networkHeaderObserved, false)
  }
  const result = buildEvidenceReceipt({ receipt, route: 'CLOUD', appCheck: { networkHeaderObserved: true, networkHeaderSource: 'MOCK_HTTP_RECEIVER' } })
  assert.equal(result.appCheck.networkHeaderObserved, true)
  assert.equal(result.appCheck.networkHeaderSource, 'MOCK_HTTP_RECEIVER')
})


test('correlated App Check rejection cannot pass for an unapproved or undefined model', async () => {
 for (const input of [
  { req: await request({ url: url.replace('gemini-3.5-flash-lite', 'gemini-unapproved') }), expected },
  { req: await request(), expected: { ...expected, model: undefined } },
 ]) {
  const result = classifyT7Evidence({ requests: [input.req], responses: [await response()], expected: input.expected })
  assert.equal(result.classification, 'BLOCKED'); assert.equal(result.criteria.expectedModelMatches, false)
 }
})


test('a hand-mutated removed flag cannot bypass complete header-removal provenance', async () => {
 for (const change of [{appCheckHeaderRemovalRequested:false},{headerRemovalAcknowledged:false},{appCheckHeaderPresentAfter:null},{appCheckHeaderPresentAfter:true},{headerObservationSource:null},{headerObservationSource:'CDP_EXTRA_INFO'}]) {
  const req = {...await request(), ...change, appCheckHeaderRemoved:true}
  assert.equal(classifyT7Evidence({requests:[req],responses:[await response()],expected}).classification,'BLOCKED')
 }
})
test('live removal requires the exact CDP network-extra-info provenance vocabulary', async () => {
 const req=await request({url:'https://firebasevertexai.googleapis.com/v1beta/projects/synthetic/models/gemini-3.5-flash-lite:generateContent',mode:'LIVE',captureSource:'CDP',headerObservationSource:'CDP_NETWORK_EXTRA_INFO'})
 const res=await response(undefined,{mode:'LIVE',captureSource:'CDP'})
 assert.equal(classifyT7Evidence({requests:[req],responses:[res],expected,mode:'LIVE'}).classification,'PASS')
 assert.equal(classifyT7Evidence({requests:[{...req,headerObservationSource:'CDP_EXTRA_INFO'}],responses:[res],expected,mode:'LIVE'}).classification,'BLOCKED')
})
