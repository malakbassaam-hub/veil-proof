export const SYNTHETIC_GRAPH_REQUEST = Object.freeze({
  nodes: [
    { id: 'PERSON_001', type: 'PERSON' },
    { id: 'PERSON_002', type: 'PERSON' },
    { id: 'PERSON_003', type: 'PERSON' },
    { id: 'PERSON_004', type: 'PERSON' },
    { id: 'COMPANY_001', type: 'COMPANY' },
    { id: 'COMPANY_002', type: 'COMPANY' },
  ],
  relationships: [
    { source: 'PERSON_001', relationship: 'FOUNDED', target: 'COMPANY_001' },
    { source: 'PERSON_002', relationship: 'INTRODUCED', target: 'PERSON_003' },
    { source: 'COMPANY_001', relationship: 'PAID', target: 'COMPANY_002' },
    { source: 'PERSON_004', relationship: 'CFO_OF', target: 'COMPANY_001' },
  ],
  question: 'Which company was founded by PERSON_001? Return the matching edge only.',
})

export function createSyntheticGraphPayload() {
  return JSON.stringify(SYNTHETIC_GRAPH_REQUEST)
}

export function isSyntheticGraphPayloadSafe(payload) {
  return (
    typeof payload === 'string' &&
    payload === createSyntheticGraphPayload() &&
    !payload.includes('localMapping') &&
    !payload.includes('Ada Example') &&
    !payload.includes('ada@example.test') &&
    !payload.includes('+1-202-555-0147')
  )
}

export async function sendApprovedSyntheticGraphPayload({ approved, payload, send }) {
  if (approved !== true) throw new Error('Explicit approval is required before sending.')
  if (typeof send !== 'function') throw new Error('A cloud sender is required.')
  if (!isSyntheticGraphPayloadSafe(payload)) {
    throw new Error('The outgoing graph does not match the verified synthetic payload.')
  }
  return send(payload)
}

export function validateSyntheticGraphAnswer(answer) {
  const expected = SYNTHETIC_GRAPH_REQUEST.relationships[0]
  if (
    !answer ||
    typeof answer !== 'object' ||
    answer.source !== expected.source ||
    answer.relationship !== expected.relationship ||
    answer.target !== expected.target
  ) {
    throw new Error('The model answer is not grounded in the supplied graph edge.')
  }
  return answer
}
