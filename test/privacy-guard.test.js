import assert from 'node:assert/strict'
import test from 'node:test'
import {
  assertPayloadClean,
  computePayloadHash,
  inspectSensitiveContent,
  MAX_INPUT_LENGTH,
  PrivacyGuardError,
  PrivacyLeakError,
  redactSensitiveContent,
  validateInputString,
} from '../src/privacy-guard.js'

test('detects all supported PII categories with deterministic rules', () => {
  const sample = [
    'Direct email: alice.test@example.com',
    'Obfuscated email: bob [at] cedar-labs [dot] com',
    'Parenthesized email: charlie(at)example.org',
    'US Phone: +1-202-555-0147',
    'Paren Phone: (415) 555-0199',
    'SSN: 123-45-6789',
    // Valid Visa starting 4 with valid Luhn checksum
    'Card: 4532-0150-1234-5671',
    'API Key: AIzaSyD9x8w7v6u5t4s3r2q1p0o9n8m7l6k5j4i',
    'Bearer: Bearer ya29.a0AfH6SMCx123456789',
    'UUID: 123e4567-e89b-12d3-a456-426614174000',
  ].join('\n')

  const inspection = inspectSensitiveContent(sample)
  assert.equal(inspection.containsSensitiveData, true)

  const types = new Set(inspection.findings.map((f) => f.type))
  assert.ok(types.has('EMAIL'))
  assert.ok(types.has('PHONE'))
  assert.ok(types.has('SSN'))
  assert.ok(types.has('CREDIT_CARD'))
  assert.ok(types.has('SECRET'))
})

test('fails closed on invalid, oversized, or malicious inputs', () => {
  // Invalid types
  for (const invalid of [null, undefined, 12345, {}, [], true, Symbol('bad')]) {
    assert.throws(
      () => validateInputString(invalid),
      (err) => err instanceof PrivacyGuardError && err.code === 'INVALID_INPUT_TYPE',
    )
  }

  // Oversized input
  const oversized = 'A'.repeat(MAX_INPUT_LENGTH + 1)
  assert.throws(
    () => validateInputString(oversized),
    (err) => err instanceof PrivacyGuardError && err.code === 'INPUT_LENGTH_EXCEEDED',
  )

  // Null byte injection
  assert.throws(
    () => validateInputString('Safe prefix\0malicious_leak'),
    (err) => err instanceof PrivacyGuardError && err.code === 'NULL_BYTE_DETECTED',
  )
})

test('redacts sensitive content into deterministic, allowlisted placeholders', () => {
  const raw = 'Contact Ada at ada@example.test or (202) 555-0147. Key: AIzaSyA1B2C3D4E5F6G7H8I9J0K1L2M3N4O5P6Q.'
  const { redactedText, findings } = redactSensitiveContent(raw)

  assert.doesNotMatch(redactedText, /ada@example\.test/)
  assert.doesNotMatch(redactedText, /\(202\) 555-0147/)
  assert.doesNotMatch(redactedText, /AIzaSy/)
  assert.match(redactedText, /\[REDACTED_EMAIL\]/)
  assert.match(redactedText, /\[REDACTED_PHONE\]/)
  assert.match(redactedText, /\[REDACTED_SECRET\]/)
  assert.equal(findings.length, 3)
})

