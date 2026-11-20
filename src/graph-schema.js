export const DEFAULT_GRAPH_ENTITY_TYPES = Object.freeze(['PERSON', 'COMPANY'])
export const DEFAULT_GRAPH_RELATIONSHIP_TYPES = Object.freeze([
  'OWNS',
  'FOUNDED',
  'CFO_OF',
  'PAID',
  'MANAGING_DIRECTOR_OF',
  'INTRODUCED',
  'AUDITED',
])
export const DEFAULT_GRAPH_CONFIDENCE_LEVELS = Object.freeze(['explicit', 'ambiguous'])

const ENTITY_FIELDS = new Set(['label', 'type', 'evidence'])
const RELATIONSHIP_FIELDS = new Set([
  'source',
  'target',
  'type',
  'evidence',
  'confidence',
])

export class GraphSchemaError extends Error {
  constructor(code, message, failures = []) {
    super(message)
    this.name = 'GraphSchemaError'
    this.code = code
    this.category = failures[0]?.category ?? 'SCHEMA'
    this.failures = failures
  }
}

function normalized(value) {
  return String(value).trim().toLocaleLowerCase('en-US')
}

export function normalizeGraphText(value) {
  return String(value)
    .normalize('NFKC')
    .toLocaleLowerCase('en-US')
    .replace(/(?<=\d),(?=\d)/g, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
    .replace(/\s+/g, ' ')
}

function containsPhrase(text, phrase) {
  const normalizedText = normalizeGraphText(text)
  const normalizedPhrase = normalizeGraphText(phrase)
  return ` ${normalizedText} `.includes(` ${normalizedPhrase} `)
}

function failure(category, code, message, itemType, index) {
  return { category, code, message, itemType, index }
}

function hasOnlyAllowedFields(value, allowedFields) {
  return Object.keys(value).every((key) => allowedFields.has(key))
}

export function validateEvidenceBackedGraph(
  extraction,
  {
    sourceText = null,
    entityTypes = DEFAULT_GRAPH_ENTITY_TYPES,
    relationshipTypes = DEFAULT_GRAPH_RELATIONSHIP_TYPES,
    confidenceLevels = DEFAULT_GRAPH_CONFIDENCE_LEVELS,
    requireEvidence = true,
    rejectUnknownFields = true,
    claimSupport = null,
  } = {},
) {
  const failures = []
  const allowedEntityTypes = new Set(entityTypes)
  const allowedRelationshipTypes = new Set(relationshipTypes)
  const allowedConfidenceLevels = new Set(confidenceLevels)

  if (!extraction || typeof extraction !== 'object' || Array.isArray(extraction)) {
    return {
      valid: false,
      failures: [
        failure('STRUCTURE', 'ROOT_NOT_OBJECT', 'The graph must be a JSON object.', 'root', null),
      ],
      entityCount: 0,
      relationshipCount: 0,
    }
  }

  if (!Array.isArray(extraction.entities) || !Array.isArray(extraction.relationships)) {
    return {
      valid: false,
      failures: [
        failure(
          'STRUCTURE',
          'ARRAYS_REQUIRED',
          'The graph must include entity and relationship arrays.',
          'root',
          null,
        ),
      ],
      entityCount: 0,
      relationshipCount: 0,
    }
  }

  const normalizedSource = typeof sourceText === 'string' ? normalizeGraphText(sourceText) : null
  const entityIds = new Set()
  const entityLabels = new Set()

  for (let index = 0; index < extraction.entities.length; index += 1) {
    const entity = extraction.entities[index]
    if (!entity || typeof entity !== 'object' || Array.isArray(entity)) {
      failures.push(
        failure('STRUCTURE', 'ENTITY_NOT_OBJECT', 'Each entity must be an object.', 'entity', index),
      )
      continue
    }
    if (rejectUnknownFields && !hasOnlyAllowedFields(entity, ENTITY_FIELDS)) {
      failures.push(
        failure(
          'SCHEMA',
          'ENTITY_UNKNOWN_FIELD',
          'An entity contains an unsupported field.',
          'entity',
          index,
        ),
      )
      continue
    }
    if (typeof entity.label !== 'string' || !entity.label.trim()) {
      failures.push(
        failure(
          'SCHEMA',
          'ENTITY_LABEL_REQUIRED',
          'Each entity requires a non-empty label.',
          'entity',
          index,
        ),
      )
      continue
    }
    if (!allowedEntityTypes.has(entity.type)) {
      failures.push(
        failure(
          'SCHEMA',
          'ENTITY_TYPE_UNSUPPORTED',
          'An entity has an unsupported type.',
          'entity',
          index,
        ),
      )
      continue
    }
    if (requireEvidence && (typeof entity.evidence !== 'string' || !entity.evidence.trim())) {
      failures.push(
        failure(
          'SCHEMA',
          'ENTITY_EVIDENCE_REQUIRED',
          'Each entity requires non-empty evidence.',
          'entity',
          index,
        ),
      )
      continue
    }
    if (
      requireEvidence &&
      normalizedSource !== null &&
      !containsPhrase(normalizedSource, entity.evidence)
    ) {
      failures.push(
        failure(
          'GROUNDING',
          'ENTITY_EVIDENCE_NOT_IN_SOURCE',
          'Entity evidence is not grounded in the source text.',
          'entity',
          index,
        ),
      )
      continue
    }
    if (requireEvidence && !containsPhrase(entity.evidence, entity.label)) {
      failures.push(
        failure(
          'GROUNDING',
          'ENTITY_LABEL_NOT_IN_EVIDENCE',
          'Entity evidence does not mention its label.',
          'entity',
          index,
        ),
      )
      continue
    }

    const entityKey = `${entity.type}:${normalized(entity.label)}`
    if (entityIds.has(entityKey)) {
      failures.push(
        failure(
          'SCHEMA',
          'DUPLICATE_ENTITY',
          'The graph contains a duplicate entity.',
          'entity',
          index,
        ),
      )
      continue
    }
    entityIds.add(entityKey)
    entityLabels.add(normalized(entity.label))
  }

  const relationshipIds = new Set()

  for (let index = 0; index < extraction.relationships.length; index += 1) {
    const relationship = extraction.relationships[index]
    if (!relationship || typeof relationship !== 'object' || Array.isArray(relationship)) {
      failures.push(
        failure(
          'STRUCTURE',
          'RELATIONSHIP_NOT_OBJECT',
          'Each relationship must be an object.',
          'relationship',
          index,
        ),
      )
      continue
    }
    if (rejectUnknownFields && !hasOnlyAllowedFields(relationship, RELATIONSHIP_FIELDS)) {
      failures.push(
        failure(
          'SCHEMA',
          'RELATIONSHIP_UNKNOWN_FIELD',
          'A relationship contains an unsupported field.',
          'relationship',
          index,
        ),
      )
      continue
    }
    if (
      typeof relationship.source !== 'string' ||
      !relationship.source.trim() ||
      typeof relationship.target !== 'string' ||
      !relationship.target.trim()
    ) {
      failures.push(
        failure(
          'SCHEMA',
          'RELATIONSHIP_ENDPOINTS_REQUIRED',
          'Each relationship requires non-empty source and target labels.',
          'relationship',
          index,
        ),
      )
      continue
    }
    if (!allowedRelationshipTypes.has(relationship.type)) {
      failures.push(
        failure(
          'SCHEMA',
          'RELATIONSHIP_TYPE_UNSUPPORTED',
          'A relationship has an unsupported type.',
          'relationship',
          index,
        ),
      )
      continue
    }
    if (requireEvidence && (typeof relationship.evidence !== 'string' || !relationship.evidence.trim())) {
      failures.push(
        failure(
          'SCHEMA',
          'RELATIONSHIP_EVIDENCE_REQUIRED',
          'Each relationship requires non-empty evidence.',
          'relationship',
          index,
        ),
      )
      continue
    }
    if (!allowedConfidenceLevels.has(relationship.confidence)) {
      failures.push(
        failure(
          'SCHEMA',
          'RELATIONSHIP_CONFIDENCE_UNSUPPORTED',
          'A relationship has an unsupported confidence value.',
          'relationship',
          index,
        ),
      )
      continue
    }
    if (!entityLabels.has(normalized(relationship.source))) {
      failures.push(
        failure(
          'GROUNDING',
          'RELATIONSHIP_SOURCE_NOT_EXTRACTED',
          'A relationship source is absent from the extracted entities.',
          'relationship',
          index,
        ),
      )
      continue
    }
    if (!entityLabels.has(normalized(relationship.target))) {
      failures.push(
        failure(
          'GROUNDING',
          'RELATIONSHIP_TARGET_NOT_EXTRACTED',
          'A relationship target is absent from the extracted entities.',
          'relationship',
          index,
        ),
      )
      continue
    }
    if (normalized(relationship.source) === normalized(relationship.target)) {
      failures.push(
        failure(
          'GROUNDING',
          'RELATIONSHIP_SELF_LOOP',
          'Self-referencing relationships are not accepted.',
          'relationship',
          index,
        ),
      )
      continue
    }
    if (
      requireEvidence &&
      normalizedSource !== null &&
      !containsPhrase(normalizedSource, relationship.evidence)
    ) {
      failures.push(
        failure(
          'GROUNDING',
          'RELATIONSHIP_EVIDENCE_NOT_IN_SOURCE',
          'Relationship evidence is not grounded in the source text.',
          'relationship',
          index,
        ),
      )
      continue
    }
    if (requireEvidence && !containsPhrase(relationship.evidence, relationship.source)) {
      failures.push(
        failure(
          'GROUNDING',
          'RELATIONSHIP_SOURCE_NOT_IN_EVIDENCE',
          'Relationship evidence does not mention its source.',
          'relationship',
          index,
        ),
      )
      continue
    }
    if (requireEvidence && !containsPhrase(relationship.evidence, relationship.target)) {
      failures.push(
        failure(
          'GROUNDING',
          'RELATIONSHIP_TARGET_NOT_IN_EVIDENCE',
          'Relationship evidence does not mention its target.',
          'relationship',
          index,
        ),
      )
      continue
    }
    if (typeof claimSupport === 'function') {
      let supported = false
      try {
        supported = claimSupport({ relationship, sourceText }) === true
      } catch {
        supported = false
      }
      if (!supported) {
        failures.push(
          failure(
            'GROUNDING',
            'RELATIONSHIP_CLAIM_NOT_SUPPORTED',
            'A relationship claim is not supported by the source.',
            'relationship',
            index,
          ),
        )
        continue
      }
    }

    const relationshipKey = [
      normalized(relationship.source),
      relationship.type,
      normalized(relationship.target),
    ].join('|')
    if (relationshipIds.has(relationshipKey)) {
      failures.push(
        failure(
          'SCHEMA',
          'DUPLICATE_RELATIONSHIP',
          'The graph contains a duplicate relationship.',
          'relationship',
          index,
        ),
      )
      continue
    }
    relationshipIds.add(relationshipKey)
  }

  return {
    valid: failures.length === 0,
    failures,
    entityCount: extraction.entities.length,
    relationshipCount: extraction.relationships.length,
  }
}

export function assertEvidenceBackedGraph(extraction, options = {}) {
  const diagnosis = validateEvidenceBackedGraph(extraction, options)
  if (!diagnosis.valid) {
    const primary = diagnosis.failures[0]
    throw new GraphSchemaError(primary.code, primary.message, diagnosis.failures)
  }
  return extraction
}
