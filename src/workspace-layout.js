import { WORKSPACE_TABS } from './workspace-tabs.js'

const TAB_LABELS = Object.freeze({
  overview: ['Overview', 'Overview'],
  network: ['Living Network', 'Network'],
  workbench: ['Workbench', 'Workbench'],
  decision: ['Privacy Decision', 'Privacy'],
  evidence: ['Evidence & Reports', 'Evidence'],
  verify: ['Verification', 'Verify'],
  engine: ['Engine Room', 'Engine'],
})

function node(tag, className, text) {
  const element = document.createElement(tag)
  if (className) element.className = className
  if (text !== undefined) element.textContent = text
  return element
}

function makePanel(id) {
  const panel = node('section', 'workspace-panel')
  panel.id = `panel-${id}`
  panel.dataset.panel = id
  panel.setAttribute('role', 'tabpanel')
  panel.setAttribute('aria-labelledby', `tab-${id}`)
  panel.tabIndex = 0
  panel.hidden = id !== 'overview'
  panel.setAttribute('aria-hidden', String(id !== 'overview'))
  return panel
}

function panelHeader(kicker, title, text, actions = []) {
  const header = node('header', 'panel-header')
  header.append(
    node('p', 'eyebrow', kicker),
    node('h1', '', title),
    node('p', 'intro', text),
  )
  if (actions.length) {
    const row = node('div', 'panel-actions')
    for (const [label, target, style] of actions) {
      const button = node('button', `button ${style}`, label)
      button.type = 'button'
      button.dataset.goto = target
      row.append(button)
    }
    header.append(row)
  }
  return header
}

function overviewCard({ kicker, title, text, states, action, target, className = '' }) {
  const card = node('article', `overview-card ${className}`.trim())
  card.append(node('p', 'step', kicker), node('h2', '', title), node('p', '', text))
  for (const [label, id, initial] of states) {
    const row = node('div', 'overview-state')
    row.append(node('span', '', label), node('strong', '', initial))
    row.querySelector('strong').id = id
    card.append(row)
  }
  const button = node('button', 'button button-dark', action)
  button.type = 'button'
  button.dataset.goto = target
  card.append(button)
  return card
}

function replaceNavigation() {
  const nav = document.querySelector('.workspace-nav')
  if (!nav) return
  const brand = node('button', 'workspace-brand')
  brand.type = 'button'
  brand.dataset.goto = 'overview'
  brand.setAttribute('aria-label', 'VEIL PROOF overview')
  brand.innerHTML = '<img src="/veil-proof.svg" alt="" width="31" height="31"><span>VEIL PROOF</span>'

  const tablist = node('div', 'workspace-tabs')
  tablist.setAttribute('role', 'tablist')
  tablist.setAttribute('aria-label', 'Product areas')
  tablist.dataset.workspaceTabs = ''
  for (const id of WORKSPACE_TABS) {
    const [label, short] = TAB_LABELS[id]
    const tab = node('button', `workspace-tab${id === 'overview' ? ' is-active' : ''}`)
    tab.type = 'button'
    tab.id = `tab-${id}`
    tab.dataset.tab = id
    tab.setAttribute('role', 'tab')
    tab.setAttribute('aria-controls', `panel-${id}`)
    tab.setAttribute('aria-selected', String(id === 'overview'))
    tab.tabIndex = id === 'overview' ? 0 : -1
    tab.append(
      node('span', 'tab-label', label),
      node('span', 'tab-label-short', short),
      node('span', 'tab-state'),
    )
    tab.querySelector('.tab-state').dataset.tabState = ''
    tab.querySelector('.tab-state').setAttribute('aria-hidden', 'true')
    tablist.append(tab)
  }

  const version = node('span', 'workspace-version', 'SYNTHETIC WORKSPACE')
  version.append(node('span', '', 'Source available / live gates independent'))
  nav.replaceChildren(brand, tablist, version)
}

function moveActions(header) {
  for (const link of header.querySelectorAll('a[href^="#"]')) {
    const target = link.getAttribute('href').slice(1)
    link.dataset.goto = target
  }
}