test('prevents raw sensitive data leaks across adversarial encodings', () => {
  const cleanPayload = '{"query":"Summarize company founded by PERSON_001"}'
  const sensitiveIdentifier = 'ProjectStarlightSecret'
  const sensitiveToken = 'InternalConfidentialCode'

  // Clean payload passes
  assert.equal(assertPayloadClean(cleanPayload, [sensitiveIdentifier, sensitiveToken]), true)

  // 0. General unredacted pattern leak (e.g. email)
  assert.throws(
    () => assertPayloadClean(`${cleanPayload} test@leaked-address.org`),
    (err) => err instanceof PrivacyLeakError && err.code === 'UNREDACTED_SENSITIVE_CONTENT',
  )

  // 1. Raw exact leak
  assert.throws(
    () => assertPayloadClean(`${cleanPayload} ${sensitiveIdentifier}`, [sensitiveIdentifier]),
    (err) => err instanceof PrivacyLeakError && err.code === 'RAW_SENSITIVE_DATA_LEAK',
  )

  // 2. Case-folded leak
  assert.throws(
    () => assertPayloadClean(`${cleanPayload} projectstarlightsecret`, [sensitiveIdentifier]),
    (err) => err instanceof PrivacyLeakError && err.code === 'CASE_INSENSITIVE_DATA_LEAK',
  )

  // 3. URL-encoded leak
  const urlEncoded = encodeURIComponent('Project Starlight Secret!')
  assert.throws(
    () => assertPayloadClean(`${cleanPayload} ${urlEncoded}`, ['Project Starlight Secret!']),
    (err) => err instanceof PrivacyLeakError && err.code === 'URL_ENCODED_DATA_LEAK',
  )

  // 4. Base64-encoded leak
  const b64 = Buffer.from(sensitiveToken).toString('base64')
  assert.throws(
    () => assertPayloadClean(`${cleanPayload} ${b64}`, [sensitiveToken]),
    (err) => err instanceof PrivacyLeakError && err.code === 'BASE64_ENCODED_DATA_LEAK',
  )

  // 5. Hex-encoded leak
  const hex = Buffer.from(sensitiveToken).toString('hex')
  assert.throws(
    () => assertPayloadClean(`${cleanPayload} ${hex}`, [sensitiveToken]),
    (err) => err instanceof PrivacyLeakError && err.code === 'HEX_ENCODED_DATA_LEAK',
  )
})

test('blocks encoded, split, and zero-width variants across 200 synthetic documents', () => {
  const expectedCodes = {
    raw: 'RAW_SENSITIVE_DATA_LEAK',
    lower: 'CASE_INSENSITIVE_DATA_LEAK',
    url: 'URL_ENCODED_DATA_LEAK',
    base64: 'BASE64_ENCODED_DATA_LEAK',
    hex: 'HEX_ENCODED_DATA_LEAK',
    split: 'SPLIT_DATA_LEAK',
    zeroWidth: 'ZERO_WIDTH_DATA_LEAK',
  }

  for (let index = 1; index <= 200; index += 1) {
    const identifier = `Document Person ${index}`
    const payload = `{"node":"PERSON_${String(index).padStart(3, '0')}"`
    const variants = {
      raw: identifier,
      lower: identifier.toLowerCase(),
      url: encodeURIComponent(identifier),
      base64: Buffer.from(identifier).toString('base64'),
      hex: Buffer.from(identifier).toString('hex'),
      split: identifier.split('').join(' '),
      zeroWidth: identifier.split('').join('\u200B'),
    }

    for (const [variantName, variant] of Object.entries(variants)) {
      assert.throws(
        () => assertPayloadClean(`${payload},"note":"${variant}"}`, [identifier]),
        (error) =>
          error instanceof PrivacyLeakError &&
          error.code === expectedCodes[variantName],
        `Expected ${expectedCodes[variantName]} for ${variantName} in document ${index}`,
      )
    }
    const compactIdentifier = `CanarySecret${index}`
    for (const separator of [' ', '\t', '\u200B', ' \u200D']) {
      assert.throws(
        () => assertPayloadClean(JSON.stringify({ note: compactIdentifier.split('').join(separator) }), [compactIdentifier]),
        (error) => error instanceof PrivacyLeakError,
        `Single-token identifier with inserted whitespace/zero-width split in document ${index}`,
      )
    }
  }
})

test('computes deterministic SHA-256 payload hashes', async () => {
  const payload1 = '{"nodes":[{"id":"PERSON_001"}]}'
  const payload2 = '{"nodes":[{"id":"PERSON_001"}]}'
  const payload3 = '{"nodes":[{"id":"PERSON_002"}]}'

  const hash1 = await computePayloadHash(payload1)
  const hash2 = await computePayloadHash(payload2)
  const hash3 = await computePayloadHash(payload3)

  assert.equal(hash1, hash2)
  assert.notEqual(hash1, hash3)
  assert.equal(/^[a-f0-9]{64}$/.test(hash1), true)
})
