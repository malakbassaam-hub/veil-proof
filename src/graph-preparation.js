import {
  assertEvidenceBackedGraph,
  DEFAULT_GRAPH_ENTITY_TYPES,
  DEFAULT_GRAPH_RELATIONSHIP_TYPES,
  GraphSchemaError,
  validateEvidenceBackedGraph,
} from './graph-schema.js'
import { assertPayloadClean } from './privacy-guard.js'

export class GraphPreparationError extends Error {
  constructor(code, message) {
    super(message)
    this.name = 'GraphPreparationError'
    this.code = code
  }
}

function normalized(value) {
  return String(value).trim().toLocaleLowerCase('en-US')
}

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function assertPayloadString(payload) {
  if (typeof payload !== 'string') {
    throw new GraphPreparationError('INVALID_PAYLOAD', 'The outgoing graph payload must be a string.')
  }
}

export function assertNoPseudonymMapLeak(payload, localMapping) {
  assertPayloadString(payload)
  if (!localMapping || typeof localMapping !== 'object' || Array.isArray(localMapping)) {
    throw new GraphPreparationError(
      'INVALID_REHYDRATION_MAP',
      'A local rehydration map is required for this integrity check.',
    )
  }
  if (/localMapping|rehydrationMap|pseudonymMap/i.test(payload)) {
    throw new GraphPreparationError(
      'REHYDRATION_MAP_SERIALIZED',
      'The outgoing payload contains a rehydration map field.',
    )
  }

  try {
    assertPayloadClean(payload, Object.values(localMapping))
  } catch (error) {
    throw new GraphPreparationError(
      'PSEUDONYM_MAP_LEAK',
      `The outgoing payload contains a recoverable original label (${error.code ?? 'LEAK'}).`,
    )
  }

  return true
}

export function pseudonymizeGraph(
  extraction,
  {
    validate = null,
    entityTypes = DEFAULT_GRAPH_ENTITY_TYPES,
    sourceText = null,
    relationshipTypes = DEFAULT_GRAPH_RELATIONSHIP_TYPES,
    claimSupport = null,
    sensitiveItems = [],
  } = {},
) {
  if (typeof validate === 'function') {
    validate(extraction)
  } else {
    assertEvidenceBackedGraph(extraction, {
      sourceText,
      entityTypes,
      relationshipTypes,
      claimSupport,
    })
  }

  const localMapping = {}
  const entityIds = new Map()
  const labelPseudonyms = new Map()
  const counters = Object.fromEntries(entityTypes.map((type) => [type, 0]))

  for (const entity of extraction.entities) {
    const key = `${entity.type}:${normalized(entity.label)}`
    if (entityIds.has(key)) continue
    counters[entity.type] = (counters[entity.type] ?? 0) + 1
    const pseudonym = `${entity.type}_${String(counters[entity.type]).padStart(3, '0')}`
    entityIds.set(key, pseudonym)
    const labelKey = normalized(entity.label)
    if (labelPseudonyms.has(labelKey) && labelPseudonyms.get(labelKey) !== pseudonym) {
      labelPseudonyms.set(labelKey, null)
    } else {
      labelPseudonyms.set(labelKey, pseudonym)
    }
    localMapping[pseudonym] = entity.label
  }

  const uniqueEntities = extraction.entities.filter(
    (entity, index, entities) =>
      entities.findIndex(
        (candidate) =>
          candidate.type === entity.type &&
          normalized(candidate.label) === normalized(entity.label),
      ) === index,
  )

  const safeGraph = {
    nodes: uniqueEntities.map((entity) => {
      const pseudonym = entityIds.get(`${entity.type}:${normalized(entity.label)}`)
      return { id: pseudonym, type: entity.type, label: pseudonym }
    }),
    edges: extraction.relationships.map((relationship) => {
      const source = labelPseudonyms.get(normalized(relationship.source))
      const target = labelPseudonyms.get(normalized(relationship.target))
      if (!source || !target) {
        throw new GraphPreparationError(
          'RELATIONSHIP_ENDPOINT_MISSING',
          'A relationship endpoint is missing or ambiguous in the extraction.',
        )
      }

      let evidence = relationship.evidence
      for (const [pseudonym, label] of Object.entries(localMapping).sort(
        ([, left], [, right]) => right.length - left.length,
      )) {
        evidence = evidence.replace(new RegExp(escapeRegExp(label), 'gi'), pseudonym)
      }

      return {
        source,
        target,
        type: relationship.type,
        evidence,
        confidence: relationship.confidence,
      }
    }),
  }

  const outgoingPayload = JSON.stringify(safeGraph)
  try {
    assertPayloadClean(outgoingPayload, sensitiveItems)
  } catch (error) {
    throw new GraphPreparationError(
      'SENSITIVE_GRAPH_PAYLOAD',
      `The prepared graph payload failed the leak scanner (${error.code ?? 'LEAK'}).`,
    )
  }
  assertNoPseudonymMapLeak(outgoingPayload, localMapping)

  return {
    safeGraph: Object.freeze({
      nodes: Object.freeze(safeGraph.nodes.map((node) => Object.freeze({ ...node }))),
      edges: Object.freeze(safeGraph.edges.map((edge) => Object.freeze({ ...edge }))),
    }),
    outgoingPayload,
    localMapping: Object.freeze({ ...localMapping }),
    privacyGuard: Object.freeze({
      status: 'PASSED',
      checkedAt: new Date().toISOString(),
      source: 'APP_AUDIT',
      scope: 'EXACT_OUTGOING_PAYLOAD + REHYDRATION_MAP',
    }),
  }
}

