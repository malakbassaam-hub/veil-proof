import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import { createHash } from 'node:crypto'
import { openLocalBrowser } from './local-browser.mjs'
const b = await openLocalBrowser(process.argv[2] ?? 'http://127.0.0.1:5197')
try {
  await b.evaluate('(async()=>{const v=document.createElement("video");v.src="/demo/assets/living-network-v2.webm";v.muted=true;v.preload="auto";window.__graphVideo=v;await new Promise((resolve,reject)=>{v.onloadeddata=resolve;v.onerror=()=>reject(Error("Real graph video decode failed"))});await v.play();return true})()')
  const frames = []
  for (const [name, hold] of [['early', 800], ['selection', 5600], ['evidence', 5500]]) {
    await b.delay(hold)
    const data = await b.evaluate('(()=>{const v=window.__graphVideo,c=document.createElement("canvas");c.width=v.videoWidth;c.height=v.videoHeight;c.getContext("2d").drawImage(v,0,0);return{width:v.videoWidth,height:v.videoHeight,currentTime:v.currentTime,readyState:v.readyState,png:c.toDataURL("image/png").split(",")[1]}})()')
    const bytes = Buffer.from(data.png, 'base64'); delete data.png
    const file = 'demo/assets/living-network-v2-' + name + '.png'
    await fs.writeFile(file, bytes)
    frames.push({ ...data, file, sha256: createHash('sha256').update(bytes).digest('hex') })
  }
  await b.evaluate('window.__graphVideo.pause()')
  const recording = JSON.parse(await fs.readFile('demo/assets/living-network-v2-recording.json', 'utf8'))
  assert.ok(recording.measuredCaptureSeconds >= 15 && recording.measuredCaptureSeconds <= 25, '15–25 second capture window')
  assert.ok(frames.every(f => f.width === 1600 && f.height === 900 && f.readyState >= 2))
  assert.ok(frames[2].currentTime > frames[0].currentTime + 8)
  assert.equal(new Set(frames.map(f => f.sha256)).size, 3)
  assert.equal(b.errors.length, 0); assert.equal(b.blocked.length, 0)
  const report = { date: new Date().toISOString(), pass: true, frames, measuredCaptureSeconds: recording.measuredCaptureSeconds, containerDuration: 'MediaRecorder WebM has no finite duration metadata; capture wall clock and advancing decoded frame times retained, final export needs remux verification', externalAttempts: b.blocked, pageErrors: b.errors, modelRequests: 0, scope: 'Decoded distinct actual local UI footage at 16:9, silent; no cloud/Nano or finished cinematic master claimed.' }
  await fs.writeFile('demo/assets/living-network-v2-playback.json', JSON.stringify(report, null, 2))
  console.log(JSON.stringify(report, null, 2))
} finally { await b.close() }
