import assert from 'node:assert/strict'
import test from 'node:test'
import { assessOsSnapshot, readOsSnapshot } from '../scripts/os-isolation-reader.mjs'

const snapshot = (statuses, defaultRoutes = []) => ({ complete: true, adapters: statuses.map((status, i) => ({ index: i + 1, status })), defaultRoutes })

test('explicit down states with no routes establish only a disconnected snapshot', () => {
  const result = assessOsSnapshot(snapshot(['Disconnected', 'Disabled', 'Down']))
  assert.equal(result.isolated, true)
  assert.equal(result.state, 'DISCONNECTED_SNAPSHOT')
  assert.equal(result.scope, 'READ_ONLY_ADAPTER_AND_DEFAULT_ROUTE_SNAPSHOT')
  assert.equal('inferenceSource' in result, false)
})
test('an Up virtual adapter still prevents an isolation claim without default routes', () => {
  assert.equal(assessOsSnapshot(snapshot(['Disconnected', 'Up'])).isolated, false)
})
test('either IPv4 or IPv6 default route prevents an isolation claim', () => {
  for (const prefix of ['0.0.0.0/0', '::/0']) assert.equal(assessOsSnapshot(snapshot(['Down'], [{ index: 1, prefix }])).isolated, false)
})
test('unknown adapter state fails closed instead of treating not-Up as disconnected', () => {
  const result = assessOsSnapshot(snapshot(['Unknown']))
  assert.equal(result.available, true)
  assert.equal(result.isolated, false)
  assert.equal(result.state, 'UNKNOWN')
})
test('empty, incomplete and malformed snapshots cannot prove disconnection', () => {
  for (const data of [snapshot([]), { ...snapshot(['Down']), complete: false }, { ...snapshot(['Down']), adapters: [{}] }, null]) {
    const result = assessOsSnapshot(data)
    assert.equal(result.available, false)
    assert.equal(result.isolated, false)
  }
})
test('reader permits a cold start beyond the observed 12607 ms without changing networking', async () => {
  let budget
  const result = await readOsSnapshot({ execute: (_binary, _args, options, callback) => { budget = options.timeout; queueMicrotask(() => callback(null, JSON.stringify(snapshot(['Up'])))) } })
  assert.ok(budget > 12607)
  assert.equal(result.available, true)
  assert.equal(result.isolated, false)
})
test('reader failure never retains raw stdout or provider error messages', async () => {
  const result = await readOsSnapshot({ execute: (_b, _a, _o, callback) => callback({ killed: true, message: 'PRIVATE ERROR DETAIL' }, 'PRIVATE STDOUT') })
  assert.equal(result.isolated, false)
  assert.equal(result.reason, 'READER_TIMEOUT_OR_TERMINATION')
  assert.equal(JSON.stringify(result).includes('PRIVATE'), false)
})
test('unparseable reader output fails closed', async () => {
  const result = await readOsSnapshot({ execute: (_b, _a, _o, callback) => callback(null, 'not-json') })
  assert.equal(result.available, false)
  assert.equal(result.reason, 'INVALID_JSON')
})
