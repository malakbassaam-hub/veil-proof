// Temporary local Chrome controller; all non-loopback page requests fail before sending.
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { mkdtemp, readFile, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
const delay = ms => new Promise(resolve => setTimeout(resolve, ms))
export async function openLocalBrowser(origin) {
  origin = new URL(origin).origin
  assert.ok(['localhost', '127.0.0.1'].includes(new URL(origin).hostname))
  const profile = await mkdtemp(join(tmpdir(), 'veil-sprint-browser-'))
  const chrome = spawn(process.env.CHROME_PATH ?? 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', [
    '--headless=new', '--disable-background-networking', '--disable-component-update', '--disable-sync',
    '--no-first-run', '--no-default-browser-check', '--disable-extensions',
    '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1',
    '--remote-debugging-port=0', '--user-data-dir=' + profile, 'about:blank',
  ], { windowsHide: true, stdio: 'ignore' })
  let spawnError
  chrome.on('error', error => { spawnError = error })
  let socket, session, next = 0, closed = false
  const waiting = new Map(), errors = [], blocked = [], requests = [], listeners = new Set()
  const rejectPending = message => {
    for (const waiter of waiting.values()) { clearTimeout(waiter.timer); waiter.reject(Error(message)) }
    waiting.clear()
  }
  const call = (method, params = {}, sid = session) => new Promise((resolve, reject) => {
    if (!socket || socket.readyState !== WebSocket.OPEN) return reject(Error('Local CDP socket is closed'))
    const id = ++next
    const timer = setTimeout(() => { waiting.delete(id); reject(Error('CDP timeout: ' + method)) }, 45000)
    waiting.set(id, { resolve, reject, timer })
    socket.send(JSON.stringify({ id, method, params, ...(sid ? { sessionId: sid } : {}) }))
  })
  const close = async () => {
    if (closed) return
    closed = true
    if (socket?.readyState === WebSocket.OPEN) {
      const closing = call('Browser.close', {}, null).catch(() => {})
      await Promise.race([closing, delay(1500)])
    }
    rejectPending('Owned local test browser closed')
    socket?.close(); chrome.kill()
  }
  try {
    let port
    for (let i = 0; i < 200; i++) {
      if (spawnError) throw Error('Temporary Chrome launch failed')
      try { port = (await readFile(join(profile, 'DevToolsActivePort'), 'utf8')).split('\n')[0]; break } catch { await delay(100) }
    }
    assert.ok(port, 'Temporary Chrome debugging endpoint did not start')
    const version = await (await fetch('http://127.0.0.1:' + port + '/json/version')).json()
    socket = new WebSocket(version.webSocketDebuggerUrl)
    await new Promise((resolve, reject) => { socket.onopen = resolve; socket.onerror = reject })
    socket.addEventListener('close', () => rejectPending('Local CDP connection closed'))
    socket.onmessage = ({ data }) => {
      const event = JSON.parse(data)
      if (event.id) {
        const waiter = waiting.get(event.id); if (!waiter) return
        clearTimeout(waiter.timer); waiting.delete(event.id)
        event.error ? waiter.reject(Error(event.error.message)) : waiter.resolve(event.result)
        return
      }
      for (const listener of listeners) listener(event)
      if (event.method === 'Fetch.requestPaused') {
        const { requestId, request } = event.params, url = new URL(request.url)
        if (url.origin !== origin) {
          blocked.push({ method: request.method, host: url.hostname })
          void call('Fetch.failRequest', { requestId, errorReason: 'BlockedByClient' }).catch(() => {})
        } else {
          requests.push({ method: request.method, path: url.pathname })
          void call('Fetch.continueRequest', { requestId }).catch(() => {})
        }
      }
      if (event.method === 'Runtime.exceptionThrown') errors.push('PAGE_EXCEPTION')
      if (event.method === 'Runtime.consoleAPICalled' && event.params.type === 'error') errors.push('CONSOLE_ERROR')
    }
    const target = await call('Target.createTarget', { url: 'about:blank' }, null)
    session = (await call('Target.attachToTarget', { targetId: target.targetId, flatten: true }, null)).sessionId
    await call('Runtime.enable'); await call('Page.enable'); await call('Network.enable')
    await call('Fetch.enable', { patterns: [{ urlPattern: '*', requestStage: 'Request' }] })
    const evaluate = async expression => {
      const result = await call('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true })
      if (result.exceptionDetails) {
        const description = result.exceptionDetails.exception?.description ?? result.exceptionDetails.text
        throw Error('Browser expression failed: ' + String(description).split('\n').slice(0, 2).join(' / ').replace(/AIza[0-9A-Za-z_-]{20,}|Bearer [^ ]+/g, '[REDACTED]'))
      }
      return result.result.value
    }
    const until = async expression => {
      for (let i = 0; i < 160; i++) { if (await evaluate(expression)) return; await delay(50) }
      throw Error('Browser state timeout')
    }
    const viewport = (width, height = 1000) => call('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false })
    const screenshot = async file => {
      const result = await call('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false })
      await writeFile(file, Buffer.from(result.data, 'base64')); return file
    }
    await viewport(1440)
    await call('Page.navigate', { url: origin })
    await until('Boolean(document.querySelector("#journey-run"))')
    return { origin, profile, version: version.Browser, call, evaluate, until, viewport, screenshot, close, errors, blocked, requests, delay, onEvent: fn => { listeners.add(fn); return () => listeners.delete(fn) } }
  } catch (error) {
    await close()
    throw error
  }
}
