import { nanoTextOptions, requireReadyNano, stopNanoBatch } from '../src/nano-readiness.js'
import { getApp, getApps, initializeApp } from 'firebase/app'
import {
  getAI,
  GoogleAIBackend,
  getGenerativeModel,
  InferenceMode,
  InferenceSource,
  Schema,
} from 'firebase/ai'
import {
  GRAPH_ENTITY_TYPES,
  GRAPH_GROUND_TRUTH,
  GRAPH_RELATIONSHIP_TYPES,
  measureRunStability,
  scoreGraphExtraction,
  SYNTHETIC_GRAPH_DOCUMENT,
  validateGraphExtraction,
} from '../src/graph-benchmark.js'

const RUN_COUNT = 10
const APP_NAME = 'veil-proof'
const CONFIDENCE_LEVELS = ['explicit', 'ambiguous']
const VALIDATION_CATEGORIES = new Set(['STRUCTURE', 'SCHEMA', 'GROUNDING'])
const VALIDATION_REASON_CODES = new Set([
  'ROOT_NOT_OBJECT',
  'ARRAYS_REQUIRED',
  'ENTITY_NOT_OBJECT',
  'ENTITY_LABEL_REQUIRED',
  'ENTITY_TYPE_UNSUPPORTED',
  'ENTITY_EVIDENCE_REQUIRED',
  'ENTITY_EVIDENCE_NOT_IN_SOURCE',
  'ENTITY_LABEL_NOT_IN_EVIDENCE',
  'RELATIONSHIP_NOT_OBJECT',
  'RELATIONSHIP_ENDPOINTS_REQUIRED',
  'RELATIONSHIP_TYPE_UNSUPPORTED',
  'RELATIONSHIP_EVIDENCE_REQUIRED',
  'RELATIONSHIP_CONFIDENCE_UNSUPPORTED',
  'RELATIONSHIP_ENDPOINT_NOT_EXTRACTED',
  'RELATIONSHIP_EVIDENCE_NOT_IN_SOURCE',
  'RELATIONSHIP_CLAIM_NOT_SUPPORTED',
  'INVALID_JSON',
])
const VALIDATION_DETAIL_CODES = new Set([
  'REVERSED_DIRECTION',
  'CO_OCCURRENCE_DECOY',
  'DIRECTION_OR_TYPE_UNSUPPORTED',
  'RELATION_CUE_MISSING',
  'SOURCE_NOT_IN_EVIDENCE',
  'TARGET_NOT_IN_EVIDENCE',
  'CLAIM_NOT_SUPPORTED',
  'EVIDENCE_NOT_IN_SOURCE',
  'LABEL_NOT_IN_EVIDENCE',
  'ENDPOINT_NOT_EXTRACTED',
])
const RESPONSE_SCHEMA = Schema.object({
  properties: {
    entities: Schema.array({
      items: Schema.object({
        properties: {
          label: Schema.string(),
          type: Schema.enumString({ enum: GRAPH_ENTITY_TYPES }),
          evidence: Schema.string(),
        },
      }),
    }),
    relationships: Schema.array({
      items: Schema.object({
        properties: {
          source: Schema.string(),
          target: Schema.string(),
          type: Schema.enumString({ enum: GRAPH_RELATIONSHIP_TYPES }),
          evidence: Schema.string(),
          confidence: Schema.enumString({ enum: CONFIDENCE_LEVELS }),
        },
      }),
    }),
  },
})

function getFirebaseApp() {
  const config = {
    apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
    authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
    projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
    appId: import.meta.env.VITE_FIREBASE_APP_ID,
  }
  const requiredFields = ['apiKey', 'projectId', 'appId']
  const missingFields = requiredFields.filter((field) => !config[field])

  if (missingFields.length) {
    throw new Error(
      `Firebase configuration is missing: ${missingFields.join(', ')}. Set the Vite VITE_FIREBASE_* values before running the benchmark.`,
    )
  }

  return getApps().some((app) => app.name === APP_NAME)
    ? getApp(APP_NAME)
    : initializeApp(config, APP_NAME)
}

function errorMessage(error) {
  return createSafeFailureDiagnostic(error).message
}

