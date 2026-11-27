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
const printPdfPath = process.env.PRINT_PDF_PATH ?? join(profile, 'evidence-report.pdf')
const printScreenshotPath = process.env.PRINT_SCREENSHOT_PATH ?? join(profile, 'evidence-report-print.png')
const executable = process.env.CHROME_PATH ?? 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'
const chrome = spawn(executable, [
  '--headless=new', '--no-first-run', '--no-default-browser-check',
  '--disable-background-networking', '--disable-component-update', '--disable-sync',
  '--disable-extensions',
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
    const timeout = setTimeout(() => { waiting.delete(id); reject(new Error(`CDP timed out: ${method}`)) }, 45000)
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
  const limit = Date.now() + 60000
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
  await check('seven workspace tabs are present with seven panels', '(()=>{const tabs=[...document.querySelectorAll("[role=tab][data-tab]")];return tabs.length===7&&tabs.every(t=>document.querySelector(`[data-panel="${t.dataset.tab}"]`))&&new Set(tabs.map(t=>t.dataset.tab)).size===7})()')
  await check('overview is the only visible panel on load', 'document.querySelector("[data-panel=overview]").hidden===false && [...document.querySelectorAll("[data-panel]")].filter(p=>!p.hidden).length===1')
  await check('workbench and decision are separate panels', 'document.querySelector("#journey-review")?.closest("[data-panel]").dataset.panel==="workbench" && document.querySelector("#journey-decision-review")?.closest("[data-panel]").dataset.panel==="decision"')
  await check('evidence starts empty without a fabricated receipt', 'document.querySelector("#evidence-view").textContent.includes("No receipt yet")')
  await check('G1 blocked before App Check', 'document.querySelector("#cloud-run").disabled')
  await check('G2 blocked before review', 'document.querySelector("#journey-approve").disabled')
  await check('PDF export disabled without a receipt', 'document.querySelector("#journey-export-pdf").disabled')
  await check('workspace navigation has seven working tab targets', '(()=>{const tabs=[...document.querySelectorAll(".workspace-nav [role=tab][data-tab]")];return tabs.length===7&&tabs.every(t=>document.querySelector(`[data-panel="${t.dataset.tab}"]`))})()')
  await evaluate('document.querySelector("[data-tab=network]").click()')
  await until('Boolean(document.querySelector("#network-v3")?.shadowRoot.querySelector(".graph-node"))')
  await check('Living Network V3 retains 20 nodes and 32 source relations', '(()=>{const r=document.querySelector("#network-v3").shadowRoot;return r.querySelectorAll(".graph-node").length===20&&r.querySelectorAll(".graph-edge").length===32})()')
  await evaluate('document.querySelector("[data-tab=engine]").click()')
  await check('Engine Room is active for diagnostics', 'document.querySelector("[data-panel=engine]").hidden===false && location.hash==="#engine"')
  await check('manual model diagnostic controls are collapsed by default', '!document.querySelector("#local-benchmark-tools").open && !document.querySelector("#local-benchmark-run").checkVisibility()')
  await evaluate('document.querySelector("#local-benchmark-tools summary").focus()')
  await call('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Enter', code: 'Enter', text: '\r', unmodifiedText: '\r', windowsVirtualKeyCode: 13 })
  await call('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 })
  await check('keyboard opens diagnostics without starting a generation', 'document.querySelector("#local-benchmark-tools").open && document.querySelector("#local-benchmark-run").checkVisibility() && !document.querySelector("#local-benchmark-run").disabled && document.querySelector("#local-benchmark-status").textContent.startsWith("Ready.")')
  await call('Input.dispatchKeyEvent', { type: 'keyDown', key: ' ', code: 'Space', text: ' ', unmodifiedText: ' ', windowsVirtualKeyCode: 32 })
  await call('Input.dispatchKeyEvent', { type: 'keyUp', key: ' ', code: 'Space', windowsVirtualKeyCode: 32 })
  await check('keyboard closes diagnostics and hides generation buttons again', '!document.querySelector("#local-benchmark-tools").open && !document.querySelector("#local-benchmark-run-one").checkVisibility()')
  await evaluate('document.querySelector("[data-tab=overview]").click(); document.activeElement?.blur(); scrollTo({top:0,behavior:"instant"})')
  await check('overview returns with the benchmark still closed', 'document.querySelector("[data-panel=overview]").hidden===false && !document.querySelector("#local-benchmark-tools").open')
  await evaluate('document.documentElement.style.scrollBehavior="auto"; scrollTo(0,0); document.documentElement.scrollTop=0; document.body.scrollTop=0')
  // Screenshot setup: wait for a stable viewport after native keyboard scrolling.
  // Keep the actual top-of-page assertion; a fixed 150-ms sleep raced Chrome.
  await evaluate('(async()=>{let stable=0;const deadline=performance.now()+2000;while(performance.now()<deadline){scrollTo({top:0,behavior:"instant"});await new Promise(requestAnimationFrame);stable=scrollY===0?stable+1:0;if(stable>=10)return}throw Error("Screenshot viewport did not settle")})()')
  await check('overview screenshot starts at the true page top', 'scrollY === 0')
  const desktopShot = await call('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false })
  const desktopScreenshotPath = join(profile, 'overview-desktop.png')
  await writeFile(desktopScreenshotPath, Buffer.from(desktopShot.data, 'base64'))
  await evaluate('document.querySelector("#journey-run").click()')
  await until('document.querySelector("#journey-status").textContent === "REVIEW"')
  await check('G2 7 pseudonymous nodes and 8 edges', '(()=>{const g=JSON.parse(document.querySelector("#journey-graph").textContent); return g.nodes.length===7 && g.edges.length===8})()')
  if (await evaluate('Boolean(document.querySelector("#journey-stepper"))')) {
    await check('five-stage rail names the approved stages', 'JSON.stringify(Array.from(document.querySelectorAll("#journey-stepper strong")).map((node) => node.textContent)) === JSON.stringify(["Inspect", "Local First", "Consent", "Prove", "Export PDF"])')
    await check('stepper reflects review rather than cloud success', 'document.querySelector("#journey-stepper [aria-current]").textContent.includes("Consent") && document.querySelectorAll("#journey-stepper li")[2].dataset.stepStatus === "current" && document.querySelectorAll("#journey-stepper li")[3].dataset.stepStatus === "pending"')
  }
  await check('payload has no originals or map', '(()=>{const p=document.querySelector("#journey-payload").textContent; return !/Alice Alder|Cedar Labs|localMapping|rehydrationMap/.test(p)})()')
  await check('exact payload hash', '(async()=>{const p=document.querySelector("#journey-payload").textContent; const h=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(p)))).map(b=>b.toString(16).padStart(2,"0")).join(""); return h===document.querySelector("#journey-hash").textContent})()')
  await check('review splits Workbench graph from Decision bytes', 'document.querySelector("#journey-review").hidden===false && document.querySelector("#journey-decision-review").hidden===false && document.querySelector("#workbench-empty").hidden===true && document.querySelector("#workbench-review-cta").hidden===false && document.querySelector("#decision-empty").hidden===true')
  await evaluate('document.querySelector("[data-tab=workbench]").click()')
  await check('Workbench tab is active before graph interaction', 'document.querySelector("[data-panel=workbench]").hidden===false && location.hash==="#workbench"')
  await check('desktop panel actions stay compact', '(()=>{const b=document.querySelector("[data-panel=workbench] .panel-actions .button");if(!b)return false;const r=b.getBoundingClientRect();return r.width>0&&r.width<360})()')
  await check('graph has seven keyboard nodes, eight directed edges and table rows', 'document.querySelectorAll(".graph-view g[tabindex]").length === 7 && document.querySelectorAll(".graph-view path[data-source]").length === 8 && document.querySelectorAll(".graph-table tbody tr").length === 8')
  await check('graph nodes render at distinct positions inside the canvas', '(()=>{const s=document.querySelector(".graph-scroll").getBoundingClientRect();const c=[...document.querySelectorAll(".graph-view .graph-node .node-card")].map(n=>{const r=n.getBoundingClientRect();return{x:r.x+r.width/2,y:r.y+r.height/2,inside:r.left>=s.left-2&&r.top>=s.top-2&&r.right<=s.right+2&&r.bottom<=s.bottom+2}});return c.length===7&&new Set(c.map(p=>Math.round(p.x)+","+Math.round(p.y))).size===7&&c.every(p=>p.inside)})()')
  await evaluate('document.querySelector(".graph-view g[tabindex]").focus()')
  await check('graph keyboard focus shows details', 'document.querySelector(".graph-view .result").textContent.includes("PERSON_001")')
  await evaluate('document.querySelector("#graph-show-originals").click()')
  await check('original labels toggle is local and leaves outgoing bytes unchanged', 'document.querySelector(".graph-table").textContent.includes("Alice Alder") && !document.querySelector("#journey-payload").textContent.includes("Alice Alder")')
  await evaluate('document.querySelector("#workbench-review-cta button").click()')
  await check('Workbench next step opens Privacy Decision', 'document.querySelector("[data-panel=decision]").hidden===false && location.hash==="#decision"')
  await evaluate('document.querySelector("#journey-approval").click()')
  await check('approval cannot bypass App Check', 'document.querySelector("#journey-approve").disabled')
  await evaluate('document.querySelector("#journey-deny").click()')
  await check('denial has deterministic provenance and no egress', '/Cloud payload sent: false/.test(document.querySelector("#journey-receipt").textContent) && /DETERMINISTIC-LOCAL/.test(document.querySelector("#journey-receipt").textContent)')
  await check('denial rehydrates locally', 'document.querySelector("#journey-receipt").textContent.includes("Alice Alder")')
  await check('sanitized receipt download enabled', '!document.querySelector("#journey-export").disabled')
  await check('sanitized PDF enabled after denial', '!document.querySelector("#journey-export-pdf").disabled')
  await check('decision offers the evidence next step', 'document.querySelector("#decision-evidence-cta").hidden===false')
  await evaluate('document.querySelector("#decision-evidence-cta button").click()')
  await check('Decision next step opens Evidence & Reports', 'document.querySelector("[data-panel=evidence]").hidden===false && location.hash==="#evidence"')
  await check('print report root exists outside the app', 'document.querySelector("#print-report")?.parentElement === document.body && document.querySelector("#print-report").hidden')
  await evaluate('window.__printCalls=0; window.print=()=>{window.__printCalls++}')
  await evaluate('document.querySelector("#journey-export-pdf").click()')
  await check('PDF export invokes browser print once', 'window.__printCalls === 1')
  await check('print report is sanitized and receipt-backed', '(()=>{const p=document.querySelector("#print-report");const t=p.textContent;return !p.hidden && t.includes("Privacy & Relationship Analysis Report") && t.includes("Privacy guard: PASSED") && t.includes("Explicit limits") && !/Alice Alder|Cedar Labs|localMapping|rehydrationMap|CANARY/.test(t)})()')
  await check('raw local UI receipt still has the local canary', 'document.querySelector("#journey-receipt").textContent.includes("Alice Alder")')
  await call('Emulation.setDeviceMetricsOverride', { width: 794, height: 1123, deviceScaleFactor: 1, mobile: false })
  await call('Emulation.setEmulatedMedia', { media: 'print' })
  await check('print media hides the app and shows the report', 'getComputedStyle(document.querySelector("#app")).display === "none" && getComputedStyle(document.querySelector("#print-report")).display === "block"')
  await check('print report includes all required sections', 'document.querySelectorAll("#print-report .print-section").length === 6 && document.querySelector("#print-report").textContent.includes("App Check") && document.querySelector("#print-report").textContent.includes("offline operation")')
  await check('print report includes the sanitized graph', 'document.querySelectorAll("#print-report .print-graph-node").length === 7 && document.querySelectorAll("#print-report .print-graph-edge").length === 8 && document.querySelector("#print-report .print-graph-svg")?.getAttribute("aria-label") === "Sanitized pseudonymous relationship graph"')
  await check('print graph edges and labels clear unrelated nodes', '(()=>{const svg=document.querySelector("#print-report .print-graph-svg");const boxes=[...svg.querySelectorAll(".print-graph-node")].map(g=>{const r=g.querySelector("rect");return{id:g.querySelector("title").textContent,x:+r.getAttribute("x"),y:+r.getAttribute("y"),w:+r.getAttribute("width"),h:+r.getAttribute("height")}});const inside=(p,b,pad)=>p.x>b.x-pad&&p.x<b.x+b.w+pad&&p.y>b.y-pad&&p.y<b.y+b.h+pad;for(const path of svg.querySelectorAll(".print-graph-edge")){const len=path.getTotalLength();for(let i=1;i<20;i++){const p=path.getPointAtLength(len*i/20);if(boxes.some(b=>b.id!==path.dataset.source&&b.id!==path.dataset.target&&inside(p,b,2)))return false}}for(const label of svg.querySelectorAll(".print-graph-edge-label")){const b=label.getBBox();if(boxes.some(n=>b.x<n.x+n.w+2&&b.x+b.width>n.x-2&&b.y<n.y+n.h+2&&b.y+b.height>n.y-2))return false}return true})()')
  const printMetrics = await call('Page.getLayoutMetrics')
  const printSize = printMetrics.cssContentSize
  const printShot = await call('Page.captureScreenshot', {
    format: 'png',
    captureBeyondViewport: true,
    clip: { x: 0, y: 0, width: printSize.width, height: printSize.height, scale: 1 },
  })
  await writeFile(printScreenshotPath, Buffer.from(printShot.data, 'base64'))
  const pdf = await call('Page.printToPDF', {
    printBackground: true,
    preferCSSPageSize: true,
    displayHeaderFooter: false,
    generateTaggedPDF: true,
  })
  const pdfBuffer = Buffer.from(pdf.data, 'base64')
  await writeFile(printPdfPath, pdfBuffer)
  assert.equal(pdfBuffer.subarray(0, 5).toString(), '%PDF-', 'Sample PDF has a PDF header')
  assert.ok(pdfBuffer.length > 10000, 'Sample PDF is non-trivial')
  assert.ok(!/Alice Alder|Cedar Labs|localMapping|rehydrationMap|CANARY/.test(pdfBuffer.toString('latin1')), 'Sample PDF raw bytes exclude canaries')
  checks.push({ name: 'sample PDF is a non-trivial, sanitized PDF artifact', pass: true })
  const pdfPages = (pdfBuffer.toString('latin1').match(/\/Type\s*\/Page[^s]/g) ?? []).length
  checks.push({ name: 'sample PDF stays within three pages', pass: pdfPages > 0 && pdfPages <= 3 })
  assert.ok(pdfPages > 0 && pdfPages <= 3, `Sample PDF page count is ${pdfPages}`)
  await call('Emulation.setEmulatedMedia', { media: '' })
  await call('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1100, deviceScaleFactor: 1, mobile: false })
  await evaluate('window.dispatchEvent(new Event("afterprint"))')
  await check('print report cleans up after print', 'document.querySelector("#print-report").hidden && document.querySelector("#print-report").textContent === ""')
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
  await check('reset clears receipt, PDF gating and consent', 'document.querySelector("#journey-status").textContent === "IDLE" && document.querySelector("#journey-receipt").textContent === "" && document.querySelector("#journey-export").disabled && document.querySelector("#journey-export-pdf").disabled')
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
  await evaluate('document.querySelector("[data-tab=overview]").click(); document.querySelector("[data-tab=overview]").focus()')
  await call('Input.dispatchKeyEvent', { type: 'keyDown', key: 'ArrowRight', code: 'ArrowRight', windowsVirtualKeyCode: 39 })
  await call('Input.dispatchKeyEvent', { type: 'keyUp', key: 'ArrowRight', code: 'ArrowRight', windowsVirtualKeyCode: 39 })
  await check('keyboard arrow moves to the next tab and panel', 'document.activeElement?.dataset.tab === "network" && document.querySelector("[data-tab=network]").getAttribute("aria-selected") === "true" && document.querySelector("[data-panel=network]").hidden === false && location.hash === "#network"')
  await evaluate('document.querySelector("[data-tab=workbench]").click()')
  await check('workbench tab shows its own panel without scrolling the old page', 'location.hash === "#workbench" && document.querySelector("[data-panel=workbench]").hidden === false && document.querySelector("[data-panel=evidence]").hidden === true')
  await evaluate('document.querySelector("[data-tab=decision]").click()')
  await until('location.hash === "#decision"')
  await evaluate('history.back()')
  await until('location.hash === "#workbench" && document.querySelector("[data-panel=workbench]").hidden === false')
  await check('browser Back restores the previous workspace tab', 'document.querySelector("[data-tab=workbench]").getAttribute("aria-selected") === "true"')
  await evaluate('history.forward()')
  await until('location.hash === "#decision" && document.querySelector("[data-panel=decision]").hidden === false')
  await check('browser Forward restores the next workspace tab', 'document.querySelector("[data-tab=decision]").getAttribute("aria-selected") === "true"')
  await evaluate('document.querySelector("[data-tab=workbench]").click()')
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
    screenshotPath, desktopScreenshotPath, printScreenshotPath, printPdfPath,
    pdfBytes: (await readFile(printPdfPath)).length,
    note: 'Local-only browser behavior. No App Check exchange, live model call, or Nano activation attempted.',
  }
  if (process.env.SMOKE_REPORT) await writeFile(process.env.SMOKE_REPORT, JSON.stringify(report, null, 2) + '\n')
  console.log(JSON.stringify(report, null, 2))
} finally {
  if (socket?.readyState === WebSocket.OPEN) {
    await Promise.race([call('Browser.close', {}, null).catch(() => {}), delay(1500)])
  }
  for (const waiter of waiting.values()) { clearTimeout(waiter.timeout); waiter.reject(new Error('Owned local smoke browser closed')) }
  waiting.clear()
  socket?.close()
  chrome.kill()
}
