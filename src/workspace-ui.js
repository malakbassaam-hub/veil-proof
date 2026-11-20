import { EvidenceProvenance, provenanceLabel } from './evidence.js'

const STEP_NAMES = ['Local processing', 'Review & consent', 'Cloud attempt', 'Result & evidence']

export function journeySteps(state, validation = 'NOT_CHECKED', egressAttempts = 0) {
  const status = ['pending', 'pending', 'pending', 'pending']
  if (state === 'IDLE') status[0] = 'current'
  if (state === 'LOCAL_RUNNING') status[0] = 'current'
  if (state === 'LOCAL_DONE' || state === 'SANITIZING') { status[0] = 'complete'; status[1] = 'current' }
  if (state === 'LOCAL_UNAVAILABLE') { status[0] = 'unavailable'; status[1] = 'pending' }
  if (state === 'REVIEW') { status[0] = 'complete'; status[1] = 'current' }
  if (state === 'CONSENT_DENIED') { status[0] = 'complete'; status[1] = 'complete'; status[2] = egressAttempts ? 'delivery-unknown' : 'not-authorized'; status[3] = 'local-only' }
  if (state === 'SENDING') { status[0] = 'complete'; status[1] = 'complete'; status[2] = 'current' }
  if (state === 'CLOUD_DONE') { status[0] = 'complete'; status[1] = 'complete'; status[2] = 'complete'; status[3] = validation === 'VALIDATED' ? 'complete' : 'current' }
  if (state === 'CLOUD_ERROR') { status[0] = 'complete'; status[1] = 'complete'; status[2] = 'error'; status[3] = 'pending' }
  if (state === 'CLOUD_RESPONSE_INVALID') { status[0] = 'complete'; status[1] = 'complete'; status[2] = 'complete'; status[3] = 'error' }
  if (state === 'BLOCKED_BY_GUARD') { status[1] = 'blocked'; status[2] = 'not-authorized' }
  return STEP_NAMES.map((name, index) => ({ name, status: status[index] }))
}

export function renderJourneySteps(container, state, validation, egressAttempts) {
  container.replaceChildren()
  for (const [index, step] of journeySteps(state, validation, egressAttempts).entries()) {
    const item = document.createElement('li')
    item.dataset.stepStatus = step.status
    if (step.status === 'current') item.setAttribute('aria-current', 'step')
    const number = document.createElement('span')
    number.className = 'step-number'
    number.textContent = String(index + 1).padStart(2, '0')
    const title = document.createElement('strong')
    title.textContent = step.name
    const detail = document.createElement('span')
    detail.textContent = step.status.replaceAll('-', ' ')
    item.append(number, title, detail)
    container.append(item)
  }
}

export function renderEvidenceView(container, evidence) {
  container.replaceChildren()
  if (!evidence) {
    const empty = document.createElement('p')
    empty.className = 'evidence-empty'
    empty.textContent = 'No receipt yet. Run the workbench and choose whether to authorize a cloud attempt. A local-only decision produces a receipt too.'
    container.append(empty)
    return
  }
  const fields = [
    ['Route', evidence.route, 'route'],
    ['Local engine evidence', provenanceLabel(evidence.localProvenance), 'graphSummary'],
    ['Cloud evidence', evidence.cloudProvenance ? provenanceLabel(evidence.cloudProvenance) : 'No cloud result', 'inferenceSource'],
    ['Delivery', evidence.delivery, 'delivery'],
    ['Total sender attempts', evidence.egressAttempts, 'egressAttempts'],
    ['Response validation', evidence.responseValidation, 'responseValidation'],
    ['Reviewed SHA-256', evidence.payloadHash, 'payloadHash'],
    ['Boundary SHA-256', evidence.boundaryPayloadHash ?? 'No sender attempt', 'boundaryPayloadHash'],
    ['Local hash comparison', evidence.payloadHashMatch === null ? 'Not applicable' : evidence.payloadHashMatch ? 'Match' : 'MISMATCH', 'payloadHashMatch'],
    ['Request header observation', 'Not independently observed; use DevTools', 'appCheck'],
  ]
  const list = document.createElement('dl')
  list.className = 'evidence-facts'
  for (const [name, value, key] of fields) {
    const row = document.createElement('div')
    const term = document.createElement('dt')
    term.textContent = name
    const definition = document.createElement('dd')
    definition.textContent = String(value ?? 'Unknown')
    const tag = document.createElement('small')
    tag.className = 'provenance-tag'
    tag.textContent = provenanceLabel(evidence.fieldProvenance[key] ?? EvidenceProvenance.UNVERIFIED)
    definition.append(tag)
    row.append(term, definition)
    list.append(row)
  }
  container.append(list)
}

export function renderJourneyEvents(container, history) {
  container.replaceChildren()
  for (const event of history) {
    const item = document.createElement('li')
    item.textContent = `${event.from} → ${event.to}`
    const tag = document.createElement('small')
    tag.textContent = 'LOCALLY OBSERVED'
    item.append(tag)
    container.append(item)
  }
  if (!history.length) {
    const empty = document.createElement('li')
    empty.textContent = 'No workbench events in this page session.'
    container.append(empty)
  }
}