function redactSensitiveText(value) {
  return String(value)
    .replace(/\bAIza[0-9A-Za-z_-]{20,}\b/g, '[REDACTED_SECRET]')
    .replace(/\bBearer\s+[A-Za-z0-9._~+/-]+=*/gi, 'Bearer [REDACTED_SECRET]')
    .replace(/\beyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\b/g, '[REDACTED_TOKEN]')
    .replace(
      /\b(api[_-]?key|access[_-]?token|authorization|debug[_-]?token)\s*[:=]\s*["']?[^,\s;"']+/gi,
      '$1=[REDACTED_SECRET]',
    )
    .replace(
      /\b[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\b/gi,
      '[REDACTED_TOKEN]',
    )
    .slice(0, 500)
}

function safeFailureItem(item) {
  if (!item || typeof item !== 'object') return null
  return {
    itemType: ['entity', 'relationship', 'root'].includes(item.itemType) ? item.itemType : null,
    index: Number.isInteger(item.index) ? item.index : null,
    category: VALIDATION_CATEGORIES.has(item.category) ? item.category : null,
    reasonCode: VALIDATION_REASON_CODES.has(item.reasonCode ?? item.code)
      ? item.reasonCode ?? item.code
      : null,
    detailCode: VALIDATION_DETAIL_CODES.has(item.detailCode) ? item.detailCode : null,
    message: redactSensitiveText(item.message),
  }
}

function createSafeFailureDiagnostic(error) {
  const rawName = error instanceof Error ? error.name : 'Error'
  const rawCode = error?.code
  const rawMessage = error instanceof Error ? error.message : String(error)
  const reasonCode = VALIDATION_REASON_CODES.has(error?.reasonCode ?? rawCode)
    ? error.reasonCode ?? rawCode
    : null
  const failures = Array.isArray(error?.failures)
    ? error.failures.map(safeFailureItem).filter(Boolean)
    : []

  return {
    name: safeErrorName(rawName),
    code: reasonCode ? null : safeErrorCode(rawCode),
    category: VALIDATION_CATEGORIES.has(error?.category) ? error.category : null,
    reasonCode,
    message: redactSensitiveText(rawMessage),
    failures: failures.length > 0 ? failures : null,
  }
}

function safeErrorName(value) {
  const name = redactSensitiveText(value)
  return /^[A-Za-z][A-Za-z0-9]{0,79}$/.test(name) ? name : 'Error'
}

function safeErrorCode(value) {
  return typeof value === 'string' &&
    /^[A-Za-z0-9._/-]{1,80}$/.test(value) &&
    redactSensitiveText(value) === value
    ? value
    : null
}

function safeMetric(metric) {
  if (!metric || typeof metric !== 'object') return null
  const output = {}
  for (const key of [
    'truePositives',
    'falsePositives',
    'falseNegatives',
    'precision',
    'recall',
    'f1',
  ]) {
    if (Number.isFinite(metric[key])) output[key] = metric[key]
  }
  return output
}

function safeStabilityMetric(metric) {
  if (!metric || typeof metric !== 'object') return null
  const output = {}
  for (const key of ['identicalRuns', 'totalRuns', 'agreement']) {
    if (Number.isFinite(metric[key])) output[key] = metric[key]
  }
  return output
}

function safeValidatedExtraction(run) {
  if (
    run.error ||
    !isOnDeviceInferenceSource(run.inferenceSource) ||
    !Array.isArray(run.validatedExtraction?.entities) ||
    !Array.isArray(run.validatedExtraction?.relationships)
  ) {
    return null
  }
  const { entities, relationships } = validateGraphExtraction(run.validatedExtraction)
  return {
    entities: entities.map(({ label, type, evidence }) => ({
      label,
      type,
      evidence: evidence.trim(),
    })),
    relationships: relationships.map(
      ({ source, target, type, evidence, confidence }) => ({
        source,
        target,
        type,
        evidence: evidence.trim(),
        confidence,
      }),
    ),
  }
}

export function createSanitizedBenchmarkExport(report) {
  if (!report || !Array.isArray(report.runs)) {
    throw new Error('A benchmark report with a runs array is required.')
  }

  const stability = report.overallStability ?? {}
  return {
    format: 'veil-proof-local-benchmark-v1',
    model: 'Gemini Nano via Firebase AI Logic',
    inferenceMode: InferenceMode.ONLY_ON_DEVICE,
    requestedRuns: Number.isInteger(report.requestedRuns) ? report.requestedRuns : report.runs.length,
    diagnosticLimitations:
      'Rejected raw model responses from historical runs were not retained; detailed per-item failure diagnostics are provided for validated extractions when available.',
    groundTruthCounts: {
      entities: GRAPH_GROUND_TRUTH.entities.length,
      relationships: GRAPH_GROUND_TRUTH.relationships.length,
    },
    runs: report.runs.map((run) => {
      const diagnostic = run.diagnostic ?? (run.error
        ? createSafeFailureDiagnostic(new Error(run.error))
        : null)
      return {
        run: Number.isInteger(run.run) ? run.run : null,
        inferenceSource: [InferenceSource.ON_DEVICE, InferenceSource.IN_CLOUD]
          .includes(run.inferenceSource)
          ? run.inferenceSource
          : null,
        latencyMs: Number.isFinite(run.latencyMs) ? run.latencyMs : null,
        entityMetrics: safeMetric(run.entityMetrics),
        relationshipMetrics: safeMetric(run.relationshipMetrics),
        validatedExtraction: safeValidatedExtraction(run),
        error: diagnostic
          ? {
              name: safeErrorName(diagnostic.name),
              code: safeErrorCode(diagnostic.code),
              category: VALIDATION_CATEGORIES.has(diagnostic.category)
                ? diagnostic.category
                : null,
              reasonCode: VALIDATION_REASON_CODES.has(diagnostic.reasonCode)
                ? diagnostic.reasonCode
                : null,
              message: redactSensitiveText(diagnostic.message),
              failures: Array.isArray(diagnostic.failures) && diagnostic.failures.length > 0
                ? diagnostic.failures.map(safeFailureItem).filter(Boolean)
                : null,
            }
          : null,
      }
    }),
    overallStability: {
      identicalRuns: Number.isInteger(stability.identicalRuns) ? stability.identicalRuns : null,
      totalRuns: Number.isInteger(stability.totalRuns) ? stability.totalRuns : null,
      scoredRuns: Number.isInteger(stability.scoredRuns) ? stability.scoredRuns : null,
      agreement: Number.isFinite(stability.agreement) ? stability.agreement : null,
      error: stability.error ? redactSensitiveText(stability.error) : null,
      diagnostics: {
        structure: safeStabilityMetric(stability.diagnostics?.structure),
        evidence: safeStabilityMetric(stability.diagnostics?.evidence),
        confidence: safeStabilityMetric(stability.diagnostics?.confidence),
      },
    },
  }
}

export function downloadSanitizedBenchmarkReport(report) {
  if (typeof document === 'undefined' || typeof URL?.createObjectURL !== 'function') {
    throw new Error('Sanitized benchmark export requires a browser download context.')
  }

  const exportJson = JSON.stringify(createSanitizedBenchmarkExport(report), null, 2)
  const url = URL.createObjectURL(new Blob([exportJson], { type: 'application/json' }))
  const link = document.createElement('a')
  link.href = url
  link.download = `veil-proof-local-benchmark-${new Date().toISOString().replace(/[:.]/g, '-')}.json`
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

function createPrompt() {
  return `Extract a knowledge graph from the following synthetic document.

Entity types:
- PERSON: a named human.
- COMPANY: a named organization.
For each entity, use its exact name and a verbatim source-document excerpt that mentions it as evidence. The excerpt may be shorter than a full sentence; preserve the source wording and do not combine separate excerpts.

Relationship types and their required textual meanings:
- OWNS: a person or organization owns shares/property of the target.
- FOUNDED: a person founded the target organization.
- CFO_OF: a person serves as chief financial officer of the target company.
- PAID: the source company paid money to the target organization.
- MANAGING_DIRECTOR_OF: the person is stated to be managing director of the target company.
- INTRODUCED: the source person introduced the target person.
- AUDITED: the source person audited the target company.

Include a relationship only when the document supports its mapped meaning and both source and target are present as extracted entities. Set confidence to "explicit" when the sentence directly asserts the mapped claim. Use "ambiguous" only when a mapped claim is textually supported but the wording leaves uncertainty about its exact attribution; do not emit a relationship whose only support is a possible link, co-occurrence, or uncertain direction/type. The listed ground-truth claims are directly stated and should be "explicit".

In particular, Devin Frost and Evan Gray being seen in the same coffee shop is co-occurrence only. The document explicitly says no communication or prior association was recorded. Do not create any relationship between them from that sentence. Do not add a relationship type or endpoint pair beyond what the text supports.

For each relationship, use a verbatim excerpt from the source that directly supports that exact directed claim, includes both endpoint names, and includes the words establishing the relation. The excerpt may be shorter than a full sentence; do not paraphrase or combine separate excerpts. Return structured data only, following the provided schema.

Document:
${SYNTHETIC_GRAPH_DOCUMENT}`
}

function createRunRecord(run) {
  return {
    run,
    response: null,
    inferenceSource: null,
    latencyMs: null,
    entityMetrics: null,
    relationshipMetrics: null,
    error: null,
    diagnostic: null,
    validatedExtraction: null,
  }
}

export function isOnDeviceInferenceSource(source) {
  return source === InferenceSource.ON_DEVICE
}

export function getSingleRunSummary(report) {
  const run = report?.runs?.[0]
  if (!run) {
    return {
      source: 'No run record',
      entityAccuracy: 'Not scored',
      relationshipAccuracy: 'Not scored',
      validationFailures: 'Not available',
      diagnosticCodes: [],
    }
  }

  const confirmedOnDevice = isOnDeviceInferenceSource(run.inferenceSource)
  const diagnostic = run.diagnostic
  const failureCount = Array.isArray(diagnostic?.failures)
    ? diagnostic.failures.length
    : diagnostic?.category && VALIDATION_CATEGORIES.has(diagnostic.category)
      ? 1
      : 0
  const diagnosticCodes = new Set()
  if (VALIDATION_REASON_CODES.has(diagnostic?.reasonCode)) {
    diagnosticCodes.add(diagnostic.reasonCode)
  }
  for (const failure of diagnostic?.failures ?? []) {
    if (VALIDATION_REASON_CODES.has(failure?.reasonCode ?? failure?.code)) {
      diagnosticCodes.add(failure.reasonCode ?? failure.code)
    }
    if (VALIDATION_DETAIL_CODES.has(failure?.detailCode)) {
      diagnosticCodes.add(failure.detailCode)
    }
  }
  if (diagnostic && !diagnostic.category && safeErrorCode(diagnostic.code)) {
    diagnosticCodes.add(safeErrorCode(diagnostic.code))
  }

  const formatMetric = (metric) => confirmedOnDevice && metric &&
    [metric.precision, metric.recall, metric.f1].every(Number.isFinite)
    ? `Precision ${(metric.precision * 100).toFixed(1)}%; recall ${(metric.recall * 100).toFixed(1)}%; F1 ${(metric.f1 * 100).toFixed(1)}%`
    : 'Not scored'

  return {
    source: confirmedOnDevice
      ? `${InferenceSource.ON_DEVICE} (confirmed)`
      : run.inferenceSource
        ? `${safeErrorCode(run.inferenceSource) ?? 'unrecognized'} (not confirmed on-device)`
        : 'Not confirmed',
    entityAccuracy: formatMetric(run.entityMetrics),
    relationshipAccuracy: formatMetric(run.relationshipMetrics),
    validationFailures: failureCount > 0
      ? `${failureCount} (${diagnostic?.category ?? 'validation failure'})`
      : diagnostic?.category && VALIDATION_CATEGORIES.has(diagnostic.category)
        ? '1'
        : diagnostic
          ? 'Not reached'
          : '0',
    diagnosticCodes: [...diagnosticCodes],
  }
}

async function runBenchmark(runCount) {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    throw new Error('This benchmark requires a browser and cannot run directly in Node.js.')
  }

  const isGoogleChrome =
    /\bChrome\//.test(navigator.userAgent) &&
    !/\b(?:Edg|OPR|Electron)\//.test(navigator.userAgent)
  if (!isGoogleChrome) {
    throw new Error('Open the Vite page in Google Chrome to run the Gemini Nano benchmark.')
  }

  const languageModel = globalThis.LanguageModel
  if (typeof languageModel?.availability !== 'function') {
    throw new Error('Chrome does not expose the on-device Prompt API required for Gemini Nano.')
  }
  const availability = await requireReadyNano(languageModel)
  if (availability === 'unavailable') {
    throw new Error('Chrome reports that the on-device Gemini Nano model is unavailable.')
  }

  const app = getFirebaseApp()
  const ai = getAI(app, { backend: new GoogleAIBackend() })
  const model = getGenerativeModel(ai, {
    mode: InferenceMode.ONLY_ON_DEVICE,
    onDeviceParams: {
      createOptions: nanoTextOptions(),
      promptOptions: { responseConstraint: RESPONSE_SCHEMA },
    },
  })

  console.info(`Preparing the on-device model (availability: ${availability}).`)
  await model.initializeDeviceModel()

  const prompt = createPrompt()
  const runs = []
  const successfulExtractions = []

  for (let runNumber = 1; runNumber <= runCount; runNumber += 1) {
    const run = createRunRecord(runNumber)
    const startedAt = performance.now()

    try {
      await requireReadyNano(languageModel)
      const result = await model.generateContent(prompt)
      run.latencyMs = Math.round(performance.now() - startedAt)
      run.inferenceSource = result.response.inferenceSource ?? null
      run.response = result.response.text()

      if (!isOnDeviceInferenceSource(run.inferenceSource)) {
        throw new Error(
          `Firebase did not confirm ON_DEVICE (reported source: ${run.inferenceSource ?? 'missing'}). The run is not scored.`,
        )
      }

      let extraction
      try {
        extraction = JSON.parse(run.response)
      } catch {
        const error = new Error('The model response is not valid JSON.')
        error.category = 'STRUCTURE'
        error.reasonCode = 'INVALID_JSON'
        throw error
      }
      const scores = scoreGraphExtraction(extraction)
      run.entityMetrics = scores.entities
      run.relationshipMetrics = scores.relationships
      run.validatedExtraction = extraction
      successfulExtractions.push(extraction)
    } catch (error) {
      if (run.latencyMs === null) {
        run.latencyMs = Math.round(performance.now() - startedAt)
      }
      run.diagnostic = createSafeFailureDiagnostic(error)
      run.error = run.diagnostic.message
      if (stopNanoBatch(error)) {
        runs.push(run)
        break // Preserve the one actual failed attempt; do not execute remaining repetitions.
      }
    }

    runs.push(run)
    console.info(`Benchmark run ${run.run} completed:`, {
      run: run.run,
      inferenceSource: run.inferenceSource,
      latencyMs: run.latencyMs,
      entityF1: run.entityMetrics?.f1 ?? null,
      relationshipF1: run.relationshipMetrics?.f1 ?? null,
      error: run.error,
    })
  }

  const stability = successfulExtractions.length >= 2
    ? {
        ...measureRunStability(successfulExtractions),
        scoredRuns: successfulExtractions.length,
      }
    : {
        agreement: null,
        identicalRuns: null,
        totalRuns: successfulExtractions.length,
        scoredRuns: successfulExtractions.length,
        error: 'At least two successful on-device extractions are required to measure stability.',
        diagnostics: {
          structure: { agreement: null, identicalRuns: null, totalRuns: successfulExtractions.length },
          evidence: { agreement: null, identicalRuns: null, totalRuns: successfulExtractions.length },
          confidence: { agreement: null, identicalRuns: null, totalRuns: successfulExtractions.length },
        },
      }

  const report = {
    model: 'Gemini Nano via Firebase AI Logic',
    inferenceMode: InferenceMode.ONLY_ON_DEVICE,
    requestedRuns: runCount,
    groundTruthCounts: {
      entities: GRAPH_GROUND_TRUTH.entities.length,
      relationships: GRAPH_GROUND_TRUTH.relationships.length,
    },
    runs,
    overallStability: stability,
  }

  console.table(runs.map((run) => ({
    run: run.run,
    inferenceSource: run.inferenceSource,
    latencyMs: run.latencyMs,
    entityPrecision: run.entityMetrics?.precision ?? null,
    entityRecall: run.entityMetrics?.recall ?? null,
    entityF1: run.entityMetrics?.f1 ?? null,
    relationshipPrecision: run.relationshipMetrics?.precision ?? null,
    relationshipRecall: run.relationshipMetrics?.recall ?? null,
    relationshipF1: run.relationshipMetrics?.f1 ?? null,
    error: run.error,
  })))
  console.info('VEIL PROOF Gemini Nano benchmark report:', report)

  return report
}

export function runLocalBenchmark() {
  return runBenchmark(RUN_COUNT)
}

export function runSingleLocalBenchmark() {
  return runBenchmark(1)
}