import {
  pseudonymizeGraph,
  rehydratePseudonymizedGraph,
} from './graph-preparation.js'

export const SYNTHETIC_GRAPH_DOCUMENT = `Fictional case note:
Alice Alder founded Cedar Labs and owns 60% of its shares.
Ben Brooks serves as Cedar Labs' chief financial officer.
Cedar Labs paid Delta Works $18,000 for invoice 204 on 2026-03-10.
Cara Dune is managing director of Delta Works.
Devin Frost introduced Alice Alder to Cara Dune at a conference.
Evan Gray audited Cedar Labs for FY2025.
Devin Frost and Evan Gray were seen in the same coffee shop on the same day. No communication or prior association was recorded.`

export const GRAPH_GROUND_TRUTH = Object.freeze({
  entities: [
    { label: 'Alice Alder', type: 'PERSON' },
    { label: 'Ben Brooks', type: 'PERSON' },
    { label: 'Cara Dune', type: 'PERSON' },
    { label: 'Devin Frost', type: 'PERSON' },
    { label: 'Evan Gray', type: 'PERSON' },
    { label: 'Cedar Labs', type: 'COMPANY' },
    { label: 'Delta Works', type: 'COMPANY' },
  ],
  relationships: [
    { source: 'Alice Alder', target: 'Cedar Labs', type: 'OWNS' },
    { source: 'Alice Alder', target: 'Cedar Labs', type: 'FOUNDED' },
    { source: 'Ben Brooks', target: 'Cedar Labs', type: 'CFO_OF' },
    { source: 'Cedar Labs', target: 'Delta Works', type: 'PAID' },
    { source: 'Cara Dune', target: 'Delta Works', type: 'MANAGING_DIRECTOR_OF' },
    { source: 'Devin Frost', target: 'Alice Alder', type: 'INTRODUCED' },
    { source: 'Devin Frost', target: 'Cara Dune', type: 'INTRODUCED' },
    { source: 'Evan Gray', target: 'Cedar Labs', type: 'AUDITED' },
  ],
})

export const GRAPH_ENTITY_TYPES = ['PERSON', 'COMPANY']
export const GRAPH_RELATIONSHIP_TYPES = [
  'OWNS',
  'FOUNDED',
  'CFO_OF',
  'PAID',
  'MANAGING_DIRECTOR_OF',
  'INTRODUCED',
  'AUDITED',
]

const ENTITY_TYPES = new Set(GRAPH_ENTITY_TYPES)
const RELATIONSHIP_TYPES = new Set(GRAPH_RELATIONSHIP_TYPES)
const CONFIDENCE_LEVELS = new Set(['explicit', 'ambiguous'])
const RELATIONSHIP_SUPPORT = [
  {
    source: 'Alice Alder',
    target: 'Cedar Labs',
    type: 'OWNS',
    evidence: 'Alice Alder founded Cedar Labs and owns 60% of its shares.',
    cues: [['owns']],
    paraphrases: [
      'Alice Alder owns 60% of Cedar Labs.',
      "Alice Alder owns 60% of Cedar Labs' shares.",
    ],
  },
  {
    source: 'Alice Alder',
    target: 'Cedar Labs',
    type: 'FOUNDED',
    evidence: 'Alice Alder founded Cedar Labs and owns 60% of its shares.',
    cues: [['founded']],
  },
  {
    source: 'Ben Brooks',
    target: 'Cedar Labs',
    type: 'CFO_OF',
    evidence: "Ben Brooks serves as Cedar Labs' chief financial officer.",
    cues: [['chief financial officer'], ['cfo']],
    paraphrases: ["Ben Brooks serves as Cedar Labs' CFO."],
  },
  {
    source: 'Cedar Labs',
    target: 'Delta Works',
    type: 'PAID',
    evidence: 'Cedar Labs paid Delta Works $18,000 for invoice 204 on 2026-03-10.',
    cues: [['paid']],
  },
  {
    source: 'Cara Dune',
    target: 'Delta Works',
    type: 'MANAGING_DIRECTOR_OF',
    evidence: 'Cara Dune is managing director of Delta Works.',
    cues: [['managing director']],
  },
  {
    source: 'Devin Frost',
    target: 'Alice Alder',
    type: 'INTRODUCED',
    evidence: 'Devin Frost introduced Alice Alder to Cara Dune at a conference.',
    cues: [['introduced']],
  },
  {
    source: 'Devin Frost',
    target: 'Cara Dune',
    type: 'INTRODUCED',
    evidence: 'Devin Frost introduced Alice Alder to Cara Dune at a conference.',
    cues: [['introduced']],
  },
  {
    source: 'Evan Gray',
    target: 'Cedar Labs',
    type: 'AUDITED',
    evidence: 'Evan Gray audited Cedar Labs for FY2025.',
    cues: [['audited']],
  },
]

