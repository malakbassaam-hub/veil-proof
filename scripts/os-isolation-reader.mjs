// Read-only evidence helper. A disconnected snapshot is not proof of inference or packet isolation.
import { execFile } from 'node:child_process'
import { writeFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'

export const OS_READER_TIMEOUT_MS = 60_000
const scope = 'READ_ONLY_ADAPTER_AND_DEFAULT_ROUTE_SNAPSHOT'
const downStates = new Set(['Down', 'Disabled', 'Disconnected', 'Not Present'])
const unavailable = reason => ({ available: false, isolated: false, state: 'UNKNOWN', scope, reason })

export function assessOsSnapshot(data) {
  if (data?.complete !== true || !Array.isArray(data.adapters) || !Array.isArray(data.defaultRoutes)) return unavailable('INCOMPLETE_SNAPSHOT')
  if (!data.adapters.length) return unavailable('NO_ADAPTER_DATA')
  if (data.adapters.some(a => !Number.isInteger(a?.index) || a.index < 1 || typeof a.status !== 'string') ||
      data.defaultRoutes.some(r => !Number.isInteger(r?.index) || r.index < 1 || !['0.0.0.0/0', '::/0'].includes(r.prefix))) return unavailable('INVALID_SNAPSHOT')
  const adapters = data.adapters.map(({ index, status }) => ({ index, status }))
  const defaultRoutes = data.defaultRoutes.map(({ index, prefix }) => ({ index, prefix }))
  const upAdapters = adapters.filter(a => a.status === 'Up').length
  const unknownAdapters = adapters.filter(a => a.status !== 'Up' && !downStates.has(a.status)).length
  const isolated = unknownAdapters === 0 && upAdapters === 0 && defaultRoutes.length === 0
  return { available: true, isolated, state: isolated ? 'DISCONNECTED_SNAPSHOT' : upAdapters || defaultRoutes.length ? 'ACTIVE_NETWORK' : 'UNKNOWN',
    scope, adapters, defaultRoutes, adapterCount: adapters.length, upAdapters, unknownAdapters, defaultRouteCount: defaultRoutes.length }
}

const command = `$ErrorActionPreference='Stop';try {
  $a=@(Get-NetAdapter -IncludeHidden -ErrorAction Stop | Where-Object {$_.InterfaceType -ne 24} | ForEach-Object {@{index=$_.ifIndex;status=[string]$_.Status}})
  $r=@(Get-NetRoute -ErrorAction Stop | Where-Object {$_.DestinationPrefix -in @('0.0.0.0/0','::/0')} | ForEach-Object {@{index=$_.InterfaceIndex;prefix=$_.DestinationPrefix}})
  @{complete=$true;adapters=$a;defaultRoutes=$r}|ConvertTo-Json -Depth 5 -Compress
  exit 0
} catch { exit 1 }`

export async function readOsSnapshot({ execute = execFile, timeoutMs = OS_READER_TIMEOUT_MS } = {}) {
  if (!Number.isInteger(timeoutMs) || timeoutMs < 1000 || timeoutMs > 120_000) throw new RangeError('Reader budget must be 1000–120000 ms.')
  const startedAt = new Date().toISOString(), started = performance.now()
  const result = await new Promise(resolve => {
    try {
      execute('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', command],
        { windowsHide: true, timeout: timeoutMs, maxBuffer: 128 * 1024 }, (error, stdout) => {
          if (error) return resolve(unavailable(error.killed ? 'READER_TIMEOUT_OR_TERMINATION' : 'READER_FAILED'))
          try { resolve(assessOsSnapshot(JSON.parse(stdout))) } catch { resolve(unavailable('INVALID_JSON')) }
        })
    } catch { resolve(unavailable('READER_FAILED')) }
  })
  return { ...result, startedAt, finishedAt: new Date().toISOString(), durationMs: Math.round(performance.now() - started), timeoutMs }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const result = await readOsSnapshot()
  if (process.argv[2]) writeFileSync(process.argv[2], JSON.stringify(result, null, 2), { flag: 'wx' })
  console.log(JSON.stringify({ available: result.available, state: result.state, scope: result.scope, adapterCount: result.adapterCount,
    upAdapters: result.upAdapters, defaultRouteCount: result.defaultRouteCount, durationMs: result.durationMs, reason: result.reason }))
  process.exitCode = result.available ? 0 : 2
}
