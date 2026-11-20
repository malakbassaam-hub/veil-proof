export const LOCAL_PROMPT = `Extract a knowledge graph from this synthetic sentence:

"Mira Vale founded Example Works."

Extract exactly two entities and one explicitly stated relationship.

Return exactly TWO entities in the entities array:
1. {"label":"Mira Vale","type":"PERSON"}
2. {"label":"Example Works","type":"COMPANY"}

Both entities MUST appear in the entities array. Mentioning Example Works only in a relationship is NOT sufficient.

Return exactly ONE relationship in the relationships array:
{"source":"Mira Vale","target":"Example Works","type":"FOUNDED"}

Relationship direction:
source = Mira Vale
target = Example Works
type = FOUNDED

Do not omit either entity. Do not add other entities or relationships.
Use the provided response schema. Return structured data only.`

export const LOCAL_EXPECTED_EDGE = {
  source: 'Mira Vale',
  relationship: 'FOUNDED',
  target: 'Example Works',
}

export function validateLocalExtraction(extraction) {
  if (
    !extraction ||
    typeof extraction !== 'object' ||
    Array.isArray(extraction) ||
    !Array.isArray(extraction.entities) ||
    !Array.isArray(extraction.relationships) ||
    extraction.entities.length !== 2 ||
    extraction.relationships.length !== 1
  ) {
    return false
  }

  const personFound = extraction.entities.some(
    (entity) => entity?.label === LOCAL_EXPECTED_EDGE.source && entity?.type === 'PERSON',
  )
  const companyFound = extraction.entities.some(
    (entity) => entity?.label === LOCAL_EXPECTED_EDGE.target && entity?.type === 'COMPANY',
  )
  const relationship = extraction.relationships[0]

  return (
    personFound &&
    companyFound &&
    relationship?.source === LOCAL_EXPECTED_EDGE.source &&
    relationship?.type === LOCAL_EXPECTED_EDGE.relationship &&
    relationship?.target === LOCAL_EXPECTED_EDGE.target
  )
}
