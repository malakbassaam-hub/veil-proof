// Bounds the explicit token-verification UI; never starts a model request or retries.
// A provider may finish later: timeout does not prove its transport was cancelled.
export class AppCheckVerificationError extends Error {
  constructor(code) { super(code); this.name = 'AppCheckVerificationError'; this.code = code }
}
export async function verifyAppCheckToken(getToken, { timeoutMs = 30000 } = {}) {
  if (typeof getToken !== 'function' || !Number.isFinite(timeoutMs) || timeoutMs < 1 || timeoutMs > 120000) {
    throw new AppCheckVerificationError('APP_CHECK_INVALID_OPTIONS')
  }
  let timer
  try {
    const result = await Promise.race([
      Promise.resolve().then(getToken),
      new Promise((_, reject) => { timer = setTimeout(() => reject(new AppCheckVerificationError('APP_CHECK_VERIFICATION_TIMEOUT')), timeoutMs) }),
    ])
    if (typeof result?.token !== 'string' || !result.token.trim()) throw new AppCheckVerificationError('APP_CHECK_TOKEN_EMPTY')
    return true // Do not expose the attestation token to UI/evidence consumers.
  } catch (error) {
    if (error instanceof AppCheckVerificationError) throw error
    throw new AppCheckVerificationError('APP_CHECK_VERIFICATION_FAILED')
  } finally { clearTimeout(timer) }
}
