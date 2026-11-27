// Real Chrome interactions against a loopback-only page; no mocked model/transport results.
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import path from 'node:path'
import { createHash } from 'node:crypto'
import { openLocalBrowser } from './local-browser.mjs'
import { comparePNG } from './png-compare.mjs'
const origin = process.argv[2] ?? 'http://127.0.0.1:5197'
const record = process.argv.includes('--record')
const base = path.resolve('docs/screenshots/2026-11-21/living-v2-regression')
const out = path.resolve('docs/screenshots/2026-11-22/v3-v2-retained')
await fs.mkdir(base, { recursive: true }); await fs.mkdir(out, { recursive: true })
const b = await openLocalBrowser(origin), checks = [], shots = [], comparisons = []
const check = async (name, expression) => {
  console.log('CHECK ' + name); const value = await b.evaluate(expression), pass = value === true
  checks.push({ name, pass }); assert.equal(value, true, name)
}
const key = async (key, code = key, modifiers = 0) => {
  await b.call('Input.dispatchKeyEvent', { type: 'keyDown', key, code, modifiers })
  await b.call('Input.dispatchKeyEvent', { type: 'keyUp', key, code, modifiers })
}
async function shot(name, width, height, selector, pixel = false) {
  await b.viewport(width, height)
  await b.evaluate('document.querySelector(' + JSON.stringify(selector) + ').scrollIntoView({behavior:"instant",block:"start"})')
  await b.delay(250)
  const file = path.join(out, name + '.png'); await b.screenshot(file)
  shots.push({ file: path.relative(process.cwd(), file), width, height, sha256: createHash('sha256').update(await fs.readFile(file)).digest('hex') })
  if (pixel) {
    const baseline = path.join(base, name + '.png')
    if (record) await fs.copyFile(file, baseline)
    else {
      const diff = comparePNG(await fs.readFile(file), await fs.readFile(baseline))
      comparisons.push({ name, ...diff })
      assert.ok(diff.changedPixelFraction < .015 && diff.meanChannelDifference < 1.5, 'Screenshot regression: ' + name)
    }
  }
}
const nodePoint = async selector => b.evaluate('(()=>{const n=document.querySelector(' + JSON.stringify(selector) + '),r=n.getBoundingClientRect();return{x:r.x+r.width/2,y:r.y+r.height/2}})()')
async function drag(from, to) {
  await b.call('Input.dispatchMouseEvent', { type: 'mousePressed', button: 'left', buttons: 1, clickCount: 1, ...from })
  for (let i = 1; i <= 8; i++) await b.call('Input.dispatchMouseEvent', { type: 'mouseMoved', button: 'left', buttons: 1, x: from.x + (to.x - from.x) * i / 8, y: from.y + (to.y - from.y) * i / 8 })
  await b.call('Input.dispatchMouseEvent', { type: 'mouseReleased', button: 'left', buttons: 0, clickCount: 1, ...to })
  await b.delay(100)
}
function measureContrast() {
  const rgb = s => s.startsWith('#') ? [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16)) : (s.match(/[\d.]+/g) || []).slice(0, 3).map(Number)
  const lum = c => c.map(v => { v /= 255; return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4 }).reduce((sum, v, i) => sum + v * [.2126, .7152, .0722][i], 0)
  const pair = (name, fg, bg) => { const a = lum(rgb(fg)), b = lum(rgb(bg)); return { name, foreground: fg, background: bg, ratio: (Math.max(a, b) + .05) / (Math.min(a, b) + .05) } }
  const html = [['intro', '.intro', '#080E1C'], ['step name', '.journey-stepper strong', '#111D32'], ['status line', '.workbench-status-line', '#16243E'], ['graph provenance', '.graph-provenance', '#111E36'], ['source quote', '.graph-source-quote', '#F3F7FF'], ['source note', '.graph-source-note', '#12213A'], ['graph help', '.graph-help', '#111E36'], ['consent caption', '.consent-lock small', '#15233C'], ['payload', '.comparison-paper pre', '#F3F7FF']]
  const rows = html.map(([name, selector, bg]) => pair(name, getComputedStyle(document.querySelector(selector)).color, bg))
  rows.push(pair('node label', getComputedStyle(document.querySelector('.graph-node .node-label')).fill, getComputedStyle(document.querySelector('.graph-node .node-card')).fill))
  rows.push(pair('edge label', getComputedStyle(document.querySelector('.graph-edge-label text')).fill, getComputedStyle(document.querySelector('.graph-edge-label rect')).fill))
  return rows
}
try {
  await b.call('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] })
  for (const [width, height, name] of [[1440, 1000, 'desktop'], [900, 1100, 'tablet'], [390, 1000, 'mobile']]) {
    await shot(name + '-hero', width, height, '#overview', true)
    await check('no document overflow at ' + width, 'document.documentElement.scrollWidth<=innerWidth')
    await check('body and primary CTA remain legible at ' + width, 'parseFloat(getComputedStyle(document.querySelector(".intro")).fontSize)>=17&&parseFloat(getComputedStyle(document.querySelector("#journey-run")).fontSize)>=16')
  }
  await b.viewport(1440, 1100)
  await b.evaluate('document.querySelector("#journey-run").click()')
  await b.until('document.querySelector("#journey-status").textContent==="REVIEW"')
  await b.evaluate('globalThis.__approvedText=document.querySelector("#journey-payload").textContent;globalThis.__approvedHash=document.querySelector("#journey-hash").textContent;globalThis.__initialPositions=[...document.querySelectorAll(".graph-node")].map(n=>[n.dataset.nodeId,n.dataset.x,n.dataset.y]);globalThis.__graph=JSON.parse(document.querySelector("#journey-graph").textContent)')
  const initialPositions = await b.evaluate('__initialPositions')
  await check('real graph nodes and directed edges exactly match reviewed data', 'document.querySelectorAll(".graph-node").length===__graph.nodes.length&&[...document.querySelectorAll(".graph-edge")].every((n,i)=>n.dataset.source===__graph.edges[i].source&&n.dataset.target===__graph.edges[i].target)')
  await check('approved fixture routes have no reported obstacle or label collision', 'document.querySelector(".graph-scroll").dataset.routingWarnings==="0"')
  await check('reduced motion disables both node and edge entrance', 'getComputedStyle(document.querySelector(".graph-node-art")).animationName==="none"&&getComputedStyle(document.querySelector(".graph-edge")).animationName==="none"')
  await check('reduced motion preserves distinct SVG node positions', '(()=>{const nodes=[...document.querySelectorAll(".graph-node")];return nodes.every(n=>{const m=n.getCTM(),p=new DOMPoint(0,0).matrixTransform(m),c=JSON.parse(document.querySelector(".graph-scroll").dataset.camera);return Math.abs(p.x-(Number(n.dataset.x)*c.k+c.x))<1&&Math.abs(p.y-(Number(n.dataset.y)*c.k+c.y))<1})})()')
  await check('workbench step names are at least 16px', '[...document.querySelectorAll(".journey-stepper strong")].every(n=>parseFloat(getComputedStyle(n).fontSize)>=16)')
  await check('desktop wordmark is 20 to 24px', '(()=>{const s=parseFloat(getComputedStyle(document.querySelector(".workspace-brand")).fontSize);return s>=20&&s<=24})()')
  await shot('desktop-graph', 1440, 1100, '#journey-visual-graph', true)
  await b.evaluate('document.querySelector(".graph-node").focus()')
  await check('selection includes only actual connected edges and neighbors', '(()=>{const id=document.activeElement.dataset.nodeId,edges=__graph.edges.filter(e=>e.source===id||e.target===id),neighbors=new Set(edges.flatMap(e=>[e.source,e.target]));return document.querySelectorAll(".graph-edge.is-linked").length===edges.length&&[...document.querySelectorAll(".graph-node")].every(n=>n.classList.contains("is-muted")===!neighbors.has(n.dataset.nodeId))})()')
  await check('inspector exact type direction and pseudonymous excerpt match selected real edge', '(()=>{const i=Number(document.querySelector(".graph-relationship[aria-pressed=true]").dataset.edgeIndex),e=__graph.edges[i];return document.querySelector(".graph-source-quote").textContent===e.evidence&&document.querySelector(".graph-evidence-statement").textContent===e.source+" → "+e.type+" → "+e.target})()')
  await shot('desktop-selected', 1440, 1100, '#journey-visual-graph', true)
  await shot('desktop-source-evidence', 1440, 1000, '.graph-inspector', true)
  await b.evaluate('document.querySelectorAll(".graph-relationship")[1].click()')
  await check('switching evidence highlights the matching actual edge', 'Number(document.querySelector(".graph-relationship[aria-pressed=true]").dataset.edgeIndex)===[...document.querySelectorAll(".graph-edge")].findIndex(n=>n.classList.contains("is-inspected"))')
  await b.evaluate('document.querySelector(".graph-node").focus()')
  await key('ArrowRight')
  await check('arrow moves focus to another real node', 'document.activeElement.dataset.nodeId==="PERSON_002"')
  await key('Enter')
  await check('keyboard selection is exposed with aria-pressed', 'document.activeElement.getAttribute("aria-pressed")==="true"')
  await key('Escape')
  await check('Escape clears selection and related edge focus', 'document.querySelectorAll(".graph-node.is-selected,.graph-edge.is-linked").length===0')
  await b.evaluate('document.querySelector(".graph-node").focus();globalThis.__beforeMove=document.querySelector(".graph-node").dataset.x')
  await key('ArrowRight', 'ArrowRight', 1)
  await check('Alt+arrow moves a node without altering graph data', 'Number(document.querySelector(".graph-node").dataset.x)===Number(__beforeMove)+20&&document.querySelector("#journey-payload").textContent===__approvedText')
  await b.evaluate('document.querySelector("[data-action=reset]").click();document.querySelector(".graph-scroll").scrollIntoView({behavior:"instant",block:"center"})')
  await b.delay(150)
  await check('Reset restores positions and clears selection', 'JSON.stringify([...document.querySelectorAll(".graph-node")].map(n=>[n.dataset.nodeId,n.dataset.x,n.dataset.y]))===JSON.stringify(__initialPositions)&&document.querySelectorAll(".graph-node.is-selected").length===0')
  const canvas = await b.evaluate('(()=>{const r=document.querySelector(".graph-scroll").getBoundingClientRect();return{x:r.x+35,y:r.y+35}})()')
  await b.evaluate('globalThis.__beforePan=JSON.parse(document.querySelector(".graph-scroll").dataset.camera)')
  await drag(canvas, { x: canvas.x + 65, y: canvas.y + 40 })
  await check('actual pointer drag pans camera', '(()=>{const c=JSON.parse(document.querySelector(".graph-scroll").dataset.camera);return Math.abs(c.x-__beforePan.x-65)<1&&Math.abs(c.y-__beforePan.y-40)<1})()')
  await b.evaluate('globalThis.__beforeZoom=JSON.parse(document.querySelector(".graph-scroll").dataset.camera).k')
  await b.call('Input.dispatchMouseEvent', { type: 'mouseWheel', deltaX: 0, deltaY: -150, x: canvas.x + 120, y: canvas.y + 100 })
  await b.delay(100)
  await check('actual wheel zoom changes camera scale', 'JSON.parse(document.querySelector(".graph-scroll").dataset.camera).k>__beforeZoom')
  await b.evaluate('document.querySelector("[data-action=reset]").click();document.querySelector(".graph-scroll").scrollIntoView({behavior:"instant",block:"center"})')
  await b.delay(100)
  const point = await nodePoint('.graph-node')
  await b.evaluate('globalThis.__nodeBeforeDrag=document.querySelector(".graph-node").dataset.x;globalThis.__edgeBeforeDrag=document.querySelector(".graph-edge").getAttribute("d")')
  await drag(point, { x: point.x + 45, y: point.y + 15 })
  await check('actual node drag changes ephemeral position and reroutes edges', 'Number(document.querySelector(".graph-node").dataset.x)>Number(__nodeBeforeDrag)+20&&document.querySelector(".graph-edge").getAttribute("d")!==__edgeBeforeDrag')
  await b.evaluate('globalThis.__movedPositions=[...document.querySelectorAll(".graph-node")].map(n=>[n.dataset.nodeId,n.dataset.x,n.dataset.y]);document.querySelector("[data-action=fit]").click()')
  await check('Fit changes camera without discarding dragged positions', 'JSON.stringify([...document.querySelectorAll(".graph-node")].map(n=>[n.dataset.nodeId,n.dataset.x,n.dataset.y]))===JSON.stringify(__movedPositions)')
  await b.evaluate('document.querySelector(".graph-scroll").focus();globalThis.__keyboardPan=JSON.parse(document.querySelector(".graph-scroll").dataset.camera).x')
  await key('ArrowRight')
  await check('keyboard canvas pan works', 'JSON.parse(document.querySelector(".graph-scroll").dataset.camera).x===__keyboardPan-50')
  await key('+', 'Equal'); await key('Home')
  await b.evaluate('document.querySelector("[data-action=labels]").click()')
  await check('labels toggle hides only presentation labels', '[...document.querySelectorAll(".graph-edge-label")].every(n=>n.style.display==="none")&&document.querySelectorAll(".graph-edge").length===8')
  await b.evaluate('document.querySelector("[data-action=labels]").click();document.querySelector("[data-action=reset]").click();document.querySelector(".graph-node-chooser button").click();document.querySelector("#graph-show-originals").click()')
  await check('original source excerpt is grounded exactly in the local source document', 'document.querySelector("#journey-source").textContent.includes(document.querySelector(".graph-source-quote").textContent)&&document.querySelector(".graph-source-label").textContent.startsWith("Exact original")&&document.querySelector(".graph-inspector h3").textContent==="Alice Alder"')
  await check('local alias/source display preserves exact approved payload and hash', 'document.querySelector("#journey-payload").textContent===__approvedText&&document.querySelector("#journey-hash").textContent===__approvedHash&&!__approvedText.includes("Alice Alder")')
  await b.evaluate('document.querySelector(".graph-table-details").open=true')
  await check('accessible table contains every exact directed edge and source excerpt', 'document.querySelectorAll(".graph-table tbody tr").length===__graph.edges.length&&[...document.querySelectorAll(".graph-table tbody tr")].every(r=>r.cells.length===4&&r.cells[3].textContent.length>0)')
  await check('source and engine provenance remains scoped to local observations', 'document.querySelector(".graph-provenance").textContent.includes("locally observed")&&!document.querySelector(".graph-inspector").textContent.includes("Nano")')
  await b.evaluate('document.querySelector(".graph-table-details").open=false;document.querySelector("#graph-show-originals").click();document.querySelector("[data-action=reset]").click()')
  for (const [width, height, name] of [[900, 1100, 'tablet'], [390, 1100, 'mobile']]) {
    await shot(name + '-graph', width, height, '#journey-visual-graph', true)
    await check('responsive graph has no document overflow at ' + width, 'document.documentElement.scrollWidth<=innerWidth')
    await b.evaluate('document.querySelector(".graph-node-chooser button").click()')
    await shot(name + '-selected', width, height, '#journey-visual-graph', true)
    await shot(name + '-source-evidence', width, height, '.graph-inspector', true)
    await b.evaluate('document.querySelector(".graph-scroll").scrollIntoView({behavior:"instant",block:"center"});globalThis.__responsiveScale=JSON.parse(document.querySelector(".graph-scroll").dataset.camera).k;document.querySelector("[data-action=zoom-in]").click()')
    await check('responsive zoom increases actual camera scale at ' + width, 'JSON.parse(document.querySelector(".graph-scroll").dataset.camera).k>__responsiveScale')
    await b.evaluate('document.querySelector("[data-action=source]").click()')
    await check('Source shortcut moves keyboard focus to readable evidence at ' + width, 'document.activeElement.classList.contains("graph-inspector")')
    await b.evaluate('document.querySelector("[data-action=reset]").click()')
  }
  await shot('mobile-consent', 390, 1100, '.consent-lock')
  const contrast = await b.evaluate('(' + measureContrast.toString() + ')()')
  assert.ok(contrast.every(r => r.ratio >= 4.5), 'Essential sampled text contrast')
  checks.push({ name: '11 sampled essential text contrast pairs meet 4.5:1', pass: true })
  const storage = await b.evaluate('(async()=>({local:JSON.stringify({...localStorage}),session:JSON.stringify({...sessionStorage}),cookie:document.cookie,databases:await indexedDB.databases(),caches:await caches.keys(),workers:(await navigator.serviceWorker.getRegistrations()).length}))()')
  assert.equal(storage.local, '{}'); assert.equal(storage.session, '{}'); assert.equal(storage.cookie, ''); assert.equal(storage.databases.length, 0); assert.equal(storage.caches.length, 0); assert.equal(storage.workers, 0)
  checks.push({ name: 'positions, originals and graph state never persisted to browser storage', pass: true })
  await b.evaluate('document.querySelector("#journey-deny").click()')
  await check('real local denial retains zero sender attempts', 'document.querySelector("#journey-receipt").textContent.includes("Total sender attempts: 0")')
  await b.call('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'no-preference' }] })
  await b.viewport(1440, 1100); await b.evaluate('window.__vpReloadMarker=true'); await b.call('Page.reload', { ignoreCache: true }); await b.until('window.__vpReloadMarker!==true&&document.readyState==="complete"&&Boolean(document.querySelector("#journey-run"))')
  await b.evaluate('document.querySelector("#journey-run").click()'); await b.until('document.querySelector("#journey-status").textContent==="REVIEW"')
  await check('normal motion has staggered finite entrance on actual nodes and edges', '(()=>{const a=document.querySelectorAll(".graph-node-art"),e=document.querySelectorAll(".graph-edge");return getComputedStyle(a[0]).animationName==="network-node-in"&&getComputedStyle(a[0]).animationDelay!==getComputedStyle(a[1]).animationDelay&&getComputedStyle(e[0]).animationIterationCount==="1"})()')
  await check('reload starts from original ephemeral node positions', 'JSON.stringify([...document.querySelectorAll(".graph-node")].map(n=>[n.dataset.nodeId,n.dataset.x,n.dataset.y]))===' + JSON.stringify(JSON.stringify(initialPositions)))
  const changedData = await b.evaluate('(async()=>{const{renderGraphView,disposeGraphView}=await import("/src/graph-view.js");const original=JSON.parse(document.querySelector("#journey-graph").textContent);const edges=original.edges.slice(0,2),ids=new Set(edges.flatMap(e=>[e.source,e.target])),subset={nodes:original.nodes.filter(n=>ids.has(n.id)),edges};const host=document.createElement("div");host.className="graph-view living-graph";host.setAttribute("aria-label","Local view regression using validated graph subset");document.querySelector("#workbench").append(host);renderGraphView(host,{safeGraph:subset,localGraph:subset});const first=host.querySelectorAll(".graph-node").length===subset.nodes.length&&host.querySelectorAll(".graph-edge").length===2;renderGraphView(host,{safeGraph:{nodes:subset.nodes.slice(0,1),edges:[]},localGraph:{nodes:subset.nodes.slice(0,1),edges:[]}});const second=host.querySelectorAll(".graph-node").length===1&&host.querySelectorAll(".graph-edge").length===0;disposeGraphView(host);const disposed=host.childElementCount===0;host.remove();return{first,second,disposed}})()')
  assert.deepEqual(changedData, { first: true, second: true, disposed: true })
  checks.push({ name: 'renderer updates from validated graph subsets and disposes deleted data/observers', pass: true })
  assert.equal(b.errors.length, 0); assert.equal(b.blocked.length, 0); assert.ok(b.requests.every(r => r.method === 'GET'))
  const report = { date: new Date().toISOString(), mode: record ? 'BASELINE_RECORD' : 'REGRESSION_COMPARE', browser: b.version, checks, passed: checks.length, screenshots: shots, comparisons, contrast, storage, pageErrors: b.errors, externalAttempts: b.blocked, modelRequests: 0, scope: 'Actual local Chrome input, camera, node geometry, exact evidence, responsive screenshots and storage checks. No model/cloud results are mocked or invoked.' }
  await fs.writeFile('docs/reports/evidence/2026-11-22-v3-v2-graph-' + (record ? 'baseline' : 'qa') + '.json', JSON.stringify(report, null, 2))
  console.log(JSON.stringify({ passed: report.passed, pixelCases: comparisons.length, screenshots: shots.length, externalAttempts: b.blocked, pageErrors: b.errors, contrastMinimum: Math.min(...contrast.map(r => r.ratio)) }, null, 2))
} finally { await b.close() }