function buildOverview() {
  const panel = makePanel('overview')
  const header = document.querySelector('#overview')
  const summary = document.querySelector('.summary')
  if (header) {
    moveActions(header)
    panel.append(header)
  }
  if (summary) panel.append(summary)

  const grid = node('section', 'overview-grid')
  grid.setAttribute('aria-label', 'Session snapshot')
  grid.append(
    overviewCard({
      kicker: '01 / THE CASE',
      title: 'A synthetic case with a real boundary.',
      text: 'Explicit local rules turn a fictional note into a grounded graph. The original context stays in this page; no generative model is required for the graph.',
      states: [
        ['Local stage', 'overview-case-status', 'NOT STARTED'],
        ['Graph', 'overview-graph-status', 'NOT ANALYZED'],
      ],
      action: 'Open Workbench',
      target: 'workbench',
    }),
    overviewCard({
      kicker: '02 / THE LIVING NETWORK',
      title: 'Twenty entities. Thirty-two reasons.',
      text: 'A separate authored V3 case lets you follow each relationship back to the sentence that supports it. It is not the consent-bound workbench graph.',
      states: [['Evidence explorer', 'overview-network-status', '20 NODES / 32 RELATIONSHIPS']],
      action: 'Explore Living Network',
      target: 'network',
    }),
    overviewCard({
      kicker: '03 / THE DECISION',
      title: 'One boundary. One receipt.',
      text: 'Review the exact bytes, keep the case local, or authorize one sender attempt. Every path leaves a sanitized receipt you can inspect and export.',
      states: [
        ['Decision', 'overview-decision-status', 'WAITING FOR REVIEW'],
        ['Receipt', 'overview-receipt-status', 'NO RECEIPT YET'],
        ['Route', 'overview-route-status', 'NOT DECIDED'],
      ],
      action: 'Review Privacy Decision',
      target: 'decision',
    }),
  )
  panel.append(grid)

  const jump = node('section', 'overview-jump')
  jump.innerHTML = '<div><strong>Judge route</strong><p>Overview → Workbench → Privacy Decision → Evidence &amp; Reports. Open Verification or Engine Room only when you want the independent checks.</p></div>'
  const button = node('button', 'button button-accent', 'Start with the Workbench →')
  button.type = 'button'
  button.dataset.goto = 'workbench'
  jump.append(button)
  panel.append(jump)
  return panel
}

function buildNetwork() {
  const panel = makePanel('network')
  panel.append(
    panelHeader(
      'LIVING NETWORK / V3',
      'See the case as a living network.',
      'Explore a fictional consortium with 20 entities and 32 explicit, source-backed relationships. Follow a connection back to the sentence that supports it. This case is separate from the workbench consent graph.',
      [['Open Workbench', 'workbench', 'button-accent'], ['Review the decision', 'decision', 'button-dark']],
    ),
  )
  const mount = node('div')
  mount.id = 'network-mount'
  panel.append(mount)
  panel.append(
    node(
      'p',
      'panel-note',
      'Exploring this network grants no cloud authorization. V3 filters and animations only change emphasis; the reviewed evidence does not change.',
    ),
  )
  return panel
}

