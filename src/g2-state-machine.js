export const G2JourneyState = Object.freeze({
  IDLE: 'IDLE',
  LOCAL_RUNNING: 'LOCAL_RUNNING',
  LOCAL_DONE: 'LOCAL_DONE',
  SANITIZING: 'SANITIZING',
  REVIEW: 'REVIEW',
  CONSENT_DENIED: 'CONSENT_DENIED',
  SENDING: 'SENDING',
  CLOUD_DONE: 'CLOUD_DONE',
  CLOUD_ERROR: 'CLOUD_ERROR',
  CLOUD_RESPONSE_INVALID: 'CLOUD_RESPONSE_INVALID',
  BLOCKED_BY_GUARD: 'BLOCKED_BY_GUARD',
  LOCAL_UNAVAILABLE: 'LOCAL_UNAVAILABLE',
  LOCAL_AI_RUNNING: 'LOCAL_AI_RUNNING',
  LOCAL_AI_DONE: 'LOCAL_AI_DONE',
})

const TRANSITIONS = new Map([
  [G2JourneyState.IDLE, new Set([G2JourneyState.LOCAL_RUNNING, G2JourneyState.LOCAL_UNAVAILABLE])],
  [
    G2JourneyState.LOCAL_RUNNING,
    new Set([
      G2JourneyState.LOCAL_DONE,
      G2JourneyState.LOCAL_UNAVAILABLE,
      G2JourneyState.BLOCKED_BY_GUARD,
    ]),
  ],
  [
    G2JourneyState.LOCAL_DONE,
    new Set([G2JourneyState.SANITIZING, G2JourneyState.BLOCKED_BY_GUARD]),
  ],
  [
    G2JourneyState.SANITIZING,
    new Set([G2JourneyState.REVIEW, G2JourneyState.BLOCKED_BY_GUARD]),
  ],
  [
    G2JourneyState.REVIEW,
    new Set([
      G2JourneyState.CONSENT_DENIED,
      G2JourneyState.SENDING,
      G2JourneyState.BLOCKED_BY_GUARD,
      G2JourneyState.LOCAL_AI_RUNNING,
    ]),
  ],
  [
    G2JourneyState.CONSENT_DENIED,
    new Set([G2JourneyState.REVIEW, G2JourneyState.IDLE]),
  ],
  [
    G2JourneyState.SENDING,
    new Set([
      G2JourneyState.CLOUD_DONE,
      G2JourneyState.CLOUD_ERROR,
      G2JourneyState.BLOCKED_BY_GUARD,
    ]),
  ],
  [G2JourneyState.CLOUD_DONE, new Set([G2JourneyState.IDLE, G2JourneyState.CLOUD_RESPONSE_INVALID])],
  [G2JourneyState.CLOUD_RESPONSE_INVALID, new Set([G2JourneyState.IDLE])],
  [G2JourneyState.LOCAL_AI_RUNNING, new Set([G2JourneyState.LOCAL_AI_DONE, G2JourneyState.REVIEW, G2JourneyState.BLOCKED_BY_GUARD])],
  [G2JourneyState.LOCAL_AI_DONE, new Set([G2JourneyState.IDLE])],
  [G2JourneyState.CLOUD_ERROR, new Set([G2JourneyState.REVIEW, G2JourneyState.IDLE])],
  [
    G2JourneyState.BLOCKED_BY_GUARD,
    new Set([G2JourneyState.IDLE, G2JourneyState.REVIEW]),
  ],
  [
    G2JourneyState.LOCAL_UNAVAILABLE,
    new Set([G2JourneyState.SANITIZING, G2JourneyState.IDLE]),
  ],
])

export class G2StateTransitionError extends Error {
  constructor(fromState, toState) {
    super(`Invalid G2 state transition from ${fromState} to ${toState}.`)
    this.name = 'G2StateTransitionError'
    this.fromState = fromState
    this.toState = toState
  }
}

export class G2StateMachine {
  #state = G2JourneyState.IDLE
  #history = []

  get state() {
    return this.#state
  }

  get history() {
    return Object.freeze(this.#history.map((entry) => ({ ...entry })))
  }

  canTransitionTo(nextState) {
    return TRANSITIONS.get(this.#state)?.has(nextState) === true
  }

  transitionTo(nextState, reason = '') {
    if (!this.canTransitionTo(nextState)) {
      throw new G2StateTransitionError(this.#state, nextState)
    }
    const from = this.#state
    this.#state = nextState
    this.#history.push({
      from,
      to: nextState,
      reason: String(reason).slice(0, 160),
      at: Date.now(),
    })
    return this.#state
  }

  reset() {
    this.#state = G2JourneyState.IDLE
    this.#history = []
  }
}
