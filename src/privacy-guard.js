export const MAX_INPUT_LENGTH = 100_000

export class PrivacyGuardError extends Error {
  constructor(code, message, details = null) {
    super(message)
    this.name = 'PrivacyGuardError'
    this.code = code
    this.details = details
  }
}

export class PrivacyLeakError extends PrivacyGuardError {
  constructor(code, message, details = null) {
    super(code, message, details)
    this.name = 'PrivacyLeakError'
  }
}

// Deterministic PII / Secret detection patterns
const EMAIL_PATTERN = /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g
const OBFUSCATED_EMAIL_PATTERN = /\b[A-Za-z0-9._%+-]+\s*(?:\[at\]|\(at\)|@)\s*[A-Za-z0-9.-]+\s*(?:\[dot\]|\(dot\)|\.)\s*[A-Za-z]{2,}\b/gi
const PHONE_PATTERN = /(?:\+?\d{1,3}[\s.-]*)?\(?\d{3}\)?[\s.-]*\d{3}[\s.-]*\d{4}\b/g
const SSN_PATTERN = /\b\d{3}-\d{2}-\d{4}\b/g
const CARD_CANDIDATE_PATTERN = /\b(?:\d{4}[-\s]?){3}\d{1,7}\b/g

// API keys and security secrets
const FIREBASE_API_KEY_PATTERN = /\bAIza[0-9A-Za-z_-]{20,}\b/g
const BEARER_TOKEN_PATTERN = /\bBearer\s+[A-Za-z0-9._~+/-]+=*/gi
const JWT_PATTERN = /\beyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\b/g
const UUID_PATTERN = /\b[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\b/gi
const LABELED_SECRET_PATTERN = /\b(?:api[_-]?key|secret|password|auth[_-]?token|access[_-]?token|debug[_-]?token)\s*[:=]\s*["']?[A-Za-z0-9._~+/-]{8,}["']?/gi
const ZERO_WIDTH_PATTERN = /[\u00AD\u061C\u180E\u200B-\u200F\u202A-\u202E\u2060-\u2064\uFEFF]/g

function normalizeForLeakCheck(value) {
  return value.normalize('NFKC').replace(ZERO_WIDTH_PATTERN, '')
}

function compactForLeakCheck(value) {
  return value.replace(/\s+/g, '')
}

function luhnCheck(numStr) {
  const sanitized = numStr.replace(/\D/g, '')
  if (sanitized.length < 13 || sanitized.length > 19) return false
  let sum = 0
  let shouldDouble = false
  for (let i = sanitized.length - 1; i >= 0; i -= 1) {
    let digit = Number.parseInt(sanitized.charAt(i), 10)
    if (shouldDouble) {
      digit *= 2
      if (digit > 9) digit -= 9
    }
    sum += digit
    shouldDouble = !shouldDouble
  }
  return sum % 10 === 0
}

export function validateInputString(input) {
  if (typeof input !== 'string') {
    throw new PrivacyGuardError(
      'INVALID_INPUT_TYPE',
      `Input must be a string; received ${input === null ? 'null' : typeof input}.`,
    )
  }
  if (input.length > MAX_INPUT_LENGTH) {
    throw new PrivacyGuardError(
      'INPUT_LENGTH_EXCEEDED',
      `Input length (${input.length}) exceeds maximum allowable length of ${MAX_INPUT_LENGTH}.`,
    )
  }
  if (input.includes('\0')) {
    throw new PrivacyGuardError(
      'NULL_BYTE_DETECTED',
      'Input contains malicious null bytes.',
    )
  }
  return input
}

export function inspectSensitiveContent(input) {
  const text = validateInputString(input)
  const normalizedText = normalizeForLeakCheck(text)
  const findings = []

  const emails = [
    ...(normalizedText.match(EMAIL_PATTERN) ?? []),
    ...(normalizedText.match(OBFUSCATED_EMAIL_PATTERN) ?? []),
  ]
  if (emails.length > 0) {
    findings.push({ type: 'EMAIL', count: emails.length })
  }

  const phones = normalizedText.match(PHONE_PATTERN) ?? []
  if (phones.length > 0) {
    findings.push({ type: 'PHONE', count: phones.length })
  }

  const ssns = normalizedText.match(SSN_PATTERN) ?? []
  if (ssns.length > 0) {
    findings.push({ type: 'SSN', count: ssns.length })
  }

  const cardCandidates = normalizedText.match(CARD_CANDIDATE_PATTERN) ?? []
  const validCards = cardCandidates.filter(luhnCheck)
  if (validCards.length > 0) {
    findings.push({ type: 'CREDIT_CARD', count: validCards.length })
  }

  const secrets = [
    ...(normalizedText.match(FIREBASE_API_KEY_PATTERN) ?? []),
    ...(normalizedText.match(BEARER_TOKEN_PATTERN) ?? []),
    ...(normalizedText.match(JWT_PATTERN) ?? []),
    ...(normalizedText.match(UUID_PATTERN) ?? []),
    ...(normalizedText.match(LABELED_SECRET_PATTERN) ?? []),
  ]
  if (secrets.length > 0) {
    findings.push({ type: 'SECRET', count: secrets.length })
  }

  return {
    containsSensitiveData: findings.length > 0,
    findings,
  }
}

export function redactSensitiveContent(input) {
  const text = validateInputString(input)
  const inspection = inspectSensitiveContent(text)

  let redacted = normalizeForLeakCheck(text)

  // Redact secrets first
  redacted = redacted
    .replace(FIREBASE_API_KEY_PATTERN, '[REDACTED_SECRET]')
    .replace(BEARER_TOKEN_PATTERN, 'Bearer [REDACTED_SECRET]')
    .replace(JWT_PATTERN, '[REDACTED_SECRET]')
    .replace(UUID_PATTERN, '[REDACTED_SECRET]')
    .replace(LABELED_SECRET_PATTERN, '[REDACTED_SECRET]')

  // Redact financial / national identifiers
  const cardCandidates = redacted.match(CARD_CANDIDATE_PATTERN) ?? []
  for (const card of cardCandidates) {
    if (luhnCheck(card)) {
      redacted = redacted.replaceAll(card, '[REDACTED_CARD]')
    }
  }
  redacted = redacted.replace(SSN_PATTERN, '[REDACTED_SSN]')

  // Redact PII
  redacted = redacted
    .replace(EMAIL_PATTERN, '[REDACTED_EMAIL]')
    .replace(OBFUSCATED_EMAIL_PATTERN, '[REDACTED_EMAIL]')
    .replace(PHONE_PATTERN, '[REDACTED_PHONE]')

  return {
    redactedText: redacted,
    findings: inspection.findings,
  }
}

function toBase64(str) {
  if (typeof Buffer !== 'undefined') {
    return Buffer.from(str).toString('base64')
  }
  const bytes = new TextEncoder().encode(str)
  let binary = ''
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i])
  }
  return btoa(binary)
}