function buildWorkbench() {
  const panel = makePanel('workbench')
  panel.append(
    panelHeader(
      'WORKBENCH / LOCAL ANALYSIS',
      'Build the graph. Keep the context.',
      'Analyze a clearly labeled synthetic case with explicit local rules. Inspect the grounded graph and its supporting source before you move to the consent decision.',
      [['Open Privacy Decision', 'decision', 'button-dark'], ['Inspect verification', 'verify', 'button-dark']],
    ),
  )

  const workbench = document.querySelector('#workbench')
  if (!workbench) return panel

  const heading = workbench.querySelector('.card-heading')
  if (heading) {
    const step = heading.querySelector('.step')
    const title = heading.querySelector('h2')
    if (step) step.textContent = '01 / LOCAL ANALYSIS'
    if (title) title.textContent = 'Analyze locally. See what the graph knows.'
  }
  const description = workbench.querySelector(':scope > p')
  if (description) {
    description.textContent =
      'The local engine is deterministic and runs only on the approved synthetic case. The graph is evidence-backed, pseudonymized, leak-scanned, and hashed before any consent decision. No cloud sender is called from this panel.'
  }

  const metadata = node('details', 'workbench-metadata')
  metadata.innerHTML = '<summary>Engine and request details</summary>'
  for (const detail of [...workbench.querySelectorAll(':scope > .detail')]) metadata.append(detail)
  if (description) description.after(metadata)

  const fixture = node('details', 'fixture-preview')
  fixture.innerHTML = '<summary>Read the approved synthetic case <span>Local only</span></summary>'
  const sourceBlock = document.querySelector('#journey-source')?.closest('.data-block')
  if (sourceBlock) fixture.append(sourceBlock)
  metadata.after(fixture)

  const statusLine = node('p', 'workbench-status-line')
  statusLine.id = 'workbench-status-line'
  statusLine.setAttribute('aria-live', 'polite')
  statusLine.textContent = 'Start with local analysis. Cloud routing never starts automatically.'
  fixture.after(statusLine)

  const run = document.querySelector('#journey-run')
  if (run) run.textContent = 'Analyze synthetic case'

  const empty = node('div', 'workbench-empty')
  empty.id = 'workbench-empty'
  empty.innerHTML = '<div class="empty-glyph" aria-hidden="true"><span></span><i></i><span></span><i></i><span></span></div><div><h3>Your source becomes a grounded graph.</h3><p>Start the local analysis to reveal relationships supported by the source. No model request is sent.</p></div><small>LOCAL PROCESSING / ZERO CLOUD EGRESS</small>'
  const result = document.querySelector('#journey-result')
  if (result) result.after(empty)

  const review = document.querySelector('#journey-review')
  const visualGraph = document.querySelector('#journey-visual-graph')
  const structuredBlock = document.querySelector('#journey-graph')?.closest('.data-block')
  if (visualGraph && structuredBlock) {
    const structured = node('details', 'structured-graph')
    structured.innerHTML = '<summary>Inspect the structured graph</summary>'
    structured.append(structuredBlock)
    visualGraph.after(structured)
  }

  const reviewNext = node('div', 'review-next')
  reviewNext.id = 'workbench-review-cta'
  reviewNext.hidden = true
  reviewNext.innerHTML = '<p><strong>The graph is ready.</strong> Exact outgoing bytes, the SHA-256 binding, and the consent controls live in Privacy Decision.</p>'
  const reviewButton = node('button', 'button button-accent', 'Review exact bytes and decide →')
  reviewButton.type = 'button'
  reviewButton.dataset.goto = 'decision'
  reviewNext.append(reviewButton)
  if (review) review.after(reviewNext)

  panel.append(workbench)

  const tool = node('details', 'workbench-tool')
  tool.innerHTML = '<summary>Inspect a plain-text document locally <span>Optional / cloud blocked</span></summary>'
  const documentCard = document.querySelector('.document-card')
  if (documentCard) tool.append(documentCard)
  panel.append(tool)

  return panel
}