export function prepareEvidenceBackedGraph({
  extraction,
  sourceText,
  entityTypes = DEFAULT_GRAPH_ENTITY_TYPES,
  relationshipTypes = DEFAULT_GRAPH_RELATIONSHIP_TYPES,
  claimSupport = null,
  sensitiveItems = [],
} = {}) {
  const validation = validateEvidenceBackedGraph(extraction, {
    sourceText,
    entityTypes,
    relationshipTypes,
    claimSupport,
  })
  if (!validation.valid) {
    const primary = validation.failures[0]
    throw new GraphSchemaError(primary.code, primary.message, validation.failures)
  }
  const prepared = pseudonymizeGraph(extraction, {
    validate: () => true,
    entityTypes,
    relationshipTypes,
    sensitiveItems,
  })
  return {
    ...prepared,
    validation,
    vault: new LocalRehydrationVault(prepared.localMapping),
  }
}

export function rehydratePseudonymizedGraph(safeGraph, localMapping) {
  if (!safeGraph || !Array.isArray(safeGraph.nodes) || !Array.isArray(safeGraph.edges)) {
    throw new GraphPreparationError(
      'INVALID_SAFE_GRAPH',
      'The sanitized graph is missing node or edge arrays.',
    )
  }
  if (!localMapping || typeof localMapping !== 'object' || Array.isArray(localMapping)) {
    throw new GraphPreparationError(
      'INVALID_REHYDRATION_MAP',
      'A local rehydration map is required.',
    )
  }

  const replacePseudonyms = (value) => {
    let restored = String(value)
    const entries = Object.entries(localMapping).sort(
      ([left], [right]) => right.length - left.length,
    )
    for (const [pseudonym, label] of entries) {
      restored = restored.replace(
        new RegExp(`\\b${escapeRegExp(pseudonym)}\\b`, 'g'),
        label,
      )
    }
    return restored
  }

  return {
    nodes: safeGraph.nodes.map((node) => ({
      ...node,
      label: replacePseudonyms(node.label),
    })),
    edges: safeGraph.edges.map((edge) => ({
      ...edge,
      source: replacePseudonyms(edge.source),
      target: replacePseudonyms(edge.target),
      evidence: replacePseudonyms(edge.evidence),
    })),
  }
}

export class LocalRehydrationVault {
  #mapping

  constructor(localMapping) {
    if (!localMapping || typeof localMapping !== 'object' || Array.isArray(localMapping)) {
      throw new GraphPreparationError(
        'INVALID_REHYDRATION_MAP',
        'A local rehydration map is required.',
      )
    }
    const entries = Object.entries(localMapping)
    if (entries.some(([pseudonym, label]) =>
      typeof pseudonym !== 'string' ||
      !pseudonym ||
      typeof label !== 'string' ||
      !label
    )) {
      throw new GraphPreparationError(
        'INVALID_REHYDRATION_MAP',
        'The local rehydration map contains an invalid entry.',
      )
    }
    this.#mapping = Object.freeze(Object.fromEntries(entries))
  }

  get size() {
    return Object.keys(this.#mapping).length
  }

  rehydrate(safeGraph) {
    return rehydratePseudonymizedGraph(safeGraph, this.#mapping)
  }

  assertNoLeak(payload) {
    return assertNoPseudonymMapLeak(payload, this.#mapping)
  }

  toJSON() {
    return { localOnly: true, pseudonymCount: this.size }
  }
}
