import assert from 'node:assert/strict'
import test from 'node:test'
import { nanoTextOptions, requireReadyNano, stopNanoBatch } from '../src/nano-readiness.js'

test('Nano preflight requests exactly English text, with isolated option objects', async () => {
  const a = nanoTextOptions(); a.expectedInputs.push({type:'image'})
  await requireReadyNano({ availability: async opts => {assert.deepEqual(opts, {expectedInputs:[{type:'text',languages:['en']}],expectedOutputs:[{type:'text',languages:['en']}]});return 'available'} })
})
for (const state of ['downloadable','downloading','unavailable',undefined,'unknown']) {
  test(`Nano ${state} never initializes or generates (simulated readiness)`, async () => {
    let calls = 0
    const api = { availability: async () => state, create: () => {calls++;throw Error('must not run')} }
    await assert.rejects(requireReadyNano(api), { code: state === 'unavailable' ? 'NANO_UNAVAILABLE' : ['downloadable','downloading'].includes(state) ? 'NANO_DOWNLOAD_REQUIRES_APPROVAL' : 'NANO_READINESS_UNVERIFIED' })
    assert.equal(calls, 0)
  })
}
test('missing API and hanging availability are distinct, bounded failures', async () => {
  await assert.rejects(requireReadyNano({}), {code:'NANO_API_MISSING'})
  await assert.rejects(requireReadyNano({availability:()=>new Promise(()=>{})}, 8), {code:'NANO_READINESS_TIMEOUT'})
})
test('model/session failure stops Nano repetitions; quality failure can remain a scored attempt', () => {
  for (const error of [Object.assign(Error(),{name:'InvalidStateError'}),Object.assign(Error(),{code:'AI/api-not-enabled'}),Error('kErrorUnknown')]) assert.equal(stopNanoBatch(error),true)
  assert.equal(stopNanoBatch(Error('grounded edge mismatch')),false)
})
