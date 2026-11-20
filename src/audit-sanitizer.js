const MAX_AUDIT_ERROR_LENGTH = 360

const EMAIL_PATTERN = /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g
const PHONE_PATTERN = /(?:\+?\d{1,3}[\s.-]*)?\(?\d{3}\)?[\s.-]*\d{3}[\s.-]*\d{4}\b/g
const FIREBASE_API_KEY_PATTERN = /\bAIza[0-9A-Za-z_-]{20,}\b/g
const BEARER_PATTERN = /\bBearer\s+[A-Za-z0-9._~+/-]+=*/gi
const JWT_PATTERN = /\beyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\b/g
const LABELED_SECRET_PATTERN = /\b(?:api[_-]?key|secret|password|auth[_-]?token|access[_-]?token|debug[_-]?token)\s*[:=]\s*["']?[A-Za-z0-9._~+/-]{8,}["']?/gi
const UUID_PATTERN = /\b[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\b/gi
const LONG_QUOTED_TEXT_PATTERN = /"[^"]{80,}"|'[^']{80,}'/g

function toBase64(value) {
  if (typeof Buffer !== 'undefined') return Buffer.from(value).toString('base64')
  const bytes = new TextEncoder().encode(value)
  let binary = ''
  for (const byte of bytes) binary += String.fromCharCode(byte)
  return btoa(binary)
}

function toHex(value) {
  if (typeof Buffer !== 'undefined') return Buffer.from(value).toString('hex')
  const bytes = new TextEncoder().encode(value)
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('')
}

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function redactKnownValue(text, value) {
  if (typeof value !== 'string' || !value.trim()) return text
  const variants = new Set([
    value,
    encodeURIComponent(value),
    toBase64(value),
    toHex(value),
  ])
  let redacted = text
  for (const variant of variants) {
    if (!variant) continue
    const splitPattern = Array.from(variant.normalize('NFKC').replace(/\s/g, ''))
      .map(escapeRegExp).join('\\s*')
    redacted = redacted.replace(new RegExp(splitPattern, 'gi'), '[REDACTED_SENSITIVE]')
  }
  return redacted
}

function normalizeCode(code) {
  const value = typeof code === 'string' ? code.trim().toUpperCase() : ''
  return /^[A-Z0-9_]{1,80}$/.test(value) ? value : 'EGRESS_FAILED'
}

export function sanitizeAuditError(
  error,
  { sensitiveItems = [], payload = null, maxLength = MAX_AUDIT_ERROR_LENGTH } = {},
) {
  const rawCode = normalizeCode(error?.code)
  const code = sensitiveItems.some((item) => typeof item === 'string' && item && rawCode.includes(item.toUpperCase()))
    ? 'EGRESS_FAILED' : rawCode
  let message =
    typeof error === 'string'
      ? error
      : typeof error?.message === 'string'
        ? error.message
        : ''
  message = message.normalize('NFKC').replace(/[\u00AD\u061C\u180E\u200B-\u200F\u202A-\u202E\u2060-\u2064\uFEFF]/g, '')

  for (const item of sensitiveItems) {
    message = redactKnownValue(message, item)
  }
  if (typeof payload === 'string') {
    message = redactKnownValue(message, payload)
  }

  message = message
    .replace(EMAIL_PATTERN, '[REDACTED_EMAIL]')
    .replace(FIREBASE_API_KEY_PATTERN, '[REDACTED_SECRET]')
    .replace(BEARER_PATTERN, 'Bearer [REDACTED_SECRET]')
    .replace(JWT_PATTERN, '[REDACTED_SECRET]')
    .replace(LABELED_SECRET_PATTERN, '[REDACTED_SECRET]')
    .replace(UUID_PATTERN, '[REDACTED_TOKEN]')
    .replace(PHONE_PATTERN, '[REDACTED_PHONE]')
    .replace(LONG_QUOTED_TEXT_PATTERN, '[REDACTED_TEXT]')
    .replace(/\s+/g, ' ')
    .trim()

  if (!message) message = 'No error detail was retained.'
  const prefix = `${code}: `
  const available = Math.max(0, maxLength - prefix.length)
  if (message.length > available) {
    const suffix = '…[truncated]'
    message = `${message.slice(0, Math.max(0, available - suffix.length))}${suffix}`
  }

  return `${prefix}${message}`.slice(0, maxLength)
}