function buildDecision() {
  const panel = makePanel('decision')
  panel.append(
    panelHeader(
      'PRIVACY DECISION / HUMAN APPROVAL',
      'Review the bytes. Make the call.',
      'The five-stage journey keeps one reviewed payload in memory. Keep it local, ask the on-device model, or explicitly authorize one cloud sender attempt. Opening this tab never authorizes anything.',
      [['Back to Workbench', 'workbench', 'button-dark'], ['Open Evidence', 'evidence', 'button-dark']],
    ),
  )

  const card = node('section', 'card decision-card')
  card.id = 'journey-decision'
  card.setAttribute('aria-labelledby', 'decision-title')
  const heading = node('div', 'card-heading')
  const titleBlock = node('div')
  titleBlock.innerHTML = '<p class="step">02 / CONSENT &amp; DELIVERY</p><h2 id="decision-title">Review the exact bytes. Then decide.</h2>'
  const status = node('span', 'status pending', 'WAITING')
  status.id = 'decision-status'
  heading.append(titleBlock, status)
  card.append(heading)
  card.append(
    node(
      'p',
      '',
      'Consent is bound to the exact pseudonymous payload and its SHA-256. The original labels and rehydration map stay in this page and are never part of the reviewed bytes.',
    ),
  )

  const stepper = document.querySelector('#journey-stepper')
  if (stepper) card.append(stepper)

  const empty = node('div', 'decision-empty')
  empty.id = 'decision-empty'
  empty.innerHTML = '<h3>No reviewed payload yet.</h3><p>Run the local analysis first. The exact bytes and consent controls appear here only after the graph passes local validation and the leak scan.</p>'
  const emptyButton = node('button', 'button button-accent', 'Open Workbench →')
  emptyButton.type = 'button'
  emptyButton.dataset.goto = 'workbench'
  empty.append(emptyButton)
  card.append(empty)

  const review = node('div')
  review.id = 'journey-decision-review'
  review.hidden = true
  const guidance = node('p', 'decision-guidance')
  guidance.id = 'decision-guidance'
  guidance.textContent = 'Run the local analysis in Workbench. Nothing leaves this page until you review the exact bytes and make a separate decision.'
  review.append(guidance)

  const bytes = node('div', 'decision-bytes')
  const payload = document.querySelector('#journey-payload')
  const payloadBlock = payload?.closest('.data-block')
  if (payloadBlock) bytes.append(payloadBlock)
  const hashRow = document.querySelector('.journey-hash-row')
  if (hashRow) bytes.append(hashRow)
  review.append(bytes)
  const comparisonGrid = document.querySelector('.journey-graph-grid')
  if (comparisonGrid && comparisonGrid.children.length === 0) comparisonGrid.remove()

  const guard = document.querySelector('#journey-guard')
  if (guard) review.append(guard)
  const localPanel = document.querySelector('.on-device-panel')
  if (localPanel) review.append(localPanel)
  const approval = document.querySelector('#journey-approval')?.closest('label')
  if (approval) review.append(approval)
  const actions = document.querySelector('.journey-actions')
  if (actions) review.append(actions)

  const evidenceCta = node('div', 'review-next')
  evidenceCta.id = 'decision-evidence-cta'
  evidenceCta.hidden = true
  evidenceCta.innerHTML = '<p><strong>The decision is recorded.</strong> Inspect the sanitized receipt, download the canonical JSON, or print the PDF report.</p>'
  const evidenceButton = node('button', 'button button-accent', 'Open Evidence & Reports →')
  evidenceButton.type = 'button'
  evidenceButton.dataset.goto = 'evidence'
  evidenceCta.append(evidenceButton)
  review.append(evidenceCta)

  for (const selector of ['#journey-retry-review', '#journey-reset']) {
    const control = document.querySelector(selector)
    if (control) review.append(control)
  }
  card.append(review)
  panel.append(card)
  return panel
}

function buildEvidence() {
  const panel = makePanel('evidence')
  panel.append(
    panelHeader(
      'EVIDENCE & REPORTS',
      'The decision leaves a receipt.',
      'The JSON receipt is the canonical machine-readable artifact. The PDF is a human-readable, sanitized projection of the same reviewed decision. Neither one is network attestation.',
      [['Verify this evidence →', 'verify', 'button-accent'], ['Back to Privacy Decision', 'decision', 'button-dark'], ['Run a new journey', 'workbench', 'button-dark']],
    ),
  )

  const evidence = document.querySelector('#evidence')
  if (evidence) {
    const title = evidence.querySelector('#evidence-title')
    if (title) title.textContent = 'Inspect the receipt.'
    const returnLink = evidence.querySelector('a[href="#workbench"]')
    if (returnLink) {
      const button = node('button', 'button button-dark', 'Return to Workbench and start a new journey ↑')
      button.type = 'button'
      button.dataset.goto = 'workbench'
      returnLink.replaceWith(button)
    }
    panel.append(evidence)
  }

  const report = node('section', 'card report-card')
  report.setAttribute('aria-labelledby', 'report-title')
  report.innerHTML = '<div class="card-heading"><div><p class="step">REPORT / SANITIZED PROJECTION</p><h2 id="report-title">Export what the app actually recorded.</h2></div><span class="status deterministic">RECEIPT-BACKED</span></div><p>The JSON receipt is canonical. The PDF omits original labels, exact payload bytes, prompts, tokens, raw errors, and the rehydration map.</p>'

  const receipt = document.querySelector('#journey-receipt')
  if (receipt) report.append(receipt)
  const actions = node('div', 'report-actions')
  for (const selector of ['#journey-export', '#journey-export-pdf']) {
    const control = document.querySelector(selector)
    if (control) actions.append(control)
  }
  report.append(actions)
  const printNote = document.querySelector('#journey-print-note')
  if (printNote) report.append(printNote)
  panel.append(report)
  return panel
}

