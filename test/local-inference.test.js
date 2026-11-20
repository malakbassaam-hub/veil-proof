import assert from 'node:assert/strict'
import test from 'node:test'
import {
  LOCAL_EXPECTED_EDGE,
  LOCAL_PROMPT,
  validateLocalExtraction,
} from '../src/local-inference.js'

const validExtraction = {
  entities: [
    { label: LOCAL_EXPECTED_EDGE.source, type: 'PERSON' },
    { label: LOCAL_EXPECTED_EDGE.target, type: 'COMPANY' },
  ],
  relationships: [{
    source: LOCAL_EXPECTED_EDGE.source,
    target: LOCAL_EXPECTED_EDGE.target,
    type: LOCAL_EXPECTED_EDGE.relationship,
  }],
}

test('local prompt and expected edge describe the same directed synthetic fact', () => {
  assert.match(LOCAL_PROMPT, /exactly two entities and one explicitly stated relationship/)
  assert.match(LOCAL_PROMPT, /source = Mira Vale/)
  assert.match(LOCAL_PROMPT, /target = Example Works/)
  assert.match(LOCAL_PROMPT, /type = FOUNDED/)
  assert.deepEqual(LOCAL_EXPECTED_EDGE, {
    source: 'Mira Vale',
    relationship: 'FOUNDED',
    target: 'Example Works',
  })
})

test('accepts both required entities and the exact directed relationship', () => {
  assert.equal(validateLocalExtraction(validExtraction), true)
})

test('rejects a response missing either required entity', () => {
  assert.equal(validateLocalExtraction({
    ...validExtraction,
    entities: validExtraction.entities.filter((entity) => entity.type !== 'COMPANY'),
  }), false)
  assert.equal(validateLocalExtraction({
    ...validExtraction,
    entities: validExtraction.entities.filter((entity) => entity.type !== 'PERSON'),
  }), false)
})

test('rejects reversed, mismatched, missing, or additional relationships', () => {
  assert.equal(validateLocalExtraction({
    ...validExtraction,
    relationships: [{
      source: LOCAL_EXPECTED_EDGE.target,
      target: LOCAL_EXPECTED_EDGE.source,
      type: LOCAL_EXPECTED_EDGE.relationship,
    }],
  }), false)
  assert.equal(validateLocalExtraction({
    ...validExtraction,
    relationships: [],
  }), false)
  assert.equal(validateLocalExtraction({
    ...validExtraction,
    relationships: [
      ...validExtraction.relationships,
      { source: 'Other Person', target: 'Other Company', type: 'FOUNDED' },
    ],
  }), false)
})

test('rejects extra entities and malformed responses', () => {
  assert.equal(validateLocalExtraction({
    ...validExtraction,
    entities: [...validExtraction.entities, { label: 'Other Person', type: 'PERSON' }],
  }), false)
  assert.equal(validateLocalExtraction(null), false)
  assert.equal(validateLocalExtraction({ entities: {}, relationships: [] }), false)
})
