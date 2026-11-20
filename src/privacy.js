export const SYNTHETIC_NOTE =
  'Demo contact: Ada Example (ada@example.test), phone +1-202-555-0147, asked for a reminder about the sample appointment.'

const EMAIL_PATTERN = /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi
const PHONE_PATTERN = /\+?1?[\s().-]*\(?\d{3}\)?[\s.-]*\d{3}[\s.-]*\d{4}\b/g

export function redactSyntheticData(note = SYNTHETIC_NOTE) {
  const emails = note.match(EMAIL_PATTERN) ?? []
  const phones = note.match(PHONE_PATTERN) ?? []
  const redacted = note
    .replace(EMAIL_PATTERN, '[REDACTED_EMAIL]')
    .replace(PHONE_PATTERN, '[REDACTED_PHONE]')

  return { redacted, emailCount: emails.length, phoneCount: phones.length, emails, phones }
}

export function createSyntheticPayload(note = SYNTHETIC_NOTE) {
  const { redacted } = redactSyntheticData(note)
  return `Summarize this synthetic contact note in one short sentence: ${redacted}`
}

export function isSyntheticPayloadSafe(note, payload) {
  const { redacted, emailCount, phoneCount, emails, phones } = redactSyntheticData(note)
  return (
    note === SYNTHETIC_NOTE &&
    emailCount === 1 &&
    phoneCount === 1 &&
    payload === `Summarize this synthetic contact note in one short sentence: ${redacted}` &&
    emails.every((email) => !payload.includes(email)) &&
    phones.every((phone) => !payload.includes(phone)) &&
    payload.includes('[REDACTED_EMAIL]') &&
    payload.includes('[REDACTED_PHONE]')
  )
}

export async function sendApprovedSyntheticPayload({ approved, note, payload, send }) {
  if (approved !== true) throw new Error('Explicit approval is required before sending.')
  if (typeof send !== 'function') throw new Error('A cloud sender is required.')
  if (!isSyntheticPayloadSafe(note, payload)) {
    throw new Error('The outgoing payload does not match the verified redacted synthetic payload.')
  }
  return send(payload)
}