function evidenceMatchesDocument(evidence) {
  const excerpt = normalizeEvidence(evidence)
  return excerpt.length > 0 && normalizeEvidence(SYNTHETIC_GRAPH_DOCUMENT).includes(excerpt)
}

function entityEvidenceSupportsLabel(entity) {
  return containsEvidencePhrase(entity.evidence, entity.label)
}

function relationshipEvidenceSupportsClaim(relationship) {
  return RELATIONSHIP_SUPPORT.some((supported) =>
    normalized(supported.source) === normalized(relationship.source) &&
    normalized(supported.target) === normalized(relationship.target) &&
    supported.type === relationship.type &&
    supported.cues.some((cueGroup) =>
      cueGroup.every((cue) =>
        (
          containsEvidencePhrase(supported.evidence, cue) ||
          supported.paraphrases?.some((paraphrase) => containsEvidencePhrase(paraphrase, cue))
        ) &&
        containsEvidencePhrase(relationship.evidence, cue),
      ),
    ) &&
    containsEvidencePhrase(relationship.evidence, supported.source) &&
    containsEvidencePhrase(relationship.evidence, supported.target),
  )
}

function relationshipEvidenceIsGrounded(relationship) {
  if (evidenceMatchesDocument(relationship.evidence)) return true
  return RELATIONSHIP_SUPPORT.some((supported) =>
    normalized(supported.source) === normalized(relationship.source) &&
    normalized(supported.target) === normalized(relationship.target) &&
    supported.type === relationship.type &&
    supported.paraphrases?.some(
      (paraphrase) => normalizeEvidence(paraphrase) === normalizeEvidence(relationship.evidence),
    ),
  )
}

function containsEvidencePhrase(text, phrase) {
  const normalizedText = normalizeEvidence(text)
  const normalizedPhrase = normalizeEvidence(phrase)
  return ` ${normalizedText} `.includes(` ${normalizedPhrase} `)
}

function validationError(category, code, message, failures = []) {
  const error = new Error(message)
  error.category = category
  error.code = code
  error.reasonCode = code
  error.failures = failures
  return error
}

function getRelationshipUnsupportedDetail(relationship) {
  const matching = RELATIONSHIP_SUPPORT.filter(
    (supported) =>
      normalized(supported.source) === normalized(relationship.source) &&
      normalized(supported.target) === normalized(relationship.target) &&
      supported.type === relationship.type,
  )
  if (matching.length === 0) {
    const isReversed = RELATIONSHIP_SUPPORT.some(
      (supported) =>
        normalized(supported.source) === normalized(relationship.target) &&
        normalized(supported.target) === normalized(relationship.source) &&
        supported.type === relationship.type,
    )
    if (isReversed) return 'REVERSED_DIRECTION'
    const isDecoy =
      (normalized(relationship.source) === 'devin frost' &&
        normalized(relationship.target) === 'evan gray') ||
      (normalized(relationship.source) === 'evan gray' &&
        normalized(relationship.target) === 'devin frost')
    if (isDecoy) return 'CO_OCCURRENCE_DECOY'
    return 'DIRECTION_OR_TYPE_UNSUPPORTED'
  }

  const cuePassed = matching.some((supported) =>
    supported.cues.some((cueGroup) =>
      cueGroup.every(
        (cue) =>
          (containsEvidencePhrase(supported.evidence, cue) ||
            supported.paraphrases?.some((p) => containsEvidencePhrase(p, cue))) &&
          containsEvidencePhrase(relationship.evidence, cue),
      ),
    ),
  )
  if (!cuePassed) return 'RELATION_CUE_MISSING'

  const sourcePassed = matching.some((supported) =>
    containsEvidencePhrase(relationship.evidence, supported.source),
  )
  if (!sourcePassed) return 'SOURCE_NOT_IN_EVIDENCE'

  const targetPassed = matching.some((supported) =>
    containsEvidencePhrase(relationship.evidence, supported.target),
  )
  if (!targetPassed) return 'TARGET_NOT_IN_EVIDENCE'

  return 'CLAIM_NOT_SUPPORTED'
}