function buildVerify() {
  const panel = makePanel('verify')
  panel.append(
    panelHeader(
      'VERIFICATION / INDEPENDENT CHECKS',
      'Inspect the boundary yourself.',
      'Use DevTools, the downloaded JSON receipt, and the local browser checks to verify the claims you care about. This page does not treat an app audit as independent network attestation.',
      [['Open Evidence', 'evidence', 'button-dark'], ['Open Engine Room', 'engine', 'button-dark']],
    ),
  )
  const verify = document.querySelector('#verify')
  if (verify) {
    const title = verify.querySelector('#verify-title')
    if (title) title.textContent = 'Check what leaves.'
    panel.append(verify)
  }
  const disclosure = document.querySelector('#disclosure')
  if (disclosure) {
    const title = disclosure.querySelector('#disclosure-title')
    if (title) title.textContent = 'A prototype with explicit boundaries.'
    panel.append(disclosure)
  }
  const actions = node('div', 'verify-actions')
  for (const [label, target] of [['Open the Workbench', 'workbench'], ['Open Evidence & Reports', 'evidence'], ['Open Engine Room', 'engine']]) {
    const button = node('button', 'button button-dark', label)
    button.type = 'button'
    button.dataset.goto = target
    actions.append(button)
  }
  panel.append(actions)
  return panel
}

function buildEngine() {
  const panel = makePanel('engine')
  panel.append(
    panelHeader(
      'ENGINE ROOM / TECHNICAL DIAGNOSTICS',
      'The machinery, separated from the story.',
      'Independent integration checks, cloud-boundary diagnostics, redaction checks, and the manual on-device benchmark live here. These controls are not part of the deterministic judging route.',
      [['Back to Verification', 'verify', 'button-dark'], ['Back to Workbench', 'workbench', 'button-dark']],
    ),
  )
  const attribution = node('p', 'note', 'No optional local analysis attempted in this journey. Graph extraction is deterministic.')
  attribution.id = 'engine-local-analysis'
  attribution.setAttribute('aria-live', 'polite')
  panel.append(attribution)
  const room = node('section', 'engine-room')
  const grid = document.querySelector('.test-grid')
  if (grid) room.append(grid)
  const benchmark = node('section', 'engine-benchmark')
  benchmark.id = 'engine-benchmark-mount'
  const aside = document.querySelector('aside[aria-labelledby="local-benchmark-title"]')
  if (aside) {
    benchmark.append(aside)
  } else {
    benchmark.innerHTML = `
      <details id="local-benchmark-tools">
        <summary>Advanced: manual on-device model diagnostics</summary>
        <p>Not part of the deterministic judging demo. These controls request real model generations: one attempt or up to ten sequential attempts. Open deliberately only for an authorized diagnostic; no generation runs when this section opens.</p>
        <h2 id="local-benchmark-title">Manual Local Benchmark</h2>
        <button id="local-benchmark-run-one" type="button">Run 1 Local Benchmark Attempt</button>
        <button id="local-benchmark-run" type="button">Run 10 Local Benchmark Attempts</button>
        <button id="local-benchmark-export" type="button" disabled>Download Sanitized Results</button>
        <p id="local-benchmark-status" role="status" aria-live="polite">Ready. The benchmark runs only when you click the button.</p>
        <pre id="local-benchmark-single-result" aria-live="polite"></pre>
      </details>`
  }
  room.append(benchmark)
  panel.append(room)
  return panel
}

export function buildWorkspaceLayout() {
  replaceNavigation()

  const main = document.querySelector('#main-content')
  if (!main) return
  const footer = main.querySelector('footer')
  const panels = [
    buildOverview(),
    buildNetwork(),
    buildWorkbench(),
    buildDecision(),
    buildEvidence(),
    buildVerify(),
    buildEngine(),
  ]
  main.replaceChildren(...panels)
  if (footer) main.append(footer)
}
