import assert from 'node:assert/strict'
import test from 'node:test'
import {
  G2JourneyState,
  G2StateMachine,
  G2StateTransitionError,
} from '../src/g2-state-machine.js'

test('follows the approved G2 happy-path transition sequence', () => {
  const machine = new G2StateMachine()
  assert.equal(machine.state, G2JourneyState.IDLE)

  machine.transitionTo(G2JourneyState.LOCAL_RUNNING, 'start')
  machine.transitionTo(G2JourneyState.LOCAL_DONE, 'done')
  machine.transitionTo(G2JourneyState.SANITIZING, 'sanitize')
  machine.transitionTo(G2JourneyState.REVIEW, 'review')
  machine.transitionTo(G2JourneyState.SENDING, 'consent')
  machine.transitionTo(G2JourneyState.CLOUD_DONE, 'sent')

  assert.equal(machine.state, G2JourneyState.CLOUD_DONE)
  assert.deepEqual(
    machine.history.map(({ from, to }) => `${from}->${to}`),
    [
      'IDLE->LOCAL_RUNNING',
      'LOCAL_RUNNING->LOCAL_DONE',
      'LOCAL_DONE->SANITIZING',
      'SANITIZING->REVIEW',
      'REVIEW->SENDING',
      'SENDING->CLOUD_DONE',
    ],
  )
})

test('allows denial, local-unavailable, and guard-blocked paths', () => {
  const denied = new G2StateMachine()
  denied.transitionTo(G2JourneyState.LOCAL_RUNNING)
  denied.transitionTo(G2JourneyState.LOCAL_DONE)
  denied.transitionTo(G2JourneyState.SANITIZING)
  denied.transitionTo(G2JourneyState.REVIEW)
  denied.transitionTo(G2JourneyState.CONSENT_DENIED)
  assert.equal(denied.state, G2JourneyState.CONSENT_DENIED)

  const unavailable = new G2StateMachine()
  unavailable.transitionTo(G2JourneyState.LOCAL_RUNNING)
  unavailable.transitionTo(G2JourneyState.LOCAL_UNAVAILABLE)
  unavailable.transitionTo(G2JourneyState.SANITIZING)
  assert.equal(unavailable.state, G2JourneyState.SANITIZING)

  const blocked = new G2StateMachine()
  blocked.transitionTo(G2JourneyState.LOCAL_RUNNING)
  blocked.transitionTo(G2JourneyState.BLOCKED_BY_GUARD)
  assert.equal(blocked.state, G2JourneyState.BLOCKED_BY_GUARD)
})

test('rejects invalid transitions and preserves the prior state', () => {
  const machine = new G2StateMachine()
  assert.throws(
    () => machine.transitionTo(G2JourneyState.SENDING),
    (error) =>
      error instanceof G2StateTransitionError &&
      error.fromState === G2JourneyState.IDLE &&
      error.toState === G2JourneyState.SENDING,
  )
  assert.equal(machine.state, G2JourneyState.IDLE)

  machine.transitionTo(G2JourneyState.LOCAL_RUNNING)
  machine.transitionTo(G2JourneyState.LOCAL_DONE)
  machine.transitionTo(G2JourneyState.SANITIZING)
  machine.transitionTo(G2JourneyState.REVIEW)
  assert.throws(() => machine.transitionTo(G2JourneyState.CLOUD_DONE))
  assert.equal(machine.state, G2JourneyState.REVIEW)
})

test('resets state and history', () => {
  const machine = new G2StateMachine()
  machine.transitionTo(G2JourneyState.LOCAL_UNAVAILABLE)
  machine.reset()
  assert.equal(machine.state, G2JourneyState.IDLE)
  assert.deepEqual(machine.history, [])
})
