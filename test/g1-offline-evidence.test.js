import assert from 'node:assert/strict'
import test from 'node:test'
import { classifyRetainedNegative, correlateNegativePost } from '../scripts/g1-offline-evidence.js'

test('offline replay reproduces the old first-response capture defect without a network call', () => {
  const ids = new Set()
  const oldResponses = []
  const options = { requestId: 'preflight-1', status: 200, contentType: 'text/html' }
  // The historical collector accepted any matching URL while the set was empty.
  if (ids.size === 0 || ids.has(options.requestId)) oldResponses.push(options)
  ids.add('post-1')
  const post = { requestId: 'post-1', status: 401, contentType: 'application/json' }
  if (ids.size === 0 || ids.has(post.requestId)) oldResponses.push(post)
  assert.equal(oldResponses[0].status, 200)
  const correlated = correlateNegativePost({
    requests: [{ requestId: 'preflight-1', method: 'OPTIONS' }, { requestId: 'post-1', method: 'POST' }],
    interceptions: [{ networkId: 'post-1', method: 'POST', removedAppCheckHeader: true }],
    responses: oldResponses,
  })
  assert.deepEqual(correlated.matches.map((item) => item.status), [401])
  assert.equal(correlated.liveVerificationPerformed, false)
})

test('same endpoint or response status alone cannot replace request ID correlation', () => {
  const result = correlateNegativePost({
    requests: [{ requestId: 'post-1', method: 'POST' }],
    interceptions: [{ networkId: 'post-1', method: 'POST', removedAppCheckHeader: true }],
    responses: [{ requestId: 'other-1', status: 401 }],
  })
  assert.deepEqual(result.matches, [])
})

test('OPTIONS and absent header-removal evidence never qualify as the negative POST', () => {
  for (const method of ['OPTIONS', 'POST']) {
    const result = correlateNegativePost({
      requests: [{ requestId: 'r1', method }],
      interceptions: [{ networkId: 'r1', method, removedAppCheckHeader: method === 'OPTIONS' }],
      responses: [{ requestId: 'r1', status: 401 }],
    })
    assert.deepEqual(result.matches, [])
  }
})

test('retained 200/false plus SDK UI 401 remains BLOCKED, not PASS or a proven successful POST', () => {
  const review = classifyRetainedNegative({
    interceptedRequestCount: 1,
    intercepted: { method: 'POST', removedAppCheckHeader: true },
    response: { status: 200, contentType: 'text/html' },
    negativeControlPassed: false,
    finalUi: { cloudResult: '[401 ] Firebase App Check token is invalid.' },
  })
  assert.equal(review.classification, 'BLOCKED_MISSING_POST_CORRELATION')
  assert.equal(review.retainedTransportStatus, 200)
  assert.equal(review.sdkUiReportedStatus, 401)
  assert.equal(review.t7PassEstablished, false)
  assert.equal(review.requestAndResponseIdsRetained, false)
})

test('even populated IDs in a summary do not manufacture live integration proof', () => {
  const review = classifyRetainedNegative({ intercepted: { networkId: 'r1' }, response: { requestId: 'r1', status: 401 } })
  assert.equal(review.classification, 'REQUIRES_FULL_EVENT_TRACE_REVIEW')
  assert.equal(review.t7PassEstablished, false)
  assert.equal(review.liveVerificationPerformed, false)
})
