// Text-only Nano readiness. No initialization, download, network or fallback here.
export function nanoTextOptions() {
  return {
    expectedInputs: [{ type: 'text', languages: ['en'] }],
    expectedOutputs: [{ type: 'text', languages: ['en'] }],
  }
}

export class NanoReadinessError extends Error {
  constructor(code) { super(code); this.name = 'NanoReadinessError'; this.code = code }
}

export async function requireReadyNano(api = globalThis.LanguageModel, timeoutMs = 30000) {
  if (typeof api?.availability !== 'function') throw new NanoReadinessError('NANO_API_MISSING')
  let timer
  try {
    const state = await Promise.race([
      api.availability(nanoTextOptions()),
      new Promise((_, reject) => { timer = setTimeout(() => reject(new NanoReadinessError('NANO_READINESS_TIMEOUT')), timeoutMs) }),
    ])
    if (state === 'available') return state
    if (state === 'downloadable' || state === 'downloading') throw new NanoReadinessError('NANO_DOWNLOAD_REQUIRES_APPROVAL')
    if (state === 'unavailable') throw new NanoReadinessError('NANO_UNAVAILABLE')
    throw new NanoReadinessError('NANO_READINESS_UNVERIFIED')
  } finally { clearTimeout(timer) }
}

export function stopNanoBatch(error) {
  return error instanceof NanoReadinessError || /InvalidStateError|NotSupportedError/.test(error?.name ?? '') ||
    /api-not-enabled|kErrorUnknown|model.*(?:unavailable|not available)/i.test(`${error?.code ?? ''} ${error?.message ?? ''}`)
}
