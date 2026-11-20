import assert from 'node:assert/strict'
import test from 'node:test'
import { sanitizeAuditError } from '../src/audit-sanitizer.js'

test('redacts PII, secrets, and known payload values from audit errors', () => {
  const error = new Error(
    'Call +1-202-555-0147 or email alice@example.com with key AIzaSyA1234567890abcdefghijklmnop and Bearer abc.def.ghi',
  )
  error.code = 'PROVIDER_ERROR'

  const sanitized = sanitizeAuditError(error, {
    sensitiveItems: ['Alice Alder'],
    payload: '{"person":"Alice Alder"}',
  })

  assert.match(sanitized, /^PROVIDER_ERROR: /)
  assert.equal(sanitized.includes('+1-202-555-0147'), false)
  assert.equal(sanitized.includes('alice@example.com'), false)
  assert.equal(sanitized.includes('AIzaSyA1234567890abcdefghijklmnop'), false)
  assert.equal(sanitized.includes('abc.def.ghi'), false)
  assert.match(sanitized, /\[REDACTED_PHONE\]/)
  assert.match(sanitized, /\[REDACTED_EMAIL\]/)
  assert.match(sanitized, /\[REDACTED_SECRET\]/)
})

test('redacts raw known values and encoded variants', () => {
  const sensitive = 'Alice Alder'
  const error = new Error(`raw=${sensitive}; base64=${Buffer.from(sensitive).toString('base64')}`)
  const sanitized = sanitizeAuditError(error, { sensitiveItems: [sensitive] })

  assert.equal(sanitized.includes(sensitive), false)
  assert.equal(sanitized.includes(Buffer.from(sensitive).toString('base64')), false)
  assert.match(sanitized, /\[REDACTED_SENSITIVE\]/)
})

test('normalizes unsafe error codes and truncates long messages', () => {
  const error = new Error('x'.repeat(1_000))
  error.code = 'bad code!'

  const sanitized = sanitizeAuditError(error, { maxLength: 80 })
  assert.match(sanitized, /^EGRESS_FAILED: /)
  assert.equal(sanitized.length <= 80, true)
  assert.match(sanitized, /\[truncated\]$/)
})

test('never returns an empty audit message', () => {
  assert.equal(sanitizeAuditError(null), 'EGRESS_FAILED: No error detail was retained.')
})
