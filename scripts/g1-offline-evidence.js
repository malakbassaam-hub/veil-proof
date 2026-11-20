// Pure offline evidence analysis. No browser, fetch, SDK, or network imports.
export function correlateNegativePost({ requests = [], interceptions = [], responses = [] }) {
  const matches = []
  for (const paused of interceptions) {
    if (paused.method !== 'POST' || paused.removedAppCheckHeader !== true || !paused.networkId) continue
    const request = requests.find((item) => item.requestId === paused.networkId && item.method === 'POST')
    if (!request) continue
    const response = responses.find((item) => item.requestId === request.requestId)
    if (!response) continue
    matches.push({ requestId: request.requestId, status: response.status, contentType: response.contentType ?? null })
  }
  return { matches, provenance: 'OFFLINE_EVENT_CORRELATION', liveVerificationPerformed: false }
}

export function classifyRetainedNegative(artifact) {
  const text = typeof artifact.finalUi?.cloudResult === 'string' ? artifact.finalUi.cloudResult : ''
  const sdkStatus = text.match(/\[([45]\d{2})\s*\]/)?.[1]
  const requestId = artifact.intercepted?.networkId
  const responseId = artifact.response?.requestId
  const correlated = typeof requestId === 'string' && requestId.length > 0 && requestId === responseId
  return {
    classification: correlated ? 'REQUIRES_FULL_EVENT_TRACE_REVIEW' : 'BLOCKED_MISSING_POST_CORRELATION',
    retainedTransportStatus: artifact.response?.status ?? null,
    retainedContentType: artifact.response?.contentType ?? null,
    retainedNegativeControlPassed: artifact.negativeControlPassed ?? null,
    headerRemovalReported: artifact.intercepted?.removedAppCheckHeader === true,
    interceptedRequestCount: artifact.interceptedRequestCount ?? null,
    requestAndResponseIdsRetained: correlated,
    sdkUiReportedStatus: sdkStatus ? Number(sdkStatus) : null,
    sdkUiReportsInvalidAppCheck: /Firebase App Check token is invalid/i.test(text),
    liveVerificationPerformed: false,
    t7PassEstablished: false,
    note: 'Unbound response metadata and SDK/UI error text have different provenance. Neither is a newly observed POST response.',
  }
}
