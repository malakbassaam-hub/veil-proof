// Local-only CDP smoke test. Blocks every non-loopback browser request BEFORE
// sending it. Never clicks App Check, G1 cloud, Nano or benchmark controls.
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { mkdtemp, readFile, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const origin = new URL(process.argv[2] ?? 'http://localhost:5173').origin
assert.ok(['localhost', '127.0.0.1'].includes(new URL(origin).hostname), 'Only a loopback test target is permitted')
const profile = await mkdtemp(join(tmpdir(), 'veil-proof-browser-'))
const executable = process.env.CHROME_PATH ?? 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'
const chrome = spawn(executable, [
  '--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check',
  '--disable-background-networking', '--disable-component-update', '--disable-sync',
  '--disable-extensions', '--disable-features=OptimizationHints,MediaRouter',
  '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1',
  '--remote-debugging-port=0', `--user-data-dir=${profile}`, 'about:blank',
], { windowsHide: true, stdio: 'ignore' })
chrome.on('error', () => {})
const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
let socket
let sessionId
let nextId = 0
const waiting = new Map()
const checks = []
const requests = []
const blocked = []
const errors = []
const consoleText = []
let downloadName = null
let downloadComplete = false

async function call(method, params = {}, targetSession = sessionId) {
  const id = ++nextId
  return new Promise((resolve, reject) => {
    const timeout = setTimeout(() => { waiting.delete(id); reject(new Error(`CDP timed out: ${method}`)) }, 15000)
    waiting.set(id, { resolve, reject, timeout })
    socket.send(JSON.stringify({ id, method, params, ...(targetSession ? { sessionId: targetSession } : {}) }))
  })
}

async function evaluate(expression) {
  const result = await call('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true })
  if (result.exceptionDetails) throw new Error('Browser evaluation failed; no unsanitized exception retained')
  return result.result.value
}

async function until(expression) {
  const limit = Date.now() + 10000
  while (Date.now() < limit) {
    if (await evaluate(expression)) return
    await delay(50)
  }
  throw new Error(`Browser state timed out: ${expression}`)
}

async function check(name, expression) {
  const pass = await evaluate(expression)
  checks.push({ name, pass: pass === true })
  assert.equal(pass, true, name)
}

try {
  let port
  const limit = Date.now() + 15000
  while (Date.now() < limit) {
    try { port = (await readFile(join(profile, 'DevToolsActivePort'), 'utf8')).split('\n')[0]; break } catch { await delay(100) }
  }
  assert.ok(port, 'Chrome remote debugging did not start')
  const version = await (await fetch(`http://127.0.0.1:${port}/json/version`)).json()
  socket = new WebSocket(version.webSocketDebuggerUrl)
  await new Promise((resolve, reject) => { socket.onopen = resolve; socket.onerror = reject })
  socket.onmessage = ({ data }) => {
    const event = JSON.parse(data)
    if (event.id) {
      const waiter = waiting.get(event.id)
      if (!waiter) return
      clearTimeout(waiter.timeout)
      waiting.delete(event.id)
      if (event.error) waiter.reject(new Error(event.error.message))
      else waiter.resolve(event.result)
      return
    }
    if (event.method === 'Fetch.requestPaused') {
      const { request, requestId } = event.params
      const url = new URL(request.url)
      if (url.origin !== origin) {
        blocked.push({ method: request.method, host: url.hostname })
        void call('Fetch.failRequest', { requestId, errorReason: 'BlockedByClient' }).catch(() => {})
      } else {
        requests.push({ method: request.method, path: url.pathname, body: request.postData ?? '' })
        void call('Fetch.continueRequest', { requestId }).catch(() => {})
      }
    }
    if (event.method === 'Runtime.exceptionThrown') errors.push('PAGE_EXCEPTION')
    if (event.method === 'Browser.downloadWillBegin') downloadName = event.params.suggestedFilename
    if (event.method === 'Browser.downloadProgress' && event.params.state === 'completed') downloadComplete = true
    if (event.method === 'Runtime.consoleAPICalled') {
      consoleText.push(event.params.args.map((arg) => typeof arg.value === 'string' ? arg.value : '').join(' '))
      if (event.params.type === 'error') errors.push('CONSOLE_ERROR')
    }
  }
  const { targetId } = await call('Target.createTarget', { url: 'about:blank' }, null)
  await call('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: profile, eventsEnabled: true }, null)
  sessionId = (await call('Target.attachToTarget', { targetId, flatten: true }, null)).sessionId
  await call('Runtime.enable')
  await call('Page.enable')
  await call('Network.enable')
  await call('Fetch.enable', { patterns: [{ urlPattern: '*', requestStage: 'Request' }] })
  await call('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1100, deviceScaleFactor: 1, mobile: false })
  await call('Page.navigate', { url: origin })
  await until('Boolean(document.querySelector("#journey-run"))')
  const desktopShot = await call('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false })
  const desktopScreenshotPath = join(profile, 'overview-desktop.png')
  await writeFile(desktopScreenshotPath, Buffer.from(desktopShot.data, 'base64'))
  await check('G1 blocked before App Check', 'document.querySelector("#cloud-run").disabled')
  await check('G2 blocked before review', 'document.querySelector("#journey-approve").disabled')
  if (await evaluate('Boolean(document.querySelector(".workspace-nav"))')) {
    await check('workspace navigation has five working section targets', 'Array.from(document.querySelectorAll(".workspace-nav a")).every(a=>document.querySelector(a.getAttribute("href"))) && document.querySelectorAll(".workspace-nav a").length === 6')
    await check('evidence starts empty without a fabricated receipt', 'document.querySelector("#evidence-view").textContent.includes("No receipt yet")')
  }
  await evaluate('document.querySelector("#journey-run").click()')
  await until('document.querySelector("#journey-status").textContent === "REVIEW"')
  await check('G2 7 pseudonymous nodes and 8 edges', '(()=>{const g=JSON.parse(document.querySelector("#journey-graph").textContent); return g.nodes.length===7 && g.edges.length===8})()')
  if (await evaluate('Boolean(document.querySelector("#journey-stepper"))')) {
    await check('stepper reflects review rather than cloud success', 'document.querySelector("#journey-stepper [aria-current]").textContent.includes("Review & consent") && document.querySelectorAll("#journey-stepper li")[2].dataset.stepStatus === "pending"')
  }
  await check('payload has no originals or map', '(()=>{const p=document.querySelector("#journey-payload").textContent; return !/Alice Alder|Cedar Labs|localMapping|rehydrationMap/.test(p)})()')
  await check('exact payload hash', '(async()=>{const p=document.querySelector("#journey-payload").textContent; const h=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(p)))).map(b=>b.toString(16).padStart(2,"0")).join(""); return h===document.querySelector("#journey-hash").textContent})()')
  await check('graph has seven keyboard nodes, eight directed edges and table rows', 'document.querySelectorAll(".graph-view g[tabindex]").length === 7 && document.querySelectorAll(".graph-view path[data-source]").length === 8 && document.querySelectorAll(".graph-table tbody tr").length === 8')
  await evaluate('document.querySelector(".graph-view g[tabindex]").focus()')
  await check('graph keyboard focus shows details', 'document.querySelector(".graph-view .result").textContent.includes("PERSON_001")')
  await evaluate('document.querySelector("#graph-show-originals").click()')
  await check('original labels toggle is local and leaves outgoing bytes unchanged', 'document.querySelector(".graph-table").textContent.includes("Alice Alder") && !document.querySelector("#journey-payload").textContent.includes("Alice Alder")')
  await evaluate('document.querySelector("#journey-approval").click()')
  await check('approval cannot bypass App Check', 'document.querySelector("#journey-approve").disabled')
  await evaluate('document.querySelector("#journey-deny").click()')
  await check('denial has deterministic provenance and no egress', '/Cloud payload sent: false/.test(document.querySelector("#journey-receipt").textContent) && /DETERMINISTIC-LOCAL/.test(document.querySelector("#journey-receipt").textContent)')
  await check('denial rehydrates locally', 'document.querySelector("#journey-receipt").textContent.includes("Alice Alder")')
  await check('sanitized receipt download enabled', '!document.querySelector("#journey-export").disabled')
  if (await evaluate('Boolean(document.querySelector("#evidence-view"))')) {
    await check('evidence shows local decision, deterministic provenance and no network attestation', '(()=>{const t=document.querySelector("#evidence-view").textContent;return t.includes("LOCAL_ONLY")&&t.includes("DETERMINISTIC-LOCAL")&&t.includes("NOT_ATTEMPTED")&&t.includes("Not independently observed")})()')
    await check('state history records actual denial', 'document.querySelector("#journey-events").textContent.includes("REVIEW → CONSENT_DENIED")')
  }
  await evaluate('document.querySelector("#journey-export").click()')
  const downloadLimit = Date.now() + 10000
  while (!downloadComplete && Date.now() < downloadLimit) await delay(50)
  assert.ok(downloadComplete && downloadName?.startsWith('veil-proof-evidence-'), 'Receipt download completed')
  const downloadedReceipt = JSON.parse(await readFile(join(profile, downloadName), 'utf8'))
  assert.equal(downloadedReceipt.cloudPayloadSent, false)
  assert.equal(downloadedReceipt.localProvenance, 'DETERMINISTIC_LOCAL')
  assert.doesNotMatch(JSON.stringify(downloadedReceipt), /Alice Alder|Cedar Labs|localMapping|rehydrationMap/)
  checks.push({ name: 'actual downloaded receipt is sanitized and deterministic', pass: true })
  await evaluate('document.querySelector("#journey-reset").click()')
  await check('reset clears receipt and consent', 'document.querySelector("#journey-status").textContent === "IDLE" && document.querySelector("#journey-receipt").textContent === "" && document.querySelector("#journey-export").disabled')
  if (await evaluate('Boolean(document.querySelector("#evidence-view"))')) {
    await check('reset clears evidence and event history', 'document.querySelector("#evidence-view").textContent.includes("No receipt yet") && !document.querySelector("#journey-events").textContent.includes("CONSENT_DENIED")')
  }
  await evaluate('(()=>{const e=document.querySelector("#document-input");e.value="Recovery canary: secret.person@example.test +1-202-555-0147";e.dispatchEvent(new Event("input",{bubbles:true}));document.querySelector("#document-inspect").click()})()')
  await check('document locally redacts email and phone', '!/secret.person@example.test|202-555-0147/.test(document.querySelector("#document-redacted").value)')
  await evaluate('document.querySelector("#document-revalidate").click()')
  await until('document.querySelector("#document-hash").textContent.length === 64')
  await evaluate('(()=>{const e=document.querySelector("#document-redacted");e.value+=" Edited";e.dispatchEvent(new Event("input",{bubbles:true}))})()')
  await check('editing invalidates hash and approval', 'document.querySelector("#document-hash").textContent === "" && document.querySelector("#document-approve").disabled')
  await evaluate('document.querySelector("#document-revalidate").click()')
  await until('document.querySelector("#document-hash").textContent.length === 64')
  await evaluate('document.querySelector("#document-approval").click();document.querySelector("#document-approve").click()')
  await until('document.querySelector("#document-approval").disabled')
  await check('pasted document cloud stays hard blocked', 'document.querySelector("#document-route-cloud").textContent.includes("CLOUD_BLOCKED")')
  const storage = await evaluate(`(async()=>{
    const databases = await indexedDB.databases();
    const rows=[];
    for(const db of databases){ const c=await new Promise((resolve,reject)=>{const r=indexedDB.open(db.name);r.onsuccess=()=>resolve(r.result);r.onerror=reject});
      for(const store of c.objectStoreNames){rows.push(await new Promise((resolve,reject)=>{const r=c.transaction(store).objectStore(store).getAll();r.onsuccess=()=>resolve(r.result);r.onerror=reject}))} c.close(); }
    const cacheRows=[];for(const key of await caches.keys()){const cache=await caches.open(key);for(const req of await cache.keys()){const res=await cache.match(req);cacheRows.push(await res.text())}}
    return {text:JSON.stringify({local:{...localStorage},session:{...sessionStorage},rows,cacheRows,cookies:document.cookie}),databases:databases.length,caches:(await caches.keys()).length,serviceWorkers:(await navigator.serviceWorker.getRegistrations()).length};})()`)
  const canaries = /Alice Alder|Cedar Labs|secret.person@example.test|202-555-0147/
  checks.push({ name: 'no originals in storage or cookies', pass: !canaries.test(storage.text) })
  assert.ok(!canaries.test(storage.text))
  assert.ok(!canaries.test(consoleText.join('\n')), 'Originals must not appear in console output')
  checks.push({ name: 'no originals in console', pass: true })
  for (const width of [1440, 900, 390]) {
    await call('Emulation.setDeviceMetricsOverride', { width, height: 1100, deviceScaleFactor: 1, mobile: false })
    await check(`no horizontal overflow at ${width}px`, 'document.documentElement.scrollWidth <= innerWidth')
  }
  await call('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] })
  await check('reduced motion disables button transition', 'parseFloat(getComputedStyle(document.querySelector(".button")).transitionDuration) < 0.001')
  await check('dark shell and light document palette', 'getComputedStyle(document.body).backgroundColor === "rgb(8, 14, 28)" && getComputedStyle(document.querySelector("#document-input")).backgroundColor === "rgb(243, 247, 255)"')
  await evaluate('document.activeElement?.blur()')
  await call('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9 })
  await call('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9 })
  await check('keyboard focus reaches a control', '/BUTTON|INPUT|TEXTAREA|A/.test(document.activeElement.tagName)')
  if (await evaluate('Boolean(document.querySelector(".workspace-nav"))')) {
    await evaluate('Array.from(document.querySelectorAll(".workspace-nav a")).find(a => a.hash === "#workbench").click()')
    await check('workbench navigation moves to its actual section', 'location.hash === "#workbench" && Math.abs(document.querySelector("#workbench").getBoundingClientRect().top) < 60')
  }
  const screenshot = await call('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false })
  const screenshotPath = join(profile, 'mobile-smoke.png')
  await writeFile(screenshotPath, Buffer.from(screenshot.data, 'base64'))
  assert.equal(errors.length, 0, 'Browser exceptions or console errors')
  assert.equal(blocked.length, 0, 'Unexpected external attempt (blocked before sending)')
  assert.ok(requests.every((r) => r.method === 'GET'), 'No POST/PUT/PATCH/DELETE')
  assert.ok(requests.every((r) => !canaries.test(r.body)))
  const report = {
    date: new Date().toISOString(), environment: version.Browser, origin,
    checks, passed: checks.filter((check) => check.pass).length, failed: checks.filter((check) => !check.pass).length,
    requests: requests.length, nonGetRequests: requests.filter((r) => r.method !== 'GET').length,
    externalAttemptsBlocked: blocked.length, modelRequests: 0, pageErrors: errors.length,
    storage: { databases: storage.databases, caches: storage.caches, serviceWorkers: storage.serviceWorkers, leaks: 0 },
    screenshotPath, desktopScreenshotPath, note: 'Local-only browser behavior. No App Check exchange, live model call, or Nano activation attempted.',
  }
  if (process.env.SMOKE_REPORT) await writeFile(process.env.SMOKE_REPORT, JSON.stringify(report, null, 2) + '\n')
  console.log(JSON.stringify(report, null, 2))
} finally {
  if (socket?.readyState === WebSocket.OPEN) {
    await call('Browser.close', {}, null).catch(() => {})
    socket.close()
  }
  chrome.kill()
}
