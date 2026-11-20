import assert from 'node:assert/strict'
import test from 'node:test'
import {
  buildDocumentPayload,
  DocumentReviewError,
  DocumentReviewSession,
  DocumentReviewState,
  MAX_DOCUMENT_INPUT_LENGTH,
  prepareDocumentPayload,
  validateDocumentInput,
} from '../src/document-review.js'

const SENSITIVE_DOCUMENT = [
  'Ada Example can be reached at ada@example.com or +1 415 555 0100.',
  'Test card: 4111 1111 1111 1111.',
  'Test key: AIzaSyA1234567890abcdefghijklmnopqrstuv.',
  'Cedar Labs was founded by Ada Example in 2021.',
].join('\n')

test('validates plain-text document boundaries and fails closed', () => {
  assert.equal(validateDocumentInput('A short document.'), 'A short document.')
  assert.throws(
    () => validateDocumentInput(null),
    (error) =>
      error instanceof DocumentReviewError && error.code === 'INVALID_DOCUMENT_TYPE',
  )
  assert.throws(
    () => validateDocumentInput('   '),
    (error) => error instanceof DocumentReviewError && error.code === 'EMPTY_DOCUMENT',
  )
  assert.throws(
    () => validateDocumentInput('a'.repeat(MAX_DOCUMENT_INPUT_LENGTH + 1)),
    (error) => error instanceof DocumentReviewError && error.code === 'DOCUMENT_TOO_LARGE',
  )
  assert.throws(
    () => validateDocumentInput('a\0b'),
    (error) => error instanceof DocumentReviewError && error.code === 'NULL_BYTE_DETECTED',
  )
})

test('inspects and redacts sensitive content without exposing raw values', () => {
  const session = new DocumentReviewSession()
  const inspection = session.inspect(SENSITIVE_DOCUMENT)

  assert.equal(inspection.hadSensitiveData, true)
  assert.equal(session.state, DocumentReviewState.INSPECTED)
  assert.match(inspection.redactedText, /\[REDACTED_EMAIL\]/)
  assert.match(inspection.redactedText, /\[REDACTED_PHONE\]/)
  assert.match(inspection.redactedText, /\[REDACTED_CARD\]/)
  assert.match(inspection.redactedText, /\[REDACTED_SECRET\]/)
  assert.doesNotMatch(inspection.redactedText, /ada@example\.com/)
  assert.doesNotMatch(inspection.redactedText, /\+1 415 555 0100/)
  assert.doesNotMatch(inspection.redactedText, /4111 1111 1111 1111/)
  assert.doesNotMatch(inspection.redactedText, /AIzaSyA1234567890abcdefghijklmnopqrstuv/)

  const types = new Set(inspection.findings.map((finding) => finding.type))
  assert.deepEqual(types, new Set(['EMAIL', 'PHONE', 'CREDIT_CARD', 'SECRET']))
})

test('builds only clean structured payloads', async () => {
  assert.throws(
    () => buildDocumentPayload('Contact ada@example.com'),
    (error) => error.code === 'UNREDACTED_SENSITIVE_CONTENT',
  )

  const prepared = await prepareDocumentPayload(
    'Cedar Labs was founded by Ada Example in 2021.',
  )
  const parsed = JSON.parse(prepared.payload)

  assert.deepEqual(Object.keys(parsed), ['task', 'version', 'document'])
  assert.equal(parsed.task, 'extract_knowledge_graph_from_redacted_document')
  assert.equal(parsed.version, 1)
  assert.equal(parsed.document, prepared.redactedText)
  assert.match(prepared.payloadHash, /^[0-9a-f]{64}$/)
})

test('binds consent to the exact prepared payload and requires boolean true approval', async () => {
  const session = new DocumentReviewSession()
  session.inspect(SENSITIVE_DOCUMENT)
  const originalFindings = session.findings

  const prepared = await session.prepareConsent()

  assert.equal(session.consentState, 'CONSENT_REQUIRED')
  assert.equal(session.payload, prepared.payload)
  assert.equal(session.payloadHash, prepared.payloadHash)
  assert.deepEqual(session.findings, originalFindings)

  await assert.rejects(
    () => session.approve(false),
    (error) => error.code === 'EXPLICIT_APPROVAL_REQUIRED',
  )
  assert.equal(session.state, DocumentReviewState.REVIEW)

  const token = await session.approve(true)
  assert.equal(token.payloadHash, prepared.payloadHash)
  assert.equal(session.state, DocumentReviewState.APPROVED)
  assert.equal(session.consentState, 'CONSENT_GRANTED')
  assert.equal(token.status, 'ACTIVE')
})

test('invalidates prepared payload and consent whenever the redacted preview changes', async () => {
  const session = new DocumentReviewSession()
  session.inspect(SENSITIVE_DOCUMENT)
  const first = await session.prepareConsent()

  session.editRedacted(`${session.redactedText}\nOne trailing edit.`)

  assert.equal(session.state, DocumentReviewState.REVIEW)
  assert.equal(session.payload, null)
  assert.equal(session.payloadHash, null)
  assert.equal(session.consentToken, null)
  assert.equal(session.consentState, 'IDLE')
  await assert.rejects(
    () => session.approve(true),
    (error) => error.code === 'CONSENT_NOT_PREPARED',
  )

  const second = await session.prepareConsent()
  assert.notEqual(second.payloadHash, first.payloadHash)
})

test('re-inspection discards stale payload and consent state', async () => {
  const session = new DocumentReviewSession()
  session.inspect(SENSITIVE_DOCUMENT)
  await session.prepareConsent()
  await session.approve(true)

  session.inspect('A different synthetic document about Harbor Studio.')

  assert.equal(session.state, DocumentReviewState.INSPECTED)
  assert.equal(session.payload, null)
  assert.equal(session.payloadHash, null)
  assert.equal(session.consentToken, null)
  assert.equal(session.consentState, 'IDLE')
})

test('marks local routing unavailable only after an exact payload is prepared', async () => {
  const session = new DocumentReviewSession()

  assert.throws(
    () => session.markLocalUnavailable(),
    (error) => error.code === 'CONSENT_NOT_PREPARED',
  )

  session.inspect('Cedar Labs was founded by Ada Example in 2021.')
  await session.prepareConsent()
  await session.approve(true)

  assert.equal(session.markLocalUnavailable(), DocumentReviewState.LOCAL_UNAVAILABLE)
  assert.equal(session.state, DocumentReviewState.LOCAL_UNAVAILABLE)
})

test('performs no network transmission before or after approval', async () => {
  const originalFetch = globalThis.fetch
  let networkCalls = 0
  globalThis.fetch = async () => {
    networkCalls += 1
    throw new Error('Unexpected network transmission.')
  }

  try {
    const session = new DocumentReviewSession()
    session.inspect(SENSITIVE_DOCUMENT)
    await session.prepareConsent()
    await session.approve(true)
    assert.equal(networkCalls, 0)
  } finally {
    globalThis.fetch = originalFetch
  }
})
