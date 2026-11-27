import test from 'node:test'
import assert from 'node:assert/strict'
import { verifyAppCheckToken } from '../src/app-check-verification.js'

test('explicit App Check verification returns only a boolean, never the token', async () => {
 let calls = 0
 assert.equal(await verifyAppCheckToken(async () => { calls++; return { token: 'synthetic-not-attestation' } }), true)
 assert.equal(calls, 1)
})
test('hung token provider is bounded without retries or model work', async t => {
 t.mock.timers.enable({ apis: ['setTimeout'] }); let calls = 0
 const pending = verifyAppCheckToken(() => { calls++; return new Promise(() => {}) }, { timeoutMs: 30 })
 const rejected = assert.rejects(pending, { code: 'APP_CHECK_VERIFICATION_TIMEOUT' })
 await Promise.resolve(); t.mock.timers.tick(30); await rejected; assert.equal(calls, 1)
})
test('late token cannot turn the timed-out verification into success', async t => {
 t.mock.timers.enable({ apis: ['setTimeout'] }); let release, calls = 0
 const pending = verifyAppCheckToken(() => { calls++; return new Promise(r => { release = r }) }, { timeoutMs: 30 })
 const rejected = assert.rejects(pending, { code: 'APP_CHECK_VERIFICATION_TIMEOUT' })
 await Promise.resolve(); t.mock.timers.tick(30); await rejected
 release({ token: 'synthetic-late' }); await Promise.resolve()
 await assert.rejects(pending, { code: 'APP_CHECK_VERIFICATION_TIMEOUT' }); assert.equal(calls, 1)
})
test('empty tokens and raw provider secrets fail closed with fixed error codes', async () => {
 for (const token of [undefined, '', ' ']) await assert.rejects(verifyAppCheckToken(async () => ({ token })), { code: 'APP_CHECK_TOKEN_EMPTY' })
 await assert.rejects(verifyAppCheckToken(() => { throw Error('SYNTHETIC_PRIVATE_PROVIDER_DETAIL') }), e => e.code === 'APP_CHECK_VERIFICATION_FAILED' && !JSON.stringify(e).includes('SYNTHETIC_PRIVATE'))
})
test('completed verification clears its deadline and rejects unsafe bounds before provider invocation', async t => {
 t.mock.timers.enable({ apis: ['setTimeout'] }); let calls = 0
 await verifyAppCheckToken(async () => ({ token: 'synthetic' }), { timeoutMs: 30 }); t.mock.timers.tick(1000)
 for (const timeoutMs of [0, Infinity, 120001]) await assert.rejects(verifyAppCheckToken(() => calls++, { timeoutMs }), { code: 'APP_CHECK_INVALID_OPTIONS' })
 assert.equal(calls, 0)
})