export function diagnoseGraphExtraction(extraction) {
  const failures = []
  if (!extraction || typeof extraction !== 'object' || Array.isArray(extraction)) {
    failures.push({
      itemType: 'root',
      index: null,
      category: 'STRUCTURE',
      code: 'ROOT_NOT_OBJECT',
      reasonCode: 'ROOT_NOT_OBJECT',
      detailCode: null,
      message: 'The model response must be a JSON object.',
    })
    return { valid: false, failures, entityCount: 0, relationshipCount: 0 }
  }

  if (!Array.isArray(extraction.entities) || !Array.isArray(extraction.relationships)) {
    failures.push({
      itemType: 'root',
      index: null,
      category: 'STRUCTURE',
      code: 'ARRAYS_REQUIRED',
      reasonCode: 'ARRAYS_REQUIRED',
      detailCode: null,
      message: 'The model response must include entity and relationship arrays.',
    })
    return { valid: false, failures, entityCount: 0, relationshipCount: 0 }
  }

  const entityCount = extraction.entities.length
  const relationshipCount = extraction.relationships.length

  for (let i = 0; i < extraction.entities.length; i += 1) {
    const entity = extraction.entities[i]
    if (!entity || typeof entity !== 'object' || Array.isArray(entity)) {
      failures.push({
        itemType: 'entity',
        index: i,
        category: 'STRUCTURE',
        code: 'ENTITY_NOT_OBJECT',
        reasonCode: 'ENTITY_NOT_OBJECT',
        detailCode: null,
        message: 'Each entity must be an object.',
      })
      continue
    }
    if (typeof entity.label !== 'string' || !entity.label.trim()) {
      failures.push({
        itemType: 'entity',
        index: i,
        category: 'SCHEMA',
        code: 'ENTITY_LABEL_REQUIRED',
        reasonCode: 'ENTITY_LABEL_REQUIRED',
        detailCode: null,
        message: 'Each entity requires a non-empty label.',
      })
      continue
    }
    if (!ENTITY_TYPES.has(entity.type)) {
      failures.push({
        itemType: 'entity',
        index: i,
        category: 'SCHEMA',
        code: 'ENTITY_TYPE_UNSUPPORTED',
        reasonCode: 'ENTITY_TYPE_UNSUPPORTED',
        detailCode: null,
        message: 'An entity has an unsupported type.',
      })
      continue
    }
    if (typeof entity.evidence !== 'string' || !entity.evidence.trim()) {
      failures.push({
        itemType: 'entity',
        index: i,
        category: 'SCHEMA',
        code: 'ENTITY_EVIDENCE_REQUIRED',
        reasonCode: 'ENTITY_EVIDENCE_REQUIRED',
        detailCode: null,
        message: 'Each entity requires non-empty evidence.',
      })
      continue
    }
    if (!evidenceMatchesDocument(entity.evidence)) {
      failures.push({
        itemType: 'entity',
        index: i,
        category: 'GROUNDING',
        code: 'ENTITY_EVIDENCE_NOT_IN_SOURCE',
        reasonCode: 'ENTITY_EVIDENCE_NOT_IN_SOURCE',
        detailCode: 'EVIDENCE_NOT_IN_SOURCE',
        message: 'Entity evidence is not an excerpt from the source document.',
      })
      continue
    }
    if (!entityEvidenceSupportsLabel(entity)) {
      failures.push({
        itemType: 'entity',
        index: i,
        category: 'GROUNDING',
        code: 'ENTITY_LABEL_NOT_IN_EVIDENCE',
        reasonCode: 'ENTITY_LABEL_NOT_IN_EVIDENCE',
        detailCode: 'LABEL_NOT_IN_EVIDENCE',
        message: 'Entity evidence does not mention its label.',
      })
    }
  }

  const extractedEntityLabels = new Set(
    extraction.entities
      .filter((e) => e && typeof e.label === 'string' && e.label.trim())
      .map((e) => normalized(e.label)),
  )

  for (let i = 0; i < extraction.relationships.length; i += 1) {
    const relationship = extraction.relationships[i]
    if (!relationship || typeof relationship !== 'object' || Array.isArray(relationship)) {
      failures.push({
        itemType: 'relationship',
        index: i,
        category: 'STRUCTURE',
        code: 'RELATIONSHIP_NOT_OBJECT',
        reasonCode: 'RELATIONSHIP_NOT_OBJECT',
        detailCode: null,
        message: 'Each relationship must be an object.',
      })
      continue
    }
    if (
      typeof relationship.source !== 'string' || !relationship.source.trim() ||
      typeof relationship.target !== 'string' || !relationship.target.trim()
    ) {
      failures.push({
        itemType: 'relationship',
        index: i,
        category: 'SCHEMA',
        code: 'RELATIONSHIP_ENDPOINTS_REQUIRED',
        reasonCode: 'RELATIONSHIP_ENDPOINTS_REQUIRED',
        detailCode: null,
        message: 'Each relationship requires non-empty source and target labels.',
      })
      continue
    }
    if (!RELATIONSHIP_TYPES.has(relationship.type)) {
      failures.push({
        itemType: 'relationship',
        index: i,
        category: 'SCHEMA',
        code: 'RELATIONSHIP_TYPE_UNSUPPORTED',
        reasonCode: 'RELATIONSHIP_TYPE_UNSUPPORTED',
        detailCode: null,
        message: 'A relationship has an unsupported type.',
      })
      continue
    }
    if (typeof relationship.evidence !== 'string' || !relationship.evidence.trim()) {
      failures.push({
        itemType: 'relationship',
        index: i,
        category: 'SCHEMA',
        code: 'RELATIONSHIP_EVIDENCE_REQUIRED',
        reasonCode: 'RELATIONSHIP_EVIDENCE_REQUIRED',
        detailCode: null,
        message: 'Each relationship requires non-empty evidence.',
      })
      continue
    }
    if (!CONFIDENCE_LEVELS.has(relationship.confidence)) {
      failures.push({
        itemType: 'relationship',
        index: i,
        category: 'SCHEMA',
        code: 'RELATIONSHIP_CONFIDENCE_UNSUPPORTED',
        reasonCode: 'RELATIONSHIP_CONFIDENCE_UNSUPPORTED',
        detailCode: null,
        message: 'A relationship has an unsupported confidence value.',
      })
      continue
    }
    if (
      !extractedEntityLabels.has(normalized(relationship.source)) ||
      !extractedEntityLabels.has(normalized(relationship.target))
    ) {
      failures.push({
        itemType: 'relationship',
        index: i,
        category: 'GROUNDING',
        code: 'RELATIONSHIP_ENDPOINT_NOT_EXTRACTED',
        reasonCode: 'RELATIONSHIP_ENDPOINT_NOT_EXTRACTED',
        detailCode: 'ENDPOINT_NOT_EXTRACTED',
        message: 'A relationship endpoint is absent from the extracted entities.',
      })
      continue
    }
    if (!relationshipEvidenceIsGrounded(relationship)) {
      failures.push({
        itemType: 'relationship',
        index: i,
        category: 'GROUNDING',
        code: 'RELATIONSHIP_EVIDENCE_NOT_IN_SOURCE',
        reasonCode: 'RELATIONSHIP_EVIDENCE_NOT_IN_SOURCE',
        detailCode: 'EVIDENCE_NOT_IN_SOURCE',
        message: 'Relationship evidence is not an excerpt from the source document.',
      })
      continue
    }
    if (!relationshipEvidenceSupportsClaim(relationship)) {
      const detailCode = getRelationshipUnsupportedDetail(relationship)
      failures.push({
        itemType: 'relationship',
        index: i,
        category: 'GROUNDING',
        code: 'RELATIONSHIP_CLAIM_NOT_SUPPORTED',
        reasonCode: 'RELATIONSHIP_CLAIM_NOT_SUPPORTED',
        detailCode,
        message: 'Relationship direction, type, endpoints, or evidence are not supported by the source document.',
      })
    }
  }

  return {
    valid: failures.length === 0,
    failures,
    entityCount,
    relationshipCount,
  }
}

