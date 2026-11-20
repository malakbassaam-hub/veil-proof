import {
  GRAPH_ENTITY_TYPES,
  GRAPH_RELATIONSHIP_TYPES,
  scoreGraphExtraction,
  SYNTHETIC_GRAPH_DOCUMENT,
  validateGraphExtraction,
} from './graph-benchmark.js'

export const ResultClassification = Object.freeze({
  REAL_ON_DEVICE: 'REAL_ON_DEVICE',
  DETERMINISTIC: 'DETERMINISTIC',
  CLOUD: 'CLOUD',
  DEMO_SYNTHETIC: 'DEMO/SYNTHETIC',
  BLOCKED: 'BLOCKED',
})

export const DETERMINISTIC_ENGINE = Object.freeze({
  id: 'veil-proof-deterministic-demo-v1',
  classification: ResultClassification.DETERMINISTIC,
  source: ResultClassification.DEMO_SYNTHETIC,
  isGenerativeModel: false,
  model: null,
})

export const DETERMINISTIC_ENTITY_RULES = Object.freeze([
  { label: 'Alice Alder', type: 'PERSON' },
  { label: 'Ben Brooks', type: 'PERSON' },
  { label: 'Cara Dune', type: 'PERSON' },
  { label: 'Devin Frost', type: 'PERSON' },
  { label: 'Evan Gray', type: 'PERSON' },
  { label: 'Cedar Labs', type: 'COMPANY' },
  { label: 'Delta Works', type: 'COMPANY' },
])

export class DeterministicExtractionError extends Error {
  constructor(code, message) {
    super(message)
    this.name = 'DeterministicExtractionError'
    this.code = code
  }
}

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

const NAME_PATTERN = `(?:${[...DETERMINISTIC_ENTITY_RULES]
  .sort((left, right) => right.label.length - left.label.length)
  .map((rule) => escapeRegExp(rule.label))
  .join('|')})`

const RELATIONSHIP_RULES = Object.freeze([
  {
    type: 'OWNS',
    pattern: new RegExp(`^(${NAME_PATTERN}) founded (${NAME_PATTERN}) and owns\\b`),
  },
  {
    type: 'FOUNDED',
    pattern: new RegExp(`^(${NAME_PATTERN}) founded (${NAME_PATTERN})\\b`),
  },
  {
    type: 'CFO_OF',
    pattern: new RegExp(`^(${NAME_PATTERN}) serves as (${NAME_PATTERN})' chief financial officer\\.?$`),
  },
  {
    type: 'PAID',
    pattern: new RegExp(`^(${NAME_PATTERN}) paid (${NAME_PATTERN}) \\$`),
  },
  {
    type: 'MANAGING_DIRECTOR_OF',
    pattern: new RegExp(`^(${NAME_PATTERN}) is managing director of (${NAME_PATTERN})\\.?$`),
  },
  {
    type: 'INTRODUCED',
    pattern: new RegExp(`^(${NAME_PATTERN}) introduced (${NAME_PATTERN}) to (${NAME_PATTERN}) at `),
    targetGroupIndexes: [2, 3],
  },
  {
    type: 'AUDITED',
    pattern: new RegExp(`^(${NAME_PATTERN}) audited (${NAME_PATTERN}) for `),
  },
])

const ENTITY_TYPES = new Set(GRAPH_ENTITY_TYPES)
const RELATIONSHIP_TYPES = new Set(GRAPH_RELATIONSHIP_TYPES)

function assertApprovedDocument(document) {
  if (document !== SYNTHETIC_GRAPH_DOCUMENT) {
    throw new DeterministicExtractionError(
      'UNSUPPORTED_DOCUMENT',
      'The deterministic engine is restricted to the approved synthetic demonstration document. Use the consent-gated cloud pathway for broader documents.',
    )
  }
}

function documentLines(document) {
  return document
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
}

function evidenceFor(label, lines) {
  const line = lines.find((candidate) => candidate.includes(label))
  if (!line) {
    throw new DeterministicExtractionError(
      'ENTITY_EVIDENCE_MISSING',
      `The approved document does not contain evidence for ${label}.`,
    )
  }
  return line
}

function extractEntities(lines) {
  return DETERMINISTIC_ENTITY_RULES
    .filter((rule) => ENTITY_TYPES.has(rule.type))
    .filter((rule) => lines.some((line) => line.includes(rule.label)))
    .map((rule) => ({
      label: rule.label,
      type: rule.type,
      evidence: evidenceFor(rule.label, lines),
    }))
}

function extractRelationships(lines, entityLabels) {
  const relationships = []
  for (const line of lines) {
    for (const rule of RELATIONSHIP_RULES) {
      if (!RELATIONSHIP_TYPES.has(rule.type)) continue
      const match = line.match(rule.pattern)
      if (!match) continue

      const source = match[1]
      for (const groupIndex of rule.targetGroupIndexes ?? [2]) {
        const target = match[groupIndex]
        if (!entityLabels.has(source) || !entityLabels.has(target)) continue
        relationships.push({
          source,
          target,
          type: rule.type,
          evidence: line,
          confidence: 'explicit',
        })
      }
    }
  }
  return relationships
}

export function extractDeterministicGraph(document = SYNTHETIC_GRAPH_DOCUMENT) {
  assertApprovedDocument(document)

  const lines = documentLines(document)
  const entities = extractEntities(lines)
  const entityLabels = new Set(entities.map((entity) => entity.label))
  const relationships = extractRelationships(lines, entityLabels)
  const extraction = { entities, relationships }

  validateGraphExtraction(extraction)
  const metrics = scoreGraphExtraction(extraction)

  return {
    classification: DETERMINISTIC_ENGINE.classification,
    source: DETERMINISTIC_ENGINE.source,
    engine: DETERMINISTIC_ENGINE.id,
    isGenerativeModel: DETERMINISTIC_ENGINE.isGenerativeModel,
    model: DETERMINISTIC_ENGINE.model,
    extraction,
    metrics,
  }
}

export function assertDeterministicResult(result) {
  if (
    !result ||
    result.classification !== DETERMINISTIC_ENGINE.classification ||
    result.source !== DETERMINISTIC_ENGINE.source ||
    result.isGenerativeModel !== false ||
    result.model !== null
  ) {
    throw new DeterministicExtractionError(
      'INVALID_DETERMINISTIC_RESULT',
      'A deterministic result must be labeled DETERMINISTIC and DEMO/SYNTHETIC, with no generative model attribution.',
    )
  }
  return true
}
