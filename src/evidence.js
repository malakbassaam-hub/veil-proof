export const EvidenceProvenance = Object.freeze({
  SDK_REPORTED: 'SDK_REPORTED',
  MOCK: 'MOCK',
  DETERMINISTIC_LOCAL: 'DETERMINISTIC_LOCAL',
  APP_AUDIT: 'APP_AUDIT',
  UNVERIFIED: 'UNVERIFIED',
  BLOCKED: 'BLOCKED',
})

const LABELS = Object.freeze({
  [EvidenceProvenance.SDK_REPORTED]: 'SDK-REPORTED (Firebase AI Logic return)',
  [EvidenceProvenance.MOCK]: 'MOCK (not a live verification)',
  [EvidenceProvenance.DETERMINISTIC_LOCAL]: 'DETERMINISTIC-LOCAL (not Gemini Nano)',
  [EvidenceProvenance.APP_AUDIT]: 'LOCALLY OBSERVED (app audit; not network attestation)',
  [EvidenceProvenance.UNVERIFIED]: 'UNCONFIRMED (no SDK attribution)',
  [EvidenceProvenance.BLOCKED]: 'BLOCKED (no successful evidence)',
})

export function provenanceLabel(value) {
  return LABELS[value] ?? LABELS[EvidenceProvenance.UNVERIFIED]
}

export function resolveCloudProvenance({ claimed, result }) {
  if (claimed === EvidenceProvenance.SDK_REPORTED) {
    return result?.response?.inferenceSource === 'in_cloud'
      ? EvidenceProvenance.SDK_REPORTED
      : EvidenceProvenance.UNVERIFIED
  }
  if (claimed === EvidenceProvenance.MOCK) {
    return EvidenceProvenance.MOCK
  }
  return EvidenceProvenance.UNVERIFIED
}

export function resolveLocalProvenance({ claimed, result }) {
  if (claimed === EvidenceProvenance.MOCK) return EvidenceProvenance.MOCK
  if (claimed === EvidenceProvenance.SDK_REPORTED) {
    return result?.response?.inferenceSource === 'on_device'
      ? EvidenceProvenance.SDK_REPORTED : EvidenceProvenance.UNVERIFIED
  }
  if (result?.classification === 'DETERMINISTIC' && result?.source === 'DEMO/SYNTHETIC' &&
      result?.isGenerativeModel === false && result?.model === null) {
    return EvidenceProvenance.DETERMINISTIC_LOCAL
  }
  return EvidenceProvenance.UNVERIFIED
}

export function isSdkReported(value) {
  return value === EvidenceProvenance.SDK_REPORTED
}

export function buildEvidenceReceipt({
  receipt,
  route,
  appCheck = {},
  exportedAt = new Date().toISOString(),
}) {
  const audit = receipt.auditEntry
  return {
    schema: 'veil-proof-evidence-receipt/v1',
    exportedAt,
    route,
    cloudPayloadSent: receipt.cloudPayloadSent ?? null,
    delivery: receipt.delivery ?? audit?.metadata?.delivery ?? (receipt.cloudPayloadSent ? 'SENDER_RETURNED' : 'NOT_ATTEMPTED'),
    egressAttempts: receipt.egressAttempts ?? audit?.metadata?.totalAttempts ?? 0,
    responseValidation: receipt.responseValidation ?? 'NOT_CHECKED',
    payloadHashAlgorithm: 'SHA-256',
    payloadHash: receipt.payloadHash,
    boundaryPayloadHash: audit?.payloadHash ?? null,
    payloadHashMatch: audit?.payloadHash ? receipt.payloadHash === audit.payloadHash : null,
    provenance: receipt.provenance ?? EvidenceProvenance.UNVERIFIED,
    localProvenance: receipt.localProvenance ?? null,
    cloudProvenance: receipt.cloudProvenance ?? null,
    inferenceSource: ['in_cloud', 'on_device'].includes(receipt.result?.response?.inferenceSource)
      ? receipt.result.response.inferenceSource : null,
    appCheck: {
      verified: appCheck.verified === true,
      provider: appCheck.provider ?? 'none',
      provenance: EvidenceProvenance.APP_AUDIT,
      networkHeaderObserved: false,
    },
    audit: audit
      ? {
          requestId: audit.requestId,
          status: audit.status,
          latencyMs: audit.latencyMs,
          error: audit.error,
          model: audit.metadata?.model ?? 'unknown',
          attempts: audit.metadata?.attempts ?? 1,
          totalAttempts: audit.metadata?.totalAttempts ?? 1,
          retryEligible: audit.metadata?.retryEligible === true,
          retryStatuses: audit.metadata?.retryStatuses ?? [],
          provenance: audit.metadata?.provenance ?? EvidenceProvenance.APP_AUDIT,
        }
      : null,
    fieldProvenance: {
      exportedAt: EvidenceProvenance.APP_AUDIT,
      route: EvidenceProvenance.APP_AUDIT,
      cloudPayloadSent: EvidenceProvenance.APP_AUDIT,
      delivery: EvidenceProvenance.APP_AUDIT,
      egressAttempts: EvidenceProvenance.APP_AUDIT,
      boundaryPayloadHash: EvidenceProvenance.APP_AUDIT,
      payloadHashMatch: EvidenceProvenance.APP_AUDIT,
      responseValidation: EvidenceProvenance.APP_AUDIT,
      payloadHash: EvidenceProvenance.APP_AUDIT,
      appCheck: EvidenceProvenance.APP_AUDIT,
      audit: EvidenceProvenance.APP_AUDIT,
      model: EvidenceProvenance.APP_AUDIT,
      latencyMs: EvidenceProvenance.APP_AUDIT,
      graphSummary: EvidenceProvenance.APP_AUDIT,
      inferenceSource: receipt.cloudProvenance ?? EvidenceProvenance.UNVERIFIED,
    },
    graphSummary: receipt.graph
      ? {
          nodes: receipt.graph.nodes.length,
          edges: receipt.graph.edges.length,
        }
      : null,
    note: 'Sanitized receipt. Original labels, payload bytes, and the rehydration map are not exported.',
  }
}
