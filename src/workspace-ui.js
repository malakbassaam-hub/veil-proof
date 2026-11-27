import { EvidenceProvenance, provenanceLabel } from './evidence.js'
import { localAnalysisEngineLabel } from './local-analysis.js'

const STEP_NAMES = ['Inspect', 'Local First', 'Consent', 'Prove', 'Export PDF']

export function journeySteps(state, validation = 'NOT_CHECKED', egressAttempts = 0, exportAvailable = false) {
  const status = ['pending', 'pending', 'pending', 'pending', 'pending']
  const details = {}
  const exportStatus = exportAvailable ? 'current' : 'pending'
  if (state === 'IDLE') status[0] = 'current'
  if (state === 'LOCAL_RUNNING') { status[0] = 'complete'; status[1] = 'current' }
  if (state === 'LOCAL_DONE' || state === 'SANITIZING') { status[0] = 'complete'; status[1] = 'complete'; status[2] = 'current' }
  if (state === 'LOCAL_UNAVAILABLE') { status[0] = 'complete'; status[1] = 'unavailable'; details[1] = 'local model unavailable' }
  if (state === 'LOCAL_AI_RUNNING') { status[0] = 'complete'; status[1] = 'current'; status[2] = 'complete'; details[3] = 'on-device only' }
  if (state === 'LOCAL_AI_DONE') { status[0] = 'complete'; status[1] = 'complete'; status[2] = 'complete'; status[3] = 'complete'; status[4] = exportStatus; details[3] = 'local result validated' }
  if (state === 'REVIEW') { status[0] = 'complete'; status[1] = 'complete'; status[2] = 'current' }
  if (state === 'CONSENT_DENIED') { status[0] = 'complete'; status[1] = 'complete'; status[2] = 'complete'; status[3] = 'complete'; status[4] = exportStatus; details[3] = egressAttempts ? 'delivery unknown' : 'kept local' }
  if (state === 'SENDING') { status[0] = 'complete'; status[1] = 'complete'; status[2] = 'complete'; status[3] = 'current' }
  if (state === 'CLOUD_DONE') { status[0] = 'complete'; status[1] = 'complete'; status[2] = 'complete'; status[3] = 'current'; status[4] = exportStatus; details[3] = validation === 'VALIDATED' ? 'response validated' : 'validation not complete' }
  if (state === 'CLOUD_ERROR') { status[0] = 'complete'; status[1] = 'complete'; status[2] = 'complete'; status[3] = 'error'; status[4] = exportStatus; details[3] = 'delivery unknown' }
  if (state === 'CLOUD_RESPONSE_INVALID') { status[0] = 'complete'; status[1] = 'complete'; status[2] = 'complete'; status[3] = 'error'; status[4] = exportStatus; details[3] = 'response not trusted' }
  if (state === 'BLOCKED_BY_GUARD') { status[0] = 'complete'; status[1] = 'complete'; status[2] = 'blocked'; status[3] = 'not-authorized'; details[2] = 'blocked by guard' }
  return STEP_NAMES.map((name, index) => ({
    name,
    status: status[index],
    detail: details[index] ?? status[index].replaceAll('-', ' '),
  }))
}

export function renderJourneySteps(container, state, validation, egressAttempts, exportAvailable) {
  container.replaceChildren()
  for (const [index, step] of journeySteps(state, validation, egressAttempts, exportAvailable).entries()) {
    const item = document.createElement('li')
    item.dataset.stepStatus = step.status
    if (step.status === 'current') item.setAttribute('aria-current', 'step')
    const number = document.createElement('span')
    number.className = 'step-number'
    number.textContent = String(index + 1).padStart(2, '0')
    const title = document.createElement('strong')
    title.textContent = step.name
    const detail = document.createElement('span')
    detail.textContent = step.detail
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
    ['Privacy guard', evidence.privacyGuard ? `PASSED / ${evidence.privacyGuard.source}` : 'NOT INCLUDED', 'privacyGuard'],
    ['Request header observation', 'Not independently observed; use DevTools', 'appCheck'],
  ]
  const list = document.createElement('dl')
  let insertAt = 2
  if (evidence.analysisEngine) {
    fields.splice(insertAt++, 0, ['Local analysis engine', localAnalysisEngineLabel(evidence.analysisEngine), 'analysisEngine'])
  }
  if (evidence.fallback?.used) {
    fields.splice(insertAt++, 0, ['Local fallback', evidence.fallback.from + ' -> ' + evidence.fallback.to + ' (' + evidence.fallback.reason + ')', 'fallback'])
  }
  if (evidence.onDevice) {
    fields.splice(insertAt, 0, ['On-device reasoning (graph extraction stays deterministic)',
      evidence.onDevice.state + ' / ' + (evidence.onDevice.inferenceSource ?? 'No source result') + ' / ' + provenanceLabel(evidence.onDevice.provenance), 'onDevice'])
    fields.push(['Local model attribution / offline proof', 'Exact model version UNVERIFIED / offline proof NOT ESTABLISHED', 'onDevice'])
  }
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
