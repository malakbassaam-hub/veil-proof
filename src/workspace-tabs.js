export const WORKSPACE_TABS = Object.freeze([
  'overview',
  'network',
  'workbench',
  'decision',
  'evidence',
  'verify',
  'engine',
])

const HASH_ALIASES = Object.freeze({
  overview: 'overview',
  network: 'network',
  'network-v3': 'network',
  workbench: 'workbench',
  decision: 'decision',
  evidence: 'evidence',
  verify: 'verify',
  disclosure: 'verify',
  engine: 'engine',
})

let controller = null

export function normalizeTabId(value) {
  return HASH_ALIASES[String(value ?? '').replace(/^#/, '')] ?? 'overview'
}

export function nextTabIndex(index, key, length = WORKSPACE_TABS.length) {
  if (!Number.isInteger(index) || index < 0 || index >= length) return 0
  if (key === 'Home') return 0
  if (key === 'End') return length - 1
  if (key === 'ArrowRight' || key === 'ArrowDown') return (index + 1) % length
  if (key === 'ArrowLeft' || key === 'ArrowUp') return (index - 1 + length) % length
  return index
}

export function tabToneForState(state) {
  if (['CLOUD_DONE', 'LOCAL_AI_DONE'].includes(state)) return 'pass'
  if (state === 'CONSENT_DENIED') return 'ready'
  if (state === 'REVIEW') return 'ready'
  if (state === 'CLOUD_ERROR' || state === 'CLOUD_RESPONSE_INVALID') return 'fail'
  if (state === 'BLOCKED_BY_GUARD' || state === 'LOCAL_UNAVAILABLE') return 'blocked'
  if (['LOCAL_RUNNING', 'SANITIZING', 'SENDING', 'LOCAL_AI_RUNNING'].includes(state)) return 'active'
  return 'idle'
}

function ensureAnnouncer() {
  let announcer = document.querySelector('#workspace-tab-announcer')
  if (announcer) return announcer
  announcer = document.createElement('p')
  announcer.id = 'workspace-tab-announcer'
  announcer.className = 'sr-only'
  announcer.setAttribute('aria-live', 'polite')
  document.querySelector('#main-content')?.prepend(announcer)
  return announcer
}

function tabButtons() {
  return [...document.querySelectorAll('[role="tab"][data-tab]')]
}

function panelFor(id) {
  return document.querySelector(`[data-panel="${id}"]`)
}

function tabFor(id) {
  return document.querySelector(`[role="tab"][data-tab="${id}"]`)
}

function focusPanel(id) {
  const panel = panelFor(id)
  if (!panel) return
  const heading = panel.querySelector('h1, h2, [data-panel-heading]')
  if (!heading) {
    panel.focus({ preventScroll: true })
    return
  }
  heading.setAttribute('tabindex', '-1')
  heading.focus({ preventScroll: true })
}

function writeHash(id) {
  const next = `#${id}`
  if (location.hash === next) return
  try {
    history.pushState(null, '', next)
  } catch {
    // A restricted file/embedded context may reject history updates.
  }
}

export function initWorkspaceTabs({ onChange } = {}) {
  const tabs = tabButtons()
  if (!tabs.length) return null
  const announcer = ensureAnnouncer()
  let active = normalizeTabId(location.hash)
  let previous = active

  function activate(id, { focusTab = false, focus = false, updateHash = true, announce = true } = {}) {
    const next = normalizeTabId(id)
    previous = active
    active = next
    for (const tab of tabs) {
      const selected = tab.dataset.tab === next
      tab.setAttribute('aria-selected', String(selected))
      tab.tabIndex = selected ? 0 : -1
      tab.classList.toggle('is-active', selected)
      if (selected && focusTab) tab.focus({ preventScroll: true })
    }
    for (const panel of document.querySelectorAll('[data-panel]')) {
      const selected = panel.dataset.panel === next
      panel.hidden = !selected
      panel.setAttribute('aria-hidden', String(!selected))
    }
    if (updateHash) writeHash(next)
    if (announce && previous !== next) {
      announcer.textContent = `${tabFor(next)?.querySelector('.tab-label')?.textContent ?? next} tab selected.`
    }
    if (focus) focusPanel(next)
    onChange?.(next, previous)
    return next
  }

  for (const tab of tabs) {
    tab.addEventListener('click', () => activate(tab.dataset.tab))
  }

  document.querySelector('[data-workspace-tabs]')?.addEventListener('keydown', (event) => {
    const current = event.target.closest('[role="tab"][data-tab]')
    if (!current) return
    const index = tabs.indexOf(current)
    const next = nextTabIndex(index, event.key, tabs.length)
    if (next === index) return
    event.preventDefault()
    activate(tabs[next].dataset.tab, { focusTab: true })
  })

  document.addEventListener('click', (event) => {
    const target = event.target.closest('[data-goto]')
    if (!target) return
    event.preventDefault()
    activate(target.dataset.goto, { focus: true })
  })

  window.addEventListener('hashchange', () => {
    const next = normalizeTabId(location.hash)
    if (next !== active) activate(next, { updateHash: false })
  })

  activate(active, { updateHash: false, announce: false })
  controller = { activate, get active() { return active } }
  return controller
}

export function activateWorkspaceTab(id, options) {
  return controller?.activate(id, options)
}

export function setTabStatus(id, tone, label = '') {
  const tab = tabFor(id)
  if (!tab) return
  tab.dataset.tone = tone
  tab.dataset.stateLabel = label
  const dot = tab.querySelector('[data-tab-state]')
  if (dot) dot.textContent = ''
}

export function getActiveWorkspaceTab() {
  return controller?.active ?? null
}