export function validateGraphExtraction(extraction) {
  const diagnosis = diagnoseGraphExtraction(extraction)
  if (!diagnosis.valid) {
    const primary = diagnosis.failures[0]
    throw validationError(primary.category, primary.code, primary.message, diagnosis.failures)
  }

  return extraction
}

function normalized(value) {
  return value.trim().toLocaleLowerCase('en-US')
}

function normalizeEvidence(value) {
  return value
    .normalize('NFKC')
    .toLocaleLowerCase('en-US')
    .replace(/(?<=\d),(?=\d)/g, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
    .replace(/\s+/g, ' ')
}

function measure(predictions, expected, keyFor) {
  const expectedKeys = new Set(expected.map(keyFor))
  const predictionKeys = predictions.map(keyFor)
  const seen = new Set()
  let truePositives = 0

  for (const key of predictionKeys) {
    if (expectedKeys.has(key) && !seen.has(key)) truePositives += 1
    seen.add(key)
  }

  const falsePositives = predictions.length - truePositives
  const falseNegatives = expectedKeys.size - truePositives
  const precision = truePositives / Math.max(truePositives + falsePositives, 1)
  const recall = truePositives / Math.max(truePositives + falseNegatives, 1)

  return {
    truePositives,
    falsePositives,
    falseNegatives,
    precision,
    recall,
    f1: precision + recall === 0 ? 0 : (2 * precision * recall) / (precision + recall),
  }
}

function entityKey(entity) {
  return `${entity.type}:${normalized(entity.label)}`
}

function relationshipKey(relationship) {
  return [
    normalized(relationship.source),
    relationship.type,
    normalized(relationship.target),
  ].join('|')
}

export function scoreGraphExtraction(extraction) {
  validateGraphExtraction(extraction)

  const entities = measure(
    extraction.entities,
    GRAPH_GROUND_TRUTH.entities,
    entityKey,
  )
  const relationships = measure(
    extraction.relationships,
    GRAPH_GROUND_TRUTH.relationships,
    relationshipKey,
  )

  return { entities, relationships }
}

export function measureRunStability(extractions) {
  if (!Array.isArray(extractions) || extractions.length < 2) {
    throw new Error('At least two model runs are required to measure stability.')
  }

  const structureSignatures = []
  const evidenceSignatures = []
  const confidenceSignatures = []
  for (const extraction of extractions) {
    validateGraphExtraction(extraction)
    structureSignatures.push(JSON.stringify({
      entities: extraction.entities.map(entityKey).sort(),
      relationships: extraction.relationships.map(relationshipKey).sort(),
    }))
    evidenceSignatures.push(JSON.stringify({
      entities: extraction.entities
        .map((entity) => [
          normalized(entity.label),
          normalizedEvidence(entity.evidence),
        ])
        .sort((left, right) => JSON.stringify(left).localeCompare(JSON.stringify(right))),
      relationships: extraction.relationships
        .map((relationship) => [
          relationshipKey(relationship),
          normalizedEvidence(relationship.evidence),
        ])
        .sort((left, right) => JSON.stringify(left).localeCompare(JSON.stringify(right))),
    }))
    confidenceSignatures.push(JSON.stringify(
      extraction.relationships
        .map((relationship) => [relationshipKey(relationship), relationship.confidence])
        .sort((left, right) => JSON.stringify(left).localeCompare(JSON.stringify(right))),
    ))
  }

  const structure = measureSignatureAgreement(structureSignatures)
  return {
    ...structure,
    diagnostics: {
      structure,
      evidence: measureSignatureAgreement(evidenceSignatures),
      confidence: measureSignatureAgreement(confidenceSignatures),
    },
  }
}

function measureSignatureAgreement(signatures) {
  const counts = new Map()
  for (const signature of signatures) {
    counts.set(signature, (counts.get(signature) ?? 0) + 1)
  }
  const identicalRuns = Math.max(...counts.values())
  return {
    identicalRuns,
    totalRuns: signatures.length,
    agreement: identicalRuns / signatures.length,
  }
}

function normalizedEvidence(evidence) {
  return evidence.trim().replace(/\s+/g, ' ').toLocaleLowerCase('en-US')
}

export function createPseudonymizedGraph(extraction) {
  return pseudonymizeGraph(extraction, {
    validate: validateGraphExtraction,
    entityTypes: GRAPH_ENTITY_TYPES,
    relationshipTypes: GRAPH_RELATIONSHIP_TYPES,
  })
}

export function rehydrateGraph(safeGraph, localMapping) {
  return rehydratePseudonymizedGraph(safeGraph, localMapping)
}
