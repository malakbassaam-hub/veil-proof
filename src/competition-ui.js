// Presentation only: no SDK, network, persistence or consent decisions.
import { setTabStatus, tabToneForState } from './workspace-tabs.js'

const STATE_LABELS = {
  IDLE: 'NOT STARTED',
  LOCAL_RUNNING: 'ANALYZING LOCALLY',
  LOCAL_DONE: 'LOCAL GRAPH READY',
  SANITIZING: 'BINDING EXACT BYTES',
  REVIEW: 'DECISION READY',
  CONSENT_DENIED: 'KEPT LOCAL',
  SENDING: 'SENDER ACTIVE',
  CLOUD_DONE: 'CLOUD RESULT',
  CLOUD_ERROR: 'SENDER FAILED',
  CLOUD_RESPONSE_INVALID: 'RESPONSE INVALID',
  BLOCKED_BY_GUARD: 'BLOCKED BY GUARD',
  LOCAL_UNAVAILABLE: 'LOCAL UNAVAILABLE',
  LOCAL_AI_RUNNING: 'LOCAL ANALYSIS ACTIVE',
  LOCAL_AI_DONE: 'LOCAL ANALYSIS COMPLETE',
}

const GUIDANCE = {
  IDLE: 'Run the local analysis in Workbench. Nothing leaves this page until you review the exact bytes and make a separate decision.',
  LOCAL_RUNNING: 'The synthetic case is being analyzed locally. Cloud routing cannot start from this state.',
  LOCAL_DONE: 'The local graph is ready. The app is binding the sanitized bytes to a fresh consent request.',
  SANITIZING: 'The exact outgoing payload is being prepared, leak-scanned, hashed, and bound to consent.',
  REVIEW: 'Inspect the exact outgoing payload and SHA-256. Approving authorizes one sender attempt; denying keeps the case local and still produces a receipt.',
  CONSENT_DENIED: 'You kept the case local. No new cloud sender was called; any earlier delivery remains explicitly recorded in the receipt.',
  SENDING: 'One explicitly authorized sender attempt is in progress. Delivery remains unknown until the sender returns.',
  CLOUD_DONE: 'The sender returned. Check response validation and provenance before trusting any returned edge.',
  CLOUD_ERROR: 'The sender failed. Delivery is unknown and no automatic retry occurs; another attempt requires a fresh review and approval.',
  CLOUD_RESPONSE_INVALID: 'A response returned but did not validate against the reviewed graph. No edge is presented as grounded.',
  BLOCKED_BY_GUARD: 'The privacy guard stopped the attempt before the sender. Nothing was transmitted.',
  LOCAL_UNAVAILABLE: 'The local route could not complete. No cloud fallback occurs automatically.',
  LOCAL_AI_RUNNING: 'One bounded local analysis is running. Graph extraction remains deterministic and cloud stays unauthorized.',
  LOCAL_AI_DONE: 'A valid local result was rehydrated on this device. Engine attribution is shown in Evidence & Reports; exact model version and offline proof remain unverified.',
}

export function enhanceWorkspace() {
  const version = document.querySelector('.workspace-version')
  if (version) {
    version.innerHTML = 'SYNTHETIC WORKSPACE <span>Source available / live gates independent</span>'
  }
  const footer = document.querySelector('footer')
  if (footer && !footer.querySelector('.footer-signature')) {
    footer.insertAdjacentHTML(
      'afterbegin',
      '<div class="footer-signature">VEIL PROOF <span>Privacy you can prove.</span></div>',
    )
  }
  setTabStatus('network', 'ready', '20 nodes / 32 relationships')
  setTabStatus('verify', 'ready', 'Independent checks')
  setTabStatus('engine', 'idle', 'Technical diagnostics')
  setTabStatus('overview', 'idle')
  setTabStatus('workbench', 'idle')
  setTabStatus('decision', 'idle')
  setTabStatus('evidence', 'idle')
}

function setText(id, text) {
  const element = document.getElementById(id)
  if (element) element.textContent = text
}

function graphLabel() {
  const value = document.getElementById('journey-graph')?.textContent
  if (!value) return 'NOT ANALYZED'
  try {
    const graph = JSON.parse(value)
    if (!Array.isArray(graph.nodes) || !Array.isArray(graph.edges)) return 'NOT ANALYZED'
    return `${graph.nodes.length} nodes / ${graph.edges.length} relationships`
  } catch {
    return 'NOT ANALYZED'
  }
}

export function updateWorkspaceState(state, receipt) {
  const tone = tabToneForState(state)
  const fallbackUsed = state === 'LOCAL_AI_DONE' && receipt?.fallback?.used === true
  const label = fallbackUsed ? 'LOCAL ANALYSIS COMPLETE' : (STATE_LABELS[state] ?? state)
  setTabStatus('overview', tone, label)
  setTabStatus('workbench', tone, label)
  setTabStatus('decision', state === 'REVIEW' ? 'ready' : tone, label)
  setTabStatus('evidence', receipt ? 'ready' : 'idle', receipt ? 'Receipt ready' : 'No receipt')

  const attempts = receipt?.egressAttempts ?? 0
  const hero = document.getElementById('hero-boundary-status')
  if (hero) {
    hero.textContent =
      state === 'LOCAL_AI_RUNNING' ? 'Local analysis active / cloud not authorized'
        : state === 'LOCAL_AI_DONE' ? (fallbackUsed ? 'Local analysis complete / deterministic engine' : 'Local analysis complete / cloud not authorized')
          : state === 'SENDING' ? 'One explicitly authorized sender attempt'
            : state === 'CLOUD_DONE' ? 'Response received / inspect validation'
              : state === 'CLOUD_ERROR' ? 'Sender failed / delivery unknown'
                : state === 'CLOUD_RESPONSE_INVALID' ? 'Response received / validation failed'
                  : state === 'CONSENT_DENIED'
                    ? (attempts ? 'Kept local / earlier delivery unknown' : 'Kept local / no sender attempt')
                    : state === 'REVIEW' ? 'Review ready / no new request authorized'
                      : 'No cloud attempt authorized'
    const visual = hero.closest('.visual-status')
    if (visual) visual.dataset.tone = /ERROR|INVALID|BLOCKED/.test(state) ? 'warning' : 'local'
  }

  const bench = document.getElementById('workbench')
  if (bench) bench.dataset.journeyState = state
  const guidance = fallbackUsed
    ? 'Local analysis completed with the deterministic engine after the built-in model was unavailable or did not produce a verified result. No cloud sender was called; Gemini Nano is not claimed.'
    : (GUIDANCE[state] ?? label)
  setText('workbench-status-line', guidance)
  setText('decision-guidance', guidance)
  setText('decision-status', label)
  setText('overview-case-status', label)
  setText('overview-decision-status', label)
  setText('overview-graph-status', graphLabel())
  setText('overview-receipt-status', receipt ? 'RECEIPT READY' : 'NO RECEIPT YET')
  setText('overview-route-status', receipt?.route ?? 'NOT DECIDED')
  const decisionStatus = document.getElementById('decision-status')
  if (decisionStatus) {
    const className = tone === 'ready' ? 'deterministic'
      : tone === 'active' || tone === 'idle' ? 'pending'
        : tone
    decisionStatus.className = `status ${className}`
  }

  const log = bench?.querySelector('.journey-log')
  if (log && /ERROR|INVALID|BLOCKED/.test(state)) log.open = true
}
