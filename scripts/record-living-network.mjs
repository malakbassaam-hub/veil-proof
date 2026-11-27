// Silent real UI take, recorded from actual Chrome compositor frames. No service/model controls.
import fs from 'node:fs/promises'
import path from 'node:path'
import { openLocalBrowser } from './local-browser.mjs'
const b = await openLocalBrowser(process.argv[2] ?? 'http://127.0.0.1:5197')
const stages = []; let started = 0
let busy = false, painted = 0, frames = 0, unsubscribe, active = false
const mark = async (name, expression, hold) => {
  stages.push({ name, atSeconds: Math.round((performance.now() - started) / 100) / 10 })
  if (expression) await b.evaluate(expression)
  await b.delay(Math.max(0, hold - (performance.now() - started)))
  if (active) {
    const shot = await b.call('Page.captureScreenshot', { format: 'jpeg', quality: 95, captureBeyondViewport: false })
    await b.evaluate('window.__vpPaint(' + JSON.stringify(shot.data) + ')'); painted++
  }
}
try {
  await b.viewport(1600, 900)
  await b.call('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'no-preference' }] })
  await b.evaluate('document.querySelector("#journey-run").scrollIntoView({behavior:"instant",block:"center"})')
  const setup = await b.evaluate('(()=>{const c=document.createElement("canvas");c.width=1600;c.height=900;const ctx=c.getContext("2d"),chunks=[];const type=["video/webm;codecs=vp8","video/webm"].find(t=>MediaRecorder.isTypeSupported(t));if(!type)return false;const recorder=new MediaRecorder(c.captureStream(15),{mimeType:type,videoBitsPerSecond:5000000});window.__vpPaint=async data=>{const image=await createImageBitmap(new Blob([Uint8Array.from(atob(data),v=>v.charCodeAt(0))],{type:"image/jpeg"}));ctx.drawImage(image,0,0,1600,900);image.close();return true};window.__vpStop=()=>new Promise(resolve=>{recorder.onstop=async()=>{const blob=new Blob(chunks,{type});const r=new FileReader();r.onload=()=>resolve({data:r.result.split(",")[1],bytes:blob.size,mime:type});r.readAsDataURL(blob)};recorder.stop()});recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)};recorder.start(200);return type})()')
  if (!setup) throw Error('Local WebM encoder unavailable')
  unsubscribe = b.onEvent(e => {
    if (e.method !== 'Page.screencastFrame') return
    frames++; void b.call('Page.screencastFrameAck', { sessionId: e.params.sessionId }).catch(() => {})
    if (busy) return
    busy = true; b.evaluate('window.__vpPaint(' + JSON.stringify(e.params.data) + ')').then(() => painted++).catch(() => {}).finally(() => busy = false)
  })
  active = true
  await b.call('Page.startScreencast', { format: 'jpeg', quality: 92, maxWidth: 1600, maxHeight: 900, everyNthFrame: 1 })
  const recordStart = performance.now(); started = recordStart
  await mark('Actual local synthetic analysis control; deterministic engine disclosed', null, 2000)
  await b.evaluate('document.querySelector("#journey-run").click()')
  await b.until('document.querySelector("#journey-status").textContent==="REVIEW"')
  await mark('Actual graph reveal; finite staggered entrance', 'document.querySelector("#journey-visual-graph").scrollIntoView({behavior:"instant",block:"start"})', 5300)
  await mark('Select actual person; only real neighbors/edges highlighted', 'document.querySelector(".graph-node").focus({preventScroll:true})', 8600)
  await mark('Inspect exact outgoing relationship and sanitized evidence', 'document.querySelector("[data-action=source]").click()', 12600)
  await mark('Restore original labels and exact source excerpt locally', 'document.querySelector("#graph-show-originals").click()', 16200)
  await mark('Switch to a second actual directed relationship', 'document.querySelectorAll(".graph-relationship")[1].click()', 20500)
  await b.call('Page.stopScreencast'); unsubscribe(); while (busy) await b.delay(25)
  const recording = await b.evaluate('window.__vpStop()')
  const elapsedSeconds = (performance.now() - recordStart) / 1000
  const file = path.resolve('demo/assets/living-network-v2.webm')
  await fs.writeFile(file, Buffer.from(recording.data, 'base64'))
  if (painted < 12 || (await fs.readFile(file)).subarray(0,4).toString('hex') !== '1a45dfa3') throw Error('Recording validation failed')
  if (b.errors.length || b.blocked.length || b.requests.some(r => r.method !== 'GET')) throw Error('Unexpected browser/model traffic')
  const report = { date: new Date().toISOString(), source: 'Actual Chrome compositor frames and actual settled milestone screenshots; locally encoded WebM', browser: b.version, file: 'demo/assets/living-network-v2.webm', viewport: { width: 1600, height: 900 }, bytes: recording.bytes, mime: recording.mime, measuredCaptureSeconds: elapsedSeconds, framesReceived: frames, framesPainted: painted, stages, audio: false, modelRequests: 0, externalAttempts: b.blocked, pageErrors: b.errors, scope: 'Real local deterministic synthetic graph reveal/selection/source evidence. No Nano/cloud result, narration, editing, public upload or finished master claimed.' }
  await fs.writeFile('demo/assets/living-network-v2-recording.json', JSON.stringify(report, null, 2))
  console.log(JSON.stringify(report, null, 2))
} finally { unsubscribe?.(); await b.close() }