function toHex(str) {
  if (typeof Buffer !== 'undefined') {
    return Buffer.from(str).toString('hex')
  }
  const bytes = new TextEncoder().encode(str)
  let hex = ''
  for (let i = 0; i < bytes.length; i += 1) {
    hex += bytes[i].toString(16).padStart(2, '0')
  }
  return hex
}

export function assertPayloadClean(payload, sensitiveItems = []) {
  const text = validateInputString(payload)
  // JSON escapes (including \\t and \\u200b) are recoverable by the receiver.
  // Inspect decoded strings too, while hashing/sending the original exact bytes.
  let scanText = text
  try {
    const pending = [JSON.parse(text)]
    const strings = []
    while (pending.length) {
      const value = pending.pop()
      if (typeof value === 'string') strings.push(value)
      else if (value && typeof value === 'object') {
        for (const [key, entry] of Object.entries(value)) pending.push(key, entry)
      }
    }
    scanText += `\n${strings.join('\n')}`
  } catch {
    // Non-JSON prompts still receive the exact-string checks below.
  }

  // Fail closed if payload contains any unredacted sensitive patterns
  const inspection = inspectSensitiveContent(scanText)
  if (inspection.containsSensitiveData) {
    throw new PrivacyLeakError(
      'UNREDACTED_SENSITIVE_CONTENT',
      `Payload failed privacy guard check: contains ${inspection.findings.map((f) => f.type).join(', ')}.`,
      inspection.findings,
    )
  }

  // Adversarial leak check against known raw sensitive identifiers
  const normalizedPayload = normalizeForLeakCheck(scanText)
  const canonicalPayload = normalizedPayload.toLowerCase()
  const compactCanonicalPayload = compactForLeakCheck(canonicalPayload)
  const compactOriginalPayload = compactForLeakCheck(normalizedPayload)
  const hasZeroWidth = normalizedPayload !== scanText.normalize('NFKC')

  for (const rawItem of sensitiveItems) {
    if (typeof rawItem !== 'string' || rawItem.trim().length === 0) continue
    const item = rawItem.trim()

    // 1. Exact raw match
    if (text.includes(item)) {
      throw new PrivacyLeakError(
        'RAW_SENSITIVE_DATA_LEAK',
        'Payload contains raw unredacted sensitive item.',
      )
    }

    const canonicalItem = normalizeForLeakCheck(item).toLowerCase()
    const compactItem = compactForLeakCheck(canonicalItem)

    // 2. Zero-width character split
    if (hasZeroWidth && normalizedPayload.toLowerCase().includes(canonicalItem)) {
      throw new PrivacyLeakError(
        'ZERO_WIDTH_DATA_LEAK',
        'Payload contains a zero-width split sensitive item.',
      )
    }

    // 3. Case-folded match
    if (canonicalPayload.includes(canonicalItem)) {
      throw new PrivacyLeakError(
        'CASE_INSENSITIVE_DATA_LEAK',
        'Payload contains case-variant of sensitive item.',
      )
    }

    // 4. Whitespace-split match
    if (compactItem && compactCanonicalPayload.includes(compactItem)) {
      throw new PrivacyLeakError(
        'SPLIT_DATA_LEAK',
        'Payload contains a whitespace-split sensitive item.',
      )
    }

    // 5. URL-encoded match
    const urlEncoded = encodeURIComponent(item).toLowerCase()
    if (
      (urlEncoded !== item.toLowerCase() && canonicalPayload.includes(urlEncoded)) ||
      (urlEncoded !== item.toLowerCase() && compactCanonicalPayload.includes(compactForLeakCheck(urlEncoded)))
    ) {
      throw new PrivacyLeakError(
        'URL_ENCODED_DATA_LEAK',
        'Payload contains URL-encoded sensitive item.',
      )
    }

    // 6. Base64 encoded match (minimum 4 characters)
    if (item.length >= 4) {
      const b64 = toBase64(item)
      if (normalizedPayload.includes(b64) || compactOriginalPayload.includes(b64)) {
        throw new PrivacyLeakError(
          'BASE64_ENCODED_DATA_LEAK',
          'Payload contains base64-encoded sensitive item.',
        )
      }
    }

    // 7. Hex encoded match (minimum 4 characters)
    if (item.length >= 4) {
      const hex = toHex(item)
      if (canonicalPayload.includes(hex) || compactCanonicalPayload.includes(hex)) {
        throw new PrivacyLeakError(
          'HEX_ENCODED_DATA_LEAK',
          'Payload contains hex-encoded sensitive item.',
        )
      }
    }
  }

  return true
}

export async function computePayloadHash(payload) {
  const text = validateInputString(payload)
  const subtle = globalThis.crypto?.subtle
  if (!subtle || typeof subtle.digest !== 'function') {
    throw new PrivacyGuardError(
      'CRYPTO_UNAVAILABLE',
      'Standard Web Cryptography API (crypto.subtle) is required for real SHA-256 payload hashing.',
    )
  }
  const encoded = new TextEncoder().encode(text)
  const digestBuffer = await subtle.digest('SHA-256', encoded)
  return Array.from(new Uint8Array(digestBuffer))
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('')
}
