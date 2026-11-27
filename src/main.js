import { mountNetworkV3 } from './network-v3.js'
import { nanoTextOptions, requireReadyNano, NanoReadinessError } from './nano-readiness.js'
import './style.css'
import './competition.css'
import './living-network.css'
import './on-device.css'
import './workspace-tabs.css'
import './print.css'
import { createOnDeviceModel } from './firebase-local.js'
import { runOnDeviceReview, DeviceState, deviceStateFor } from './on-device-workflow.js'
import { localAnalysisFallbackReason, localAnalysisEngineLabel } from './local-analysis.js'
import { enhanceWorkspace, updateWorkspaceState } from './competition-ui.js'
import { buildWorkspaceLayout } from './workspace-layout.js'
import { activateWorkspaceTab, initWorkspaceTabs } from './workspace-tabs.js'
import { initializeApp } from 'firebase/app'
import {
  CustomProvider,
  getToken,
  initializeAppCheck,
  ReCaptchaEnterpriseProvider,
} from 'firebase/app-check'
import {
  getAI,
  GoogleAIBackend,
  getGenerativeModel,
  InferenceMode,
  InferenceSource,
  Schema,
} from 'firebase/ai'
import { GRAPH_ENTITY_TYPES, GRAPH_RELATIONSHIP_TYPES, SYNTHETIC_GRAPH_DOCUMENT } from './graph-benchmark.js'
import {
  createSyntheticGraphPayload,
  isSyntheticGraphPayloadSafe,
  sendApprovedSyntheticGraphPayload,
  validateSyntheticGraphAnswer,
} from './cloud-graph.js'
import {
  createSyntheticPayload,
  isSyntheticPayloadSafe,
  redactSyntheticData,
  SYNTHETIC_NOTE,
} from './privacy.js'
import {
  LOCAL_EXPECTED_EDGE,
  LOCAL_PROMPT,
  validateLocalExtraction,
} from './local-inference.js'
import { getAIWithAppCheck } from './firebase-ai.js'
import { verifyAppCheckToken } from './app-check-verification.js'
import {
  assertInferenceClassification,
  ConsentRouter,
  InferenceClassification,
} from './consent-router.js'
import { CloudEgressBoundary } from './cloud-boundary.js'
import {
  assertDeterministicResult,
  extractDeterministicGraph,
  ResultClassification,
} from './deterministic-extractor.js'
import {
  DocumentReviewSession,
  DocumentReviewState,
  MAX_DOCUMENT_INPUT_LENGTH,
} from './document-review.js'
import { G2Journey } from './g2-journey.js'
import { G2JourneyState } from './g2-state-machine.js'
import { createG2CloudSender, G2_MAX_OUTPUT_TOKENS } from './g2-cloud.js'
import { sanitizeAuditError } from './audit-sanitizer.js'
import { renderGraphView, disposeGraphView } from './graph-view.js'
import { renderEvidenceView, renderJourneyEvents, renderJourneySteps } from './workspace-ui.js'
import {
  buildEvidenceReceipt,
  EvidenceProvenance,
  isSdkReported,
  provenanceLabel,
} from './evidence.js'
import { buildEvidenceReport, renderEvidenceReport } from './evidence-report.js'

const MODEL_NAME = 'gemini-3.5-flash-lite'
const G2_CLOUD_SYSTEM_INSTRUCTION = [
  'You receive a pseudonymized knowledge graph as JSON with nodes and edges.',
  'Return exactly one explicitly stated edge from the supplied graph.',
  'Use the edge source and target IDs exactly as provided and the edge type as relationship.',
  'Do not invent nodes, edges, labels, or relationships.',
  'Keep the explanation brief and grounded only in the supplied edge.',
].join(' ')
const LOCAL_GRAPH_SCHEMA = Schema.object({
  properties: {
    entities: Schema.array({
      items: Schema.object({
        properties: {
          label: Schema.string(),
          type: Schema.enumString({ enum: GRAPH_ENTITY_TYPES }),
        },
      }),
    }),
    relationships: Schema.array({
      items: Schema.object({
        properties: {
          source: Schema.string(),
          target: Schema.string(),
          type: Schema.enumString({ enum: GRAPH_RELATIONSHIP_TYPES }),
        },
      }),
    }),
  },
})
const CLOUD_GRAPH_SCHEMA = Schema.object({
  properties: {
    source: Schema.string(),
    relationship: Schema.string(),
    target: Schema.string(),
    explanation: Schema.string(),
  },
})
const { redacted: redactedNote, emailCount, phoneCount } = redactSyntheticData()
const redactedPrivacyPayload = createSyntheticPayload()
const cloudPayload = createSyntheticGraphPayload()
const privacyPassed =
  isSyntheticPayloadSafe(SYNTHETIC_NOTE, redactedPrivacyPayload) &&
  isSyntheticGraphPayloadSafe(cloudPayload)

const env = import.meta.env
const firebaseConfig = {
  apiKey: env.VITE_FIREBASE_API_KEY,
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: env.VITE_FIREBASE_PROJECT_ID,
  appId: env.VITE_FIREBASE_APP_ID,
}
const missingFirebaseFields = ['apiKey', 'projectId', 'appId'].filter(
  (field) => !firebaseConfig[field],
)
const firebaseApp = missingFirebaseFields.length
  ? null
  : initializeApp(firebaseConfig, 'veil-proof')
const appCheckSiteKey = env.VITE_FIREBASE_APP_CHECK_RECAPTCHA_ENTERPRISE_SITE_KEY
const appCheckDebugRequested = env.VITE_FIREBASE_APPCHECK_DEBUG === 'true'
const appCheckDebugToken =
  import.meta.env.DEV && typeof __APPCHECK_DEBUG_TOKEN__ === 'string'
    ? __APPCHECK_DEBUG_TOKEN__.trim()
    : ''
const isLocalhost = ['localhost', '127.0.0.1'].includes(location.hostname)
const appCheckDebugEnabled =
  import.meta.env.DEV &&
  isLocalhost &&
  (appCheckDebugRequested || Boolean(appCheckDebugToken))
const appCheckConfigured = Boolean(appCheckSiteKey) || appCheckDebugEnabled
let appCheckInstance
let appCheckVerified = false
let cloudAttemptStarted = false
const consentRouter = new ConsentRouter()
const cloudEgressBoundary = new CloudEgressBoundary({ router: consentRouter })
const documentReview = new DocumentReviewSession()
let g2Router = new ConsentRouter()
let g2Boundary = new CloudEgressBoundary({ router: g2Router })
let g2Journey = new G2Journey({ router: g2Router, boundary: g2Boundary })
let g2Extraction = null
let g2SensitiveItems = []
let g2ReviewedPayload = null
let g2ReceiptExport = null
let localAvailability = 'checking'
let localInferenceController = null
let localInferenceEpoch = 0
if (privacyPassed) {
  consentRouter.requestConsent(cloudPayload, 'Synthetic graph entity-relationship extraction').catch((err) => {
    console.error('Failed to initialize consent router request:', err)
  })
}

document.querySelector('#app').innerHTML = `
  <a class="skip-link" href="#main-content">Skip to content</a>
  <nav class="workspace-nav" aria-label="Workspace">
    <a class="workspace-brand" href="#overview"><img src="/veil-proof.svg" alt="" width="34" height="34">VEIL PROOF</a>
    <a href="#overview">Overview</a><a href="#workbench">Workbench</a><a href="#evidence">Evidence</a><a href="#verify">Verify</a><a href="#disclosure">Disclosure</a>
    <span class="workspace-version">LOCAL WORKSPACE<br>Prototype · no hosted proof</span>
  </nav>
  <main id="main-content" class="shell" tabindex="-1">
    <header id="overview" class="page-header">
      <p class="eyebrow">HYBRID AI PRIVACY CONTROL</p>
      <h1>Control what<br><span>crosses the boundary.</span></h1>
      <p class="intro">Build a graph locally. Inspect the exact outgoing text. Make the cloud decision yourself. The workbench uses a clearly labeled deterministic engine; Gemini Nano and Firebase checks remain independent.</p>
      <div class="overview-actions"><a class="button button-accent" href="#workbench">Open the workbench →</a><a href="#verify">How to inspect the evidence</a></div>
    </header>

    <section class="summary" aria-label="Test status summary">
      <div><span class="summary-dot local-dot"></span>On-device <strong id="local-summary">CHECKING</strong></div>
      <div><span class="summary-dot deterministic-dot"></span>Deterministic demo <strong id="deterministic-summary">NOT RUN</strong></div>
      <div><span class="summary-dot cloud-dot"></span>Firebase cloud <strong id="cloud-summary">NOT RUN</strong></div>
      <div><span class="summary-dot privacy-dot"></span>Privacy <strong id="privacy-summary">CHECKING</strong></div>
      <div><span class="summary-dot document-dot"></span>Document review <strong id="document-summary">INPUT</strong></div>
      <div><span class="summary-dot journey-dot"></span>G2 journey <strong id="journey-summary">IDLE</strong></div>
    </section>

    <div class="test-grid">
      <section class="card local-card" aria-labelledby="local-title">
        <div class="card-heading">
          <div><p class="step">01 / LOCAL</p><h2 id="local-title">Firebase AI Logic · Gemini Nano</h2></div>
          <span id="local-status" class="status pending">CHECKING</span>
        </div>
        <p>Runs one short synthetic extraction through Firebase AI Logic with <code>ONLY_ON_DEVICE</code>. Chrome may download its model before first use; cloud fallback is disabled.</p>
        <div class="detail"><span>Availability</span><strong id="local-availability">Checking browser support…</strong></div>
        <div class="detail"><span>Input</span><code>${LOCAL_PROMPT}</code></div>
        <button id="local-run" class="button button-dark" type="button" disabled>Run one local integration check</button>
        <div id="local-result" class="result" aria-live="polite">No inference has run yet.</div>
      </section>

      <section class="card deterministic-card" aria-labelledby="deterministic-title">
        <div class="card-heading">
          <div><p class="step">02 / DETERMINISTIC</p><h2 id="deterministic-title">Rule-based demo extractor</h2></div>
          <span id="deterministic-status" class="status pending">NOT RUN</span>
        </div>
        <p>Runs explicit local extraction rules over the approved DEMO/SYNTHETIC graph document. This is DETERMINISTIC output, not Gemini Nano and not a generative model call.</p>
        <div class="detail"><span>Engine</span><strong>DETERMINISTIC</strong></div>
        <div class="detail"><span>Input source</span><strong>DEMO/SYNTHETIC</strong></div>
        <button id="deterministic-run" class="button button-dark" type="button">Run deterministic demo extraction</button>
        <div id="deterministic-result" class="result" aria-live="polite">No deterministic extraction has run yet.</div>
      </section>

      <section class="card cloud-card" aria-labelledby="cloud-title">
        <div class="card-heading">
          <div><p class="step">03 / CLOUD</p><h2 id="cloud-title">Firebase AI Logic</h2></div>
          <span id="cloud-status" class="status pending">NOT RUN</span>
        </div>
        <p>Uses the Firebase JavaScript SDK with the Gemini Developer API and <code>${MODEL_NAME}</code>. No direct Gemini API key or server secret is used.</p>
        <div class="detail"><span>Firebase web config</span><strong id="firebase-config-state"></strong></div>
        <div class="detail"><span>App Check</span><strong id="app-check-state">Not verified</strong></div>
        <div id="app-check-note" class="notice"></div>
        <button id="app-check-verify" class="button button-dark" type="button" disabled>Verify App Check (no Gemini request)</button>
        <div id="app-check-result" class="result" aria-live="polite">App Check has not been verified in this session.</div>
        <div class="payload">
          <div class="payload-label"><span>Exact outgoing payload</span><span id="privacy-status" class="status pending">CHECKING</span></div>
          <pre id="cloud-payload"></pre>
        </div>
        <label class="approval">
          <input id="cloud-approval" type="checkbox">
          <span>I approve sending this exact synthetic graph request to Firebase AI Logic.</span>
        </label>
        <button id="cloud-run" class="button button-accent" type="button" disabled>Send one approved graph request</button>
        <div id="cloud-result" class="result" aria-live="polite">No cloud inference has run yet.</div>
      </section>

      <section class="card privacy-card" aria-labelledby="privacy-title">
        <div class="card-heading">
          <div><p class="step">04 / PRIVACY</p><h2 id="privacy-title">Redaction check</h2></div>
          <span id="privacy-card-status" class="status pending">CHECKING</span>
        </div>
        <p>This test uses synthetic-only values. It verifies both identifiers are redacted; the separate cloud graph contains only abstract synthetic IDs.</p>
        <div class="data-block"><span>Synthetic input (never sent)</span><pre id="synthetic-input"></pre></div>
        <div class="data-block"><span>Redacted text</span><pre id="redacted-input"></pre></div>
        <div id="privacy-result" class="result" aria-live="polite"></div>
      </section>

      <section class="card document-card" aria-labelledby="document-title">
        <div class="document-shell">
          <div class="card-heading">
            <div><p class="step">05 / DOCUMENT REVIEW</p><h2 id="document-title">Inspect. Redact. Approve exact bytes.</h2></div>
            <span id="document-status" class="status pending">INPUT</span>
          </div>
          <p class="document-intro">Paste plain text for a local-only privacy review. The original stays in this page; only the redacted preview can become a payload. Cloud routing for pasted documents is blocked in this phase.</p>

          <label class="document-label" for="document-input">
            <span>Plain-text document</span>
            <span id="document-count">0 / ${MAX_DOCUMENT_INPUT_LENGTH.toLocaleString('en-US')}</span>
          </label>
          <textarea id="document-input" class="document-input" rows="7" maxlength="${MAX_DOCUMENT_INPUT_LENGTH}" spellcheck="false" placeholder="Paste plain text here. Do not paste credentials or data you are not authorised to inspect."></textarea>
          <button id="document-inspect" class="button button-accent" type="button">Inspect locally</button>
          <div id="document-result" class="result document-result" aria-live="polite">No document has been inspected yet.</div>

          <div class="document-review-grid">
            <div class="document-paper">
              <span>Original (local only; never sent)</span>
              <pre id="document-original" class="document-original"></pre>
            </div>
            <div class="document-paper">
              <label for="document-redacted">Redacted preview (editable)</label>
              <textarea id="document-redacted" class="document-redacted" rows="8" spellcheck="false" placeholder="Inspect a document to create the redacted preview."></textarea>
            </div>
          </div>

          <div id="document-findings" class="document-findings">No sensitive findings yet.</div>
          <button id="document-revalidate" class="button button-dark document-revalidate" type="button" disabled>Revalidate redacted preview &amp; prepare exact payload</button>

          <div class="document-payload">
            <div class="payload-label"><span>Exact outgoing payload</span><span id="document-hash-label">HASH NOT PREPARED</span></div>
            <pre id="document-payload-pre"></pre>
            <div class="document-hash-row"><span>SHA-256</span><code id="document-hash"></code></div>
          </div>

          <label class="approval document-approval">
            <input id="document-approval" type="checkbox" disabled>
            <span>I approve this exact redacted payload for local-only routing. I understand cloud routing is blocked for pasted documents in this phase.</span>
          </label>
          <button id="document-approve" class="button button-accent" type="button" disabled>Approve exact payload</button>

          <div class="document-routes" aria-label="Document routing status">
            <div><span>Local route</span><strong id="document-route-local" class="route-blocked">CHECKING</strong></div>
            <div><span>Cloud route</span><strong id="document-route-cloud" class="route-blocked">CLOUD_BLOCKED</strong></div>
          </div>
        </div>
      </section>

      <section id="workbench" class="card journey-card" aria-labelledby="journey-title">
        <div class="card-heading">
          <div><p class="step">06 / G2 JOURNEY</p><h2 id="journey-title">Local graph. Exact review. Consent-gated cloud.</h2></div>
          <span id="journey-status" class="status pending">IDLE</span>
        </div>
        <p>Runs the Master Plan journey on the approved synthetic graph document: deterministic local extraction, evidence-backed graph validation, pseudonymisation, exact-byte review, leak scanning, explicit consent, one cloud call, response validation, and local rehydration. The local engine is DETERMINISTIC, not Gemini Nano.</p>
        <ol id="journey-stepper" class="journey-stepper" aria-label="Workbench progress"></ol>
        <div class="detail"><span>Local engine</span><strong>DETERMINISTIC / DEMO-SYNTHETIC</strong></div>
        <div class="detail"><span>Cloud model</span><strong>${MODEL_NAME} / App Check required</strong></div>
        <div class="detail"><span>System instruction</span><strong>Fixed in app code; not part of the reviewed payload</strong></div>
        <div class="data-block"><span>Approved synthetic document (local only; never sent)</span><pre id="journey-source"></pre></div>
        <button id="journey-run" class="button button-dark" type="button">Run local deterministic journey</button>
        <div id="journey-result" class="result" aria-live="polite">No G2 journey has run yet.</div>

        <div id="journey-review" class="journey-review" hidden>
          <div id="journey-visual-graph" class="graph-view living-graph"></div>
          <div class="journey-graph-grid">
            <div class="data-block"><span>Pseudonymized graph (human view)</span><pre id="journey-graph"></pre></div>
            <div class="data-block"><span>Exact outgoing payload (byte-for-byte)</span><pre id="journey-payload"></pre></div>
          </div>
          <div class="journey-hash-row"><span>SHA-256</span><code id="journey-hash"></code></div>
          <div id="journey-guard" class="notice"></div>
          <label class="approval">
            <input id="journey-approval" type="checkbox" disabled>
            <span>I approve sending this exact pseudonymized graph payload to Firebase AI Logic. The original labels and rehydration map stay in this page.</span>
          </label>
          <div class="journey-actions">
            <button id="journey-deny" class="button button-dark" type="button" disabled>Keep local only</button>
            <button id="journey-approve" class="button button-accent" type="button" disabled>Send one approved request</button>
          </div>
        </div>

        <div id="journey-receipt" class="journey-receipt" aria-live="polite"></div>
        <button id="journey-export" class="button button-dark" type="button" disabled>Download sanitized evidence receipt</button>
        <button id="journey-export-pdf" class="button button-dark" type="button" aria-describedby="journey-print-note" disabled>Export sanitized PDF</button>
        <p id="journey-print-note" class="print-note">Print dialog → Save as PDF. Disable browser headers/footers for a clean artifact.</p>
        <button id="journey-retry-review" class="button button-dark" type="button" hidden>Review same payload for an additional attempt</button>
        <button id="journey-reset" class="button button-dark" type="button" disabled>Start a new journey</button>
      </section>
    </div>

    <section id="evidence" class="card workspace-section" aria-labelledby="evidence-title">
      <div class="card-heading"><div><p class="step">EVIDENCE / CURRENT SESSION</p><h2 id="evidence-title">Inspect the receipt.</h2></div><span class="status deterministic">LOCAL OBSERVATIONS</span></div>
      <p>Hashes and state changes are computed by this app. SDK source fields, deterministic output and simulated tests carry separate provenance. Independent network verification still belongs in DevTools.</p>
      <div id="evidence-view"></div>
      <details><summary>Workbench state history · locally observed</summary><ol id="journey-events" class="journey-events"></ol></details>
      <a href="#workbench">Return to workbench and download the sanitized receipt ↑</a>
    </section>
    <section id="verify" class="card workspace-section" aria-labelledby="verify-title">
      <p class="step">VERIFY / INDEPENDENT CHECKS</p><h2 id="verify-title">Check what leaves.</h2>
      <ol class="verification-guide"><li>Open DevTools → Network, preserve the log and filter for generateContent.</li><li>Run the deterministic workbench. Before approval and after Keep local only, expect zero model requests.</li><li>For a separately authorized cloud attempt, compare the exact text part and its SHA-256 with the review. The SDK also sends the disclosed fixed system instruction and schema.</li><li>Check App Check header presence without displaying its value. Inspect the actual HTTP status and returned edge.</li></ol>
      <p class="notice">Live G2, hosted App Check and current Nano offline proof are unverified. Existing G1 positive calls are historical evidence and must not be replayed for a badge.</p>
    </section>
    <section id="disclosure" class="card workspace-section" aria-labelledby="disclosure-title">
      <p class="step">DISCLOSURE / HONEST LIMITS</p><h2 id="disclosure-title">A prototype with explicit boundaries.</h2>
      <p>The initial scaffold, synthetic privacy helper and graph fixture predate the competition period. The consent boundary, workbench and evidence views are later work. Full chronology and third-party notices are in the repository documentation.</p>
      <p>Known-identifier scanning cannot guarantee anonymity. Original text and the rehydration map stay in page memory and explicit local views. Pasted-document cloud processing is blocked. No document data is stored by this app.</p>
    </section>
    <footer>
      <p>Results are independent. PASS requires a real successful operation. A local pass does not imply a cloud pass, or vice versa.</p>
      <p>Cloud model: ${MODEL_NAME} · Provider: Firebase AI Logic / Gemini Developer API</p>
    </footer>
  </main>
`

const element = (id) => document.getElementById(id)
const printReportRoot = document.createElement('div')
printReportRoot.id = 'print-report'
printReportRoot.className = 'print-report'
printReportRoot.hidden = true
printReportRoot.setAttribute('aria-hidden', 'true')
document.body.append(printReportRoot)
const localButton = element('local-run')
const deterministicButton = element('deterministic-run')
const appCheckButton = element('app-check-verify')
const cloudButton = element('cloud-run')
const approval = element('cloud-approval')
const configState = element('firebase-config-state')
const appCheckStatus = element('app-check-state')
const localStatusEls = [element('local-status'), element('local-summary')]
const deterministicStatusEls = [element('deterministic-status'), element('deterministic-summary')]
const cloudStatusEls = [element('cloud-status'), element('cloud-summary')]
const documentStatusEls = [element('document-status'), element('document-summary')]
const documentInput = element('document-input')
const documentCount = element('document-count')
const documentInspectButton = element('document-inspect')
const documentResult = element('document-result')
const documentOriginal = element('document-original')
const documentRedacted = element('document-redacted')
const documentFindings = element('document-findings')
const documentRevalidateButton = element('document-revalidate')
const documentPayloadPre = element('document-payload-pre')
const documentHashLabel = element('document-hash-label')
const documentHash = element('document-hash')
const documentApproval = element('document-approval')
const documentApproveButton = element('document-approve')
const documentRouteLocal = element('document-route-local')
const documentRouteCloud = element('document-route-cloud')
const journeyStatusEls = [element('journey-status'), element('journey-summary')]
const journeySource = element('journey-source')
const journeyRunButton = element('journey-run')
const journeyResult = element('journey-result')
const journeyReview = element('journey-review')
const journeyGraph = element('journey-graph')
const journeyPayload = element('journey-payload')
const journeyHash = element('journey-hash')
const journeyGuard = element('journey-guard')
const journeyApproval = element('journey-approval')
const journeyDenyButton = element('journey-deny')
const journeyApproveButton = element('journey-approve')
let cloudInferenceController = null
let cloudInferenceEpoch = 0
const cloudCancel = document.createElement('button')
cloudCancel.id = 'journey-cloud-cancel'
cloudCancel.type = 'button'
cloudCancel.className = 'button button-dark'
cloudCancel.hidden = true
cloudCancel.textContent = 'Cancel cloud request'
journeyApproveButton.after(cloudCancel)
cloudCancel.addEventListener('click', () => {
  cloudInferenceController?.abort()
  cloudCancel.disabled = true
  journeyResult.textContent = 'Cancellation requested. Delivery may already have occurred; no automatic retry.'
})
const journeyReceipt = element('journey-receipt')
const journeyRetryButton = element('journey-retry-review')
const journeyExportButton = element('journey-export')
const journeyExportPdfButton = element('journey-export-pdf')
const journeyResetButton = element('journey-reset')

const localPanel = document.createElement('section')
localPanel.className = 'on-device-panel'
localPanel.setAttribute('aria-labelledby', 'on-device-title')
localPanel.innerHTML = '<div class="on-device-heading"><div><p class="step">LOCAL ANALYSIS / NO CLOUD</p><h3 id="on-device-title">Complete the local analysis.</h3></div><span id="on-device-state" class="status pending">NOT CHECKED</span></div><p>Graph extraction above is deterministic. This optional step asks Chrome\'s built-in model to select one grounded relationship from the exact pseudonymous graph. If the model is unavailable, fails, or reaches its bounded timeout, the deterministic local engine completes the same bounded selection. No cloud fallback occurs.</p><button id="journey-on-device" class="button button-dark" type="button">Run local analysis · no cloud</button><button id="journey-on-device-cancel" class="button button-dark" type="button" hidden>Cancel local inference</button><p id="on-device-progress" aria-live="polite">Only an already available model may run; no download is started. If it is unavailable, deterministic fallback completes locally.</p><div id="on-device-answer" hidden><strong>Validated local result</strong><p id="on-device-edge"></p><p id="on-device-local-edge"></p><button id="on-device-inspect" class="button button-dark" type="button">Explore this relationship</button></div><p class="on-device-limits">An SDK on_device result identifies the execution route. A deterministic fallback is labeled DETERMINISTIC-LOCAL, never Gemini Nano. Exact Nano version and independent offline transport remain unverified.</p>'
journeyGuard.after(localPanel)
const onDeviceButton = element('journey-on-device')
const onDeviceCancel = element('journey-on-device-cancel')
const onDeviceStatus = element('on-device-state')
const onDeviceProgress = element('on-device-progress')
let onDeviceAttempted = false

buildWorkspaceLayout()
mountNetworkV3()
initWorkspaceTabs()
enhanceWorkspace()
const journeyDecisionReview = element('journey-decision-review')
const workbenchEmpty = element('workbench-empty')
const workbenchReviewCta = element('workbench-review-cta')
const decisionEmpty = element('decision-empty')
const decisionEvidenceCta = element('decision-evidence-cta')

function showDeviceState(state, message) {
  setStatus([onDeviceStatus], state === DeviceState.VERIFIED_ON_DEVICE ? 'pass' : state === DeviceState.AVAILABLE ? 'pending' : 'blocked', state)
  onDeviceProgress.textContent = message
  element('engine-local-analysis').textContent = state + ': ' + message
}

function showLocalAnalysisComplete(receipt) {
  const fallback = receipt?.fallback?.used === true
  element('engine-local-analysis').textContent = 'Local Analysis Complete. Engine: ' + localAnalysisEngineLabel(receipt.analysisEngine) +
    (fallback ? '. Fallback: ' + receipt.fallback.reason : '. No deterministic fallback used.') +
    '. Exact Nano version UNVERIFIED; independent offline inference NOT ESTABLISHED. No cloud sender called.'
  setStatus([onDeviceStatus], fallback ? 'deterministic' : 'pass', 'LOCAL ANALYSIS COMPLETE')
  if (fallback) {
    onDeviceProgress.textContent =
      'Completed locally with the deterministic engine. The built-in model was unavailable or did not produce a verified result. No cloud sender was called, and Gemini Nano is not claimed.'
  } else {
    onDeviceProgress.textContent =
      'Completed with SDK-reported on_device inference. Graph extraction remains deterministic, and no cloud sender was called.'
  }
}

function setStatus(elements, state, text) {
  for (const item of elements) {
    item.textContent = text
    item.className = `status ${state}`
  }
}

function errorText(error, sensitiveItems = []) {
  const configValues = [...Object.values(firebaseConfig), appCheckSiteKey, appCheckDebugToken].filter(Boolean)
  return sanitizeAuditError(error, { sensitiveItems: [...sensitiveItems, ...configValues] })
}

function isAppCheckFailure(error) {
  return /app.?check|attestation/i.test(`${error?.code ?? ''} ${error?.message ?? ''}`)
}

function getConfiguredAI() {
  return getAIWithAppCheck({
    appCheckConfigured,
    initializeAppCheck: initializeConfiguredAppCheck,
    createAI: () => getAI(firebaseApp, { backend: new GoogleAIBackend() }),
  })
}

function isGoogleChrome() {
  const brands = navigator.userAgentData?.brands
  if (brands) return brands.some(({ brand }) => brand === 'Google Chrome')
  return /\bChrome\//.test(navigator.userAgent) && !/\b(?:Edg|OPR|Electron)\//.test(navigator.userAgent)
}

const DOCUMENT_STATE_TONE = {
  [DocumentReviewState.INPUT]: 'pending',
  [DocumentReviewState.INSPECTED]: 'deterministic',
  [DocumentReviewState.REVIEW]: 'deterministic',
  [DocumentReviewState.APPROVED]: 'pass',
  [DocumentReviewState.LOCAL_UNAVAILABLE]: 'blocked',
  [DocumentReviewState.CLOUD_BLOCKED]: 'blocked',
  [DocumentReviewState.ERROR]: 'fail',
}

function setDocumentStatus(state) {
  setStatus(documentStatusEls, DOCUMENT_STATE_TONE[state] ?? 'pending', state)
}

function updateDocumentCount() {
  documentCount.textContent = `${documentInput.value.length.toLocaleString('en-US')} / ${MAX_DOCUMENT_INPUT_LENGTH.toLocaleString('en-US')}`
}

function renderDocumentFindings(findings) {
  if (!findings.length) {
    documentFindings.textContent =
      'No known sensitive patterns detected. Review the redacted preview before preparing a payload.'
    return
  }
  const total = findings.reduce((sum, finding) => sum + finding.count, 0)
  const summary = findings.map((finding) => `${finding.type} x${finding.count}`).join(', ')
  documentFindings.textContent =
    `${total} potential sensitive item${total === 1 ? '' : 's'} detected: ${summary}. Raw values are not shown or logged.`
}

function clearDocumentPayloadDisplay() {
  documentPayloadPre.textContent = ''
  documentHash.textContent = ''
  documentHashLabel.textContent = 'HASH NOT PREPARED'
  documentApproval.checked = false
  documentApproval.disabled = true
  documentApproveButton.disabled = true
}

function clearDocumentPayload() {
  documentReview.resetConsent()
  clearDocumentPayloadDisplay()
}

function updateDocumentControls() {
  const prepared = Boolean(documentReview.payloadHash)
  const reviewReady = prepared && documentReview.state === DocumentReviewState.REVIEW
  documentRevalidateButton.disabled = !documentReview.original
  documentApproval.disabled = !reviewReady
  if (!reviewReady) documentApproval.checked = false
  documentApproveButton.disabled = !reviewReady || !documentApproval.checked
}

function updateDocumentRoutes() {
  const localReady = ['available', 'downloadable', 'downloading'].includes(localAvailability)
  const localUnavailable =
    documentReview.state === DocumentReviewState.LOCAL_UNAVAILABLE ||
    localAvailability === 'unavailable' ||
    localAvailability === 'check-failed'
  documentRouteLocal.textContent = localUnavailable
    ? DocumentReviewState.LOCAL_UNAVAILABLE
    : localReady
      ? 'ELIGIBLE / NOT RUN'
      : 'CHECKING'
  documentRouteLocal.className = localReady && !localUnavailable ? 'route-ready' : 'route-blocked'
  documentRouteCloud.textContent = DocumentReviewState.CLOUD_BLOCKED
  documentRouteCloud.className = 'route-blocked'
}

function clearDocumentReviewView() {
  documentReview.reset()
  documentOriginal.textContent = ''
  documentRedacted.value = ''
  documentFindings.textContent = 'No sensitive findings yet.'
  documentRevalidateButton.disabled = true
  clearDocumentPayload()
  setDocumentStatus(DocumentReviewState.INPUT)
}

const JOURNEY_STATE_TONE = {
  [G2JourneyState.IDLE]: 'pending',
  [G2JourneyState.LOCAL_RUNNING]: 'pending',
  [G2JourneyState.LOCAL_DONE]: 'deterministic',
  [G2JourneyState.SANITIZING]: 'pending',
  [G2JourneyState.REVIEW]: 'deterministic',
  [G2JourneyState.CONSENT_DENIED]: 'blocked',
  [G2JourneyState.SENDING]: 'pending',
  [G2JourneyState.CLOUD_DONE]: 'pass',
  [G2JourneyState.CLOUD_ERROR]: 'fail',
  [G2JourneyState.CLOUD_RESPONSE_INVALID]: 'fail',
  [G2JourneyState.BLOCKED_BY_GUARD]: 'blocked',
  [G2JourneyState.LOCAL_UNAVAILABLE]: 'blocked',
  [G2JourneyState.LOCAL_AI_RUNNING]: 'pending',
  [G2JourneyState.LOCAL_AI_DONE]: 'pass',
}

function currentEvidenceReceipt() {
  if (!g2ReceiptExport) return null
  return buildEvidenceReceipt({
    ...g2ReceiptExport,
    appCheck: {
      verified: appCheckVerified,
      provider: appCheckDebugEnabled
        ? 'debug'
        : appCheckSiteKey
          ? 'recaptcha-enterprise'
          : 'none',
    },
  })
}

function currentReportEvidence() {
  const evidence = currentEvidenceReceipt()
  if (!evidence) return null
  const projection = g2Journey.review?.safeGraph
  return projection ? { ...evidence, graphProjection: projection } : evidence
}

function evidenceReportFor(evidence) {
  if (!evidence) return null
  try {
    return buildEvidenceReport(evidence)
  } catch {
    return null
  }
}

function setJourneyStatus(state, tone = JOURNEY_STATE_TONE[state] ?? 'pending') {
  setStatus(journeyStatusEls, tone, state)
  updateWorkspaceState(state, g2Journey.receipt)
  renderJourneySteps(
    element('journey-stepper'),
    state,
    g2Journey.receipt?.responseValidation,
    g2Journey.receipt?.egressAttempts,
    Boolean(evidenceReportFor(currentReportEvidence())),
  )
}

function updateG2GuardNote() {
  if (!g2ReviewedPayload) {
    journeyGuard.textContent = ''
    return
  }
  const appCheck = appCheckVerified
    ? 'App Check is verified; cloud approval is enabled.'
    : 'App Check is not verified; open Engine room > Firebase AI Logic before cloud approval. Local-only remains available.'
  journeyGuard.textContent =
    `Leak scanner PASS — the exact payload contains no original label and no rehydration-map field. ${appCheck}`
}

function updateG2Controls() {
  const state = g2Journey.state
  const reviewReady = state === G2JourneyState.REVIEW && !cloudInferenceController
  const busy = [
    G2JourneyState.LOCAL_RUNNING,
    G2JourneyState.SANITIZING,
    G2JourneyState.SENDING,
    G2JourneyState.LOCAL_AI_RUNNING,
  ].includes(state) || Boolean(cloudInferenceController)
  cloudCancel.hidden = !cloudInferenceController
  cloudCancel.disabled = cloudInferenceController?.signal.aborted ?? false
  journeyReview.hidden = !g2ReviewedPayload
  if (journeyDecisionReview) journeyDecisionReview.hidden = !g2ReviewedPayload
  if (workbenchEmpty) workbenchEmpty.hidden = Boolean(g2ReviewedPayload)
  if (workbenchReviewCta) workbenchReviewCta.hidden = !g2ReviewedPayload
  if (decisionEmpty) decisionEmpty.hidden = Boolean(g2ReviewedPayload)
  journeyRunButton.disabled = state !== G2JourneyState.IDLE
  journeyApproval.disabled = !reviewReady
  onDeviceButton.disabled = !reviewReady || onDeviceAttempted || g2Boundary.getAuditLog().length > 0
  onDeviceCancel.hidden = state !== G2JourneyState.LOCAL_AI_RUNNING
  if (!reviewReady) journeyApproval.checked = false
  journeyDenyButton.disabled = !reviewReady
  journeyApproveButton.disabled = !(
    reviewReady &&
    journeyApproval.checked &&
    Boolean(firebaseApp) &&
    appCheckConfigured &&
    appCheckVerified
  )
  journeyResetButton.disabled = state === G2JourneyState.IDLE || busy
  const evidence = currentEvidenceReceipt()
  const report = evidenceReportFor(currentReportEvidence())
  if (decisionEvidenceCta) decisionEvidenceCta.hidden = !evidence
  journeyExportButton.disabled = !evidence
  journeyExportPdfButton.disabled = !report
  journeyRetryButton.hidden = !(state === G2JourneyState.CLOUD_ERROR && g2Boundary.getAuditLog().at(-1)?.metadata?.retryEligible)
  renderJourneySteps(element('journey-stepper'), state, g2Journey.receipt?.responseValidation, g2Journey.receipt?.egressAttempts, Boolean(report))
  renderJourneyEvents(element('journey-events'), g2Journey.history)
  renderEvidenceView(element('evidence-view'), evidence)
  updateG2GuardNote()
}

function renderJourneyReview(review) {
  g2ReviewedPayload = review.outgoingPayload
  journeyReview.hidden = false
  if (journeyDecisionReview) journeyDecisionReview.hidden = false
  if (workbenchEmpty) workbenchEmpty.hidden = true
  if (workbenchReviewCta) workbenchReviewCta.hidden = false
  if (decisionEmpty) decisionEmpty.hidden = true
  journeyGraph.textContent = JSON.stringify(review.safeGraph, null, 2)
  journeyPayload.textContent = review.outgoingPayload
  journeyHash.textContent = review.payloadHash
  journeyApproval.checked = false
  renderGraphView(element('journey-visual-graph'), {
    safeGraph: review.safeGraph,
    localGraph: g2Journey.rehydrate(),
    sourceText: SYNTHETIC_GRAPH_DOCUMENT,
  })
  updateG2GuardNote()
}

function renderJourneyReceipt(receipt, route, extra = {}) {
  const lines = [
    `Route: ${route}`,
    `Cloud payload sent: ${receipt.cloudPayloadSent === null ? 'unknown' : receipt.cloudPayloadSent}`,
    `Total sender attempts: ${receipt.egressAttempts ?? receipt.auditEntry?.metadata?.totalAttempts ?? 0}`,
    `Payload hash: ${receipt.payloadHash}`,
    'Hash, route, timing and delivery: LOCALLY OBSERVED; not network attestation.',
    `Response validation: ${receipt.responseValidation ?? 'NOT_CHECKED'}`,
    'App Check: token state observed locally; request header requires DevTools verification.',
  ]

  if (receipt.provenance) {
    lines.push(`Evidence provenance: ${provenanceLabel(receipt.provenance)}`)
  }
  if (receipt.analysisEngine) {
    lines.push(`Local analysis engine: ${localAnalysisEngineLabel(receipt.analysisEngine)}`)
  }
  if (receipt.fallback?.used) {
    lines.push(`Local fallback: ${receipt.fallback.from} -> ${receipt.fallback.to} (${receipt.fallback.reason})`)
  }

  if (receipt.onDevice) lines.push('On-device reasoning: ' + receipt.onDevice.state + ' / SDK source: ' + (receipt.onDevice.inferenceSource ?? 'none'), 'Graph extraction remains deterministic. Model version UNVERIFIED; independent offline proof NOT ESTABLISHED.')
  if (route === 'LOCAL_ONLY') {
    if (extra.answer) {
      lines.push(`Validated local selection: ${extra.answer.source} -> ${extra.answer.relationship} -> ${extra.answer.target}`)
    }
    if (extra.localEdge) {
      lines.push(`Locally rehydrated selection: ${extra.localEdge.source} -> ${extra.localEdge.relationship} -> ${extra.localEdge.target}`)
    }
    lines.push('Locally rehydrated graph:')
    lines.push(JSON.stringify(receipt.graph, null, 2))
  } else {
    if (receipt.auditEntry) {
      lines.push(
        `Audit: ${receipt.auditEntry.status} / ${receipt.auditEntry.metadata.model} / ${receipt.auditEntry.latencyMs} ms`,
        `Audit attempts: ${receipt.auditEntry.metadata.attempts ?? 1}`,
        `Audit request: ${receipt.auditEntry.requestId}`,
        `Audit error: ${receipt.auditEntry.error ?? 'none'}`,
      )
    }
    if (extra.answer) {
      lines.push(
        `Validated pseudonymous edge: ${extra.answer.source} —${extra.answer.relationship}→ ${extra.answer.target}`,
      )
    }
    if (extra.localEdge) {
      lines.push(
        `Locally rehydrated edge: ${extra.localEdge.source} —${extra.localEdge.relationship}→ ${extra.localEdge.target}`,
      )
    }
    if (extra.localGraph) {
      lines.push('Locally rehydrated graph (never sent in this form):')
      lines.push(JSON.stringify(extra.localGraph, null, 2))
    }
  }

  g2ReceiptExport = { receipt, route }
  journeyReceipt.textContent = lines.join('\n')
  updateG2Controls()
}

function resetJourneyView() {
  cloudInferenceEpoch++
  cloudInferenceController?.abort()
  cloudInferenceController = null
  localInferenceEpoch++
  localInferenceController?.abort()
  localInferenceController = null
  onDeviceAttempted = false
  element('engine-local-analysis').textContent = 'No optional local analysis attempted in this journey. Graph extraction is deterministic.'
  onDeviceStatus.className = 'status pending'
  onDeviceStatus.textContent = 'NOT CHECKED'
  onDeviceProgress.textContent = 'Only an already available model may run. Downloads and browser changes require owner approval.'
  element('on-device-answer').hidden = true
  element('on-device-edge').textContent = ''
  element('on-device-local-edge').textContent = ''
  g2Router = new ConsentRouter()
  g2Boundary = new CloudEgressBoundary({ router: g2Router })
  g2Journey = new G2Journey({ router: g2Router, boundary: g2Boundary })
  g2Extraction = null
  g2SensitiveItems = []
  g2ReviewedPayload = null
  g2ReceiptExport = null
  journeyGraph.textContent = ''
  journeyPayload.textContent = ''
  journeyHash.textContent = ''
  journeyGuard.textContent = ''
  journeyApproval.checked = false
  journeyApproval.disabled = true
  journeyReview.hidden = true
  if (journeyDecisionReview) journeyDecisionReview.hidden = true
  if (workbenchEmpty) workbenchEmpty.hidden = false
  if (workbenchReviewCta) workbenchReviewCta.hidden = true
  if (decisionEmpty) decisionEmpty.hidden = false
  if (decisionEvidenceCta) decisionEvidenceCta.hidden = true
  journeyReceipt.textContent = ''
  printReportRoot.replaceChildren()
  printReportRoot.hidden = true
  printReportRoot.setAttribute('aria-hidden', 'true')
  disposeGraphView(element('journey-visual-graph'))
  journeyResult.textContent = 'No G2 journey has run yet.'
  setJourneyStatus(G2JourneyState.IDLE)
  updateG2Controls()
}

journeySource.textContent = SYNTHETIC_GRAPH_DOCUMENT

onDeviceButton.addEventListener('click', async () => {
  if (onDeviceAttempted || g2Journey.state !== G2JourneyState.REVIEW) return
  const current = g2Journey, epoch = ++localInferenceEpoch
  const controller = new AbortController()
  localInferenceController = controller
  onDeviceAttempted = true
  journeyApproval.checked = false
  element('on-device-answer').hidden = true
  let observation
  try {
    const review = current.beginOnDevice()
    if (!isGoogleChrome()) throw new NanoReadinessError('NANO_UNAVAILABLE')
    setJourneyStatus(current.state)
    updateG2Controls()
    showDeviceState(DeviceState.BLOCKED, 'Checking readiness without initializing or downloading a model…')
    const run = await runOnDeviceReview({ review, createModel: createOnDeviceModel, signal: controller.signal,
      onStage(stage) {
        if (epoch !== localInferenceEpoch || controller.signal.aborted) return
        showDeviceState(DeviceState.AVAILABLE, stage === 'AVAILABLE' ? 'Already available. No generation yet.' : stage === 'INITIALIZING' ? 'Initializing the local-only Firebase SDK model…' : 'One on-device request is running. Cloud remains unauthorized.')
      } })
    observation = run.observation
    if (epoch !== localInferenceEpoch || current !== g2Journey) return
    const receipt = current.completeOnDevice(run)
    showLocalAnalysisComplete(receipt)
    element('on-device-edge').textContent = receipt.answer.source + ' → ' + receipt.answer.relationship + ' → ' + receipt.answer.target
    element('on-device-local-edge').textContent = 'Rehydrated only here: ' + receipt.localEdge.source + ' → ' + receipt.localEdge.relationship + ' → ' + receipt.localEdge.target
    element('on-device-answer').hidden = false
    setJourneyStatus(current.state)
    renderJourneyReceipt(receipt, 'ON_DEVICE', { answer: receipt.answer, localEdge: receipt.localEdge, localGraph: receipt.graph })
  } catch (error) {
    if (epoch !== localInferenceEpoch || current !== g2Journey) return
    let failure = error
    const failed = error.observation ?? current.onDeviceObservation ?? { ...observation, state: deviceStateFor(error), failureCode: error.code, reviewedPayloadHash: current.review?.payloadHash }
    const reason = localAnalysisFallbackReason(error)
    if (reason && current.state === G2JourneyState.LOCAL_AI_RUNNING) {
      try {
        const receipt = current.completeDeterministicFallback({ observation: failed, reason })
        showLocalAnalysisComplete(receipt)
        element('on-device-edge').textContent = 'Deterministic selection: ' + receipt.answer.source + ' -> ' + receipt.answer.relationship + ' -> ' + receipt.answer.target
        element('on-device-local-edge').textContent = 'Rehydrated only here: ' + receipt.localEdge.source + ' -> ' + receipt.localEdge.relationship + ' -> ' + receipt.localEdge.target
        element('on-device-answer').hidden = false
        setJourneyStatus(current.state)
        journeyResult.textContent = [
          'Local Analysis Complete - the deterministic local engine completed the analysis from an edge already present in the reviewed graph.',
          'The built-in model was unavailable or did not return a verified result. No cloud sender was called.',
          'Engine attribution: ' + localAnalysisEngineLabel(receipt.analysisEngine) + '.',
          'Fallback reason: ' + receipt.fallback.reason + '.',
        ].join('\n')
        renderJourneyReceipt(receipt, 'LOCAL_ONLY', { answer: receipt.answer, localEdge: receipt.localEdge, localGraph: receipt.graph })
        return
      } catch (fallbackError) {
        failure = fallbackError
      }
    }
    if (current.state === G2JourneyState.LOCAL_AI_RUNNING) current.failOnDevice(failure.observation ?? failed)
    const code = /^[A-Z][A-Z0-9_]{1,79}$/.test(failure.code ?? '') ? failure.code : 'ON_DEVICE_RUNTIME_ERROR'
    showDeviceState(deviceStateFor(failure), code + '. No automatic retry or cloud authorization. Keep local only, or start a fresh review for a new local attempt.')
    setJourneyStatus(current.state)
    if (current.receipt) renderJourneyReceipt(current.receipt, 'LOCAL_ATTEMPT_FAILED')
  } finally {
    if (epoch === localInferenceEpoch) { localInferenceController = null; updateG2Controls() }
  }
})
onDeviceCancel.addEventListener('click', () => localInferenceController?.abort())
element('on-device-inspect').addEventListener('click', () => {
  const receipt = g2Journey.receipt, graph = g2Journey.review?.safeGraph
  if (!receipt?.answer || !graph) return
  activateWorkspaceTab('workbench')

  const index = graph.edges.findIndex(edge => edge.source === receipt.answer.source && edge.target === receipt.answer.target && edge.type === receipt.answer.relationship)
  const node = [...element('journey-visual-graph').querySelectorAll('.graph-node')].find(node => node.dataset.nodeId === receipt.answer.source)
  node?.focus()
  element('journey-visual-graph').querySelector('.graph-relationship[data-edge-index="' + index + '"]')?.click()
  element('journey-visual-graph').querySelector('.graph-relationship[data-edge-index="' + index + '"]')?.click()
  element('journey-visual-graph').querySelector('[data-action="source"]')?.click()
})

journeyRunButton.addEventListener('click', async () => {
  journeyRunButton.disabled = true
  journeyReceipt.textContent = ''
  journeyReview.hidden = true
  g2ReviewedPayload = null
  setJourneyStatus(G2JourneyState.LOCAL_RUNNING)
  journeyResult.textContent =
    'Running deterministic local extraction on the approved synthetic graph document...'
  try {
    const deterministic = extractDeterministicGraph()
    assertDeterministicResult(deterministic)
    g2Extraction = deterministic.extraction
    g2SensitiveItems = g2Extraction.entities.map((entity) => entity.label)
    await g2Journey.runLocal(async () => deterministic)

    setJourneyStatus(G2JourneyState.SANITIZING)
    journeyResult.textContent =
      'Validating evidence, pseudonymizing labels, scanning the exact payload, and binding its SHA-256 to consent...'
    const review = await g2Journey.prepareReview({
      sourceText: SYNTHETIC_GRAPH_DOCUMENT,
      sensitiveItems: g2SensitiveItems,
    })
    renderJourneyReview(review)
    setJourneyStatus(G2JourneyState.REVIEW)

    const bytes = new TextEncoder().encode(review.outgoingPayload).length
    journeyResult.textContent = [
      'REVIEW — deterministic local extraction completed. Graph validated, labels pseudonymized, leak scan passed, and payload hash bound to the consent request.',
      `Entities: ${g2Extraction.entities.length}; relationships: ${g2Extraction.relationships.length}.`,
      `Exact payload: ${bytes} bytes; SHA-256 ${review.payloadHash}.`,
      'Original labels and the rehydration map remain in this page. Review the exact bytes before explicit approval.',
    ].join('\n')
  } catch (error) {
    setJourneyStatus(g2Journey.state)
    journeyResult.textContent =
      `BLOCKED/FAIL — the G2 local stage did not complete. Nothing was sent. ${errorText(error, g2SensitiveItems)}`
  } finally {
    updateG2Controls()
  }
})

journeyDenyButton.addEventListener('click', () => {
  journeyDenyButton.disabled = true
  try {
    const receipt = g2Journey.denyConsent()
    setJourneyStatus(G2JourneyState.CONSENT_DENIED)
    journeyResult.textContent = receipt.egressAttempts
      ? 'LOCAL_ONLY — an additional attempt was denied. No further sender was called. Earlier delivery remains unknown; the prior attempt is retained in the receipt.'
      : 'LOCAL_ONLY — explicit consent was denied. No cloud sender was called and no audit entry was created for transmission. The graph was rehydrated locally for review.'
    renderJourneyReceipt(receipt, 'LOCAL_ONLY')
  } catch (error) {
    setJourneyStatus(g2Journey.state, 'blocked')
    journeyResult.textContent =
      `BLOCKED — consent denial did not complete. Nothing was sent. ${errorText(error, g2SensitiveItems)}`
  } finally {
    updateG2Controls()
  }
})

journeyApproval.addEventListener('change', updateG2Controls)

journeyApproveButton.addEventListener('click', async () => {
  if (!journeyApproval.checked || cloudInferenceController || !firebaseApp || !appCheckConfigured || !appCheckVerified || g2Journey.state !== G2JourneyState.REVIEW) return
  const review = g2Journey.review
  if (!review || review.outgoingPayload !== g2ReviewedPayload) {
    journeyResult.textContent =
      'BLOCKED — the reviewed payload is no longer available. Start a new journey.'
    updateG2Controls()
    return
  }

  const currentJourney = g2Journey
  const epoch = ++cloudInferenceEpoch
  const controller = new AbortController()
  cloudInferenceController = controller
  updateG2Controls()
  setJourneyStatus(G2JourneyState.SENDING)
  journeyResult.textContent =
    `Sending one approved pseudonymized graph payload to ${MODEL_NAME}. The reviewed bytes are transmitted unchanged...`
  const startedAt = performance.now()

  try {
    const ai = getConfiguredAI()
    const model = getGenerativeModel(ai, {
      mode: InferenceMode.ONLY_IN_CLOUD,
      inCloudParams: {
        model: MODEL_NAME,
        systemInstruction: G2_CLOUD_SYSTEM_INSTRUCTION,
        generationConfig: {
          responseMimeType: 'application/json',
          responseSchema: CLOUD_GRAPH_SCHEMA,
          maxOutputTokens: G2_MAX_OUTPUT_TOKENS,
        },
      },
    })

    const receipt = await currentJourney.approveAndSend({
      approved: true,
      model: MODEL_NAME,
      provenance: EvidenceProvenance.SDK_REPORTED,
      sender: createG2CloudSender({ model, reviewedPayload: review.outgoingPayload, signal: controller.signal }),
    })

    if (epoch !== cloudInferenceEpoch || currentJourney !== g2Journey) return
    if (!isSdkReported(receipt.provenance)) {
      throw new Error(
        'The cloud result is not SDK-attributed; no verified evidence badge can be shown.',
      )
    }

    const completed = g2Journey.completeCloudResult()
    const { answer, localEdge, graph: localGraph } = completed
    const elapsedMs = Math.round(performance.now() - startedAt)

    setJourneyStatus(G2JourneyState.CLOUD_DONE)
    journeyResult.textContent = [
      `PASS — CLOUD — Firebase AI Logic returned a validated edge from ${MODEL_NAME}.`,
      `Pseudonymous edge: ${answer.source} —${answer.relationship}→ ${answer.target}`,
      `Locally rehydrated edge: ${localEdge.source} —${localEdge.relationship}→ ${localEdge.target}`,
      `Evidence provenance: ${provenanceLabel(receipt.provenance)}.`,
      `Latency: ${elapsedMs} ms.`,
      'The audit entry contains no original labels, payload, or rehydration map.',
    ].join('\n')
    renderJourneyReceipt(g2Journey.receipt, 'CLOUD', { answer, localEdge, localGraph })
  } catch (error) {
    if (epoch !== cloudInferenceEpoch || currentJourney !== g2Journey) return
    const state = g2Journey.state
    if (state === G2JourneyState.CLOUD_DONE || state === G2JourneyState.CLOUD_RESPONSE_INVALID) {
      if (state === G2JourneyState.CLOUD_DONE) g2Journey.recordResponseValidation(false)
      setStatus(journeyStatusEls, 'fail', 'CLOUD_RESPONSE_INVALID')
      journeyResult.textContent =
        `FAIL — the cloud request completed but its response did not validate against the reviewed graph. No edge is presented as grounded. ${errorText(error, g2SensitiveItems)}`
      if (g2Journey.receipt) renderJourneyReceipt(g2Journey.receipt, 'CLOUD')
    } else {
      const blocked = isAppCheckFailure(error) || /\b(?:401|403)\b/.test(errorText(error, g2SensitiveItems))
      setJourneyStatus(state, blocked ? 'blocked' : 'fail')
      const audit = g2Boundary.getAuditLog().at(-1)
      const attemptCount = audit?.metadata?.attempts ?? 0
      journeyResult.textContent =
        `${blocked ? 'BLOCKED' : 'FAIL'} — the G2 cloud transmission did not complete after ${attemptCount} sender attempt(s). Delivery is unknown after a sender failure. No automatic retry occurs; another attempt requires review and fresh approval. ${errorText(error, g2SensitiveItems)}`
      if (audit) {
        renderJourneyReceipt(
          {
            route: 'CLOUD',
            cloudPayloadSent: attemptCount ? null : false,
            payloadHash: audit.payloadHash,
            provenance: EvidenceProvenance.BLOCKED,
            localProvenance: g2Journey.localProvenance,
            cloudProvenance: EvidenceProvenance.BLOCKED,
            privacyGuard: g2Journey.privacyGuard,
            auditEntry: audit,
          },
          'CLOUD_FAILED',
        )
      }
    }
  } finally {
    if (epoch === cloudInferenceEpoch && currentJourney === g2Journey) {
      cloudInferenceController = null
      updateG2Controls()
    }
  }
})

journeyResetButton.addEventListener('click', resetJourneyView)

journeyRetryButton.addEventListener('click', async () => {
  journeyRetryButton.disabled = true
  try {
    const review = await g2Journey.prepareRetryReview()
    renderJourneyReview(review)
    setJourneyStatus(G2JourneyState.REVIEW)
    journeyResult.textContent = 'REVIEW — previous delivery is unknown. The exact same bytes are shown again. Approving authorizes one ADDITIONAL cloud attempt; at most two additional attempts per journey.'
  } catch (error) {
    journeyResult.textContent = `BLOCKED — ${errorText(error, g2SensitiveItems)}`
  } finally {
    journeyRetryButton.disabled = false
    updateG2Controls()
  }
})

journeyExportButton.addEventListener('click', () => {
  const evidence = currentEvidenceReceipt()
  if (!evidence) return
  const blob = new Blob([JSON.stringify(evidence, null, 2)], {
    type: 'application/json',
  })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = `veil-proof-evidence-${Date.now()}.json`
  link.click()
  URL.revokeObjectURL(url)
})

journeyExportPdfButton.addEventListener('click', () => {
  const report = evidenceReportFor(currentReportEvidence())
  if (!report) {
    journeyResult.textContent = 'BLOCKED — PDF export requires a complete sanitized receipt.'
    return
  }
  const previousTitle = document.title
  let restored = false
  const restore = () => {
    if (restored) return
    restored = true
    printReportRoot.hidden = true
    printReportRoot.setAttribute('aria-hidden', 'true')
    printReportRoot.replaceChildren()
    document.title = previousTitle
    window.removeEventListener('afterprint', restore)
  }
  renderEvidenceReport(printReportRoot, report)
  printReportRoot.hidden = false
  printReportRoot.removeAttribute('aria-hidden')
  document.title = `VEIL PROOF evidence ${report.payload.hash.slice(0, 12)}`
  window.addEventListener('afterprint', restore, { once: true })
  try {
    window.print()
  } catch {
    restore()
  }
})

element('synthetic-input').textContent = SYNTHETIC_NOTE
element('redacted-input').textContent = redactedNote
element('cloud-payload').textContent = cloudPayload
setStatus(
  [element('privacy-status'), element('privacy-card-status'), element('privacy-summary')],
  privacyPassed ? 'pass' : 'fail',
  privacyPassed ? 'PASS' : 'FAIL',
)
element('privacy-result').textContent = privacyPassed
  ? `PASS — redacted ${emailCount} synthetic email and ${phoneCount} synthetic phone number. The approved graph payload contains only the displayed synthetic IDs and no identity mapping.`
  : 'FAIL — the expected synthetic identifiers were not safely redacted. Cloud sending is disabled.'

if (missingFirebaseFields.length) {
  configState.textContent = `Missing: ${missingFirebaseFields.join(', ')}`
  setStatus(cloudStatusEls, 'blocked', 'BLOCKED')
  element('cloud-result').textContent =
    'BLOCKED — add the required Firebase web app values to .env.local, then restart Vite.'
  element('app-check-note').textContent =
    'App Check cannot initialize until the required Firebase web app configuration is present.'
  appCheckStatus.textContent = 'Firebase config missing'
} else {
  configState.textContent = 'Required Firebase config present; values are hidden.'
  if (appCheckConfigured) {
    setStatus(cloudStatusEls, 'blocked', 'BLOCKED')
    element('cloud-result').textContent =
      'BLOCKED — verify App Check first. No Gemini request has been sent.'
    appCheckStatus.textContent = 'Not verified'
    appCheckButton.disabled = false
    element('app-check-note').textContent =
      appCheckDebugEnabled
        ? 'Local debug provider is explicitly enabled. The Firebase SDK prints its debug token to this browser’s console; register it privately in Firebase Console. The token is never shown in this page.'
        : 'A reCAPTCHA Enterprise provider is configured. Verify its App Check token before any cloud inference request.'
  } else {
    setStatus(cloudStatusEls, 'blocked', 'BLOCKED')
    element('cloud-result').textContent =
      'BLOCKED — App Check is not configured. The previous request returned HTTP 401 for an invalid App Check token; this session will not retry it.'
    element('app-check-note').textContent =
      'For this localhost test, opt into the App Check debug provider in ignored .env.local and register its debug token privately. For a deployed web app, register reCAPTCHA Enterprise instead. Enforcement remains enabled.'
    appCheckStatus.textContent = 'Not configured'
  }
}

async function checkLocalAvailability() {
  if (!isGoogleChrome()) {
    localAvailability = 'unavailable'
    updateDocumentRoutes()
    element('local-availability').textContent = 'Google Chrome required; this is not Google Chrome.'
    setStatus(localStatusEls, 'blocked', 'BLOCKED')
    element('local-result').textContent =
      'BLOCKED — open this page in Google Chrome. Other Chromium-based browsers do not count as a local inference test.'
    return
  }

  const languageModel = globalThis.LanguageModel
  if (!languageModel || typeof languageModel.availability !== 'function') {
    localAvailability = 'unavailable'
    updateDocumentRoutes()
    element('local-availability').textContent = 'Prompt API is not exposed by this browser.'
    setStatus(localStatusEls, 'blocked', 'BLOCKED')
    element('local-result').textContent =
      'BLOCKED — use a supported Chrome version/device with the built-in Prompt API available.'
    return
  }

  let availability
  try {
    availability = await Promise.race([
      languageModel.availability(nanoTextOptions()),
      new Promise((_, reject) => {
        setTimeout(
          () => reject(new Error('Prompt API availability check timed out.')),
          5000,
        )
      }),
    ])
  } catch (error) {
    localAvailability = 'check-failed'
    updateDocumentRoutes()
    element('local-availability').textContent = 'Availability check failed'
    setStatus(localStatusEls, 'blocked', 'BLOCKED')
    element('local-result').textContent = `BLOCKED — ${errorText(error)}`
    return
  }

  element('local-availability').textContent = availability

  if (!firebaseApp) {
    localAvailability = 'unavailable'
    updateDocumentRoutes()
    setStatus(localStatusEls, 'blocked', 'BLOCKED')
    element('local-result').textContent =
      `BLOCKED — Chrome reports the on-device model as ${availability}. Firebase web app configuration is still required for the Firebase AI Logic SDK check; no inference or model download has run.`
    return
  }

  localAvailability = availability
  updateDocumentRoutes()
  if (availability !== 'available') {
    setStatus(localStatusEls, 'blocked', 'BLOCKED')
    element('local-result').textContent =
      'BLOCKED - model is not already ready. Downloads require separate owner approval; no inference has run.'
    return
  }

  setStatus(localStatusEls, 'pending', 'NOT RUN')
  element('local-result').textContent =
    'Ready. Firebase SDK inference has not run yet.'
  localButton.disabled = false
}

localButton.addEventListener('click', async () => {
  if (localButton.dataset.attempted === 'true') return
  localButton.dataset.attempted = 'true'
  localButton.disabled = true
  setStatus(localStatusEls, 'pending', 'RUNNING')
  element('local-result').textContent =
    'Initializing the Firebase AI Logic on-device model for one synthetic prompt. Cloud fallback is disabled.'
  try {
    await requireReadyNano()
    const ai = getConfiguredAI()
    const model = getGenerativeModel(ai, {
      mode: InferenceMode.ONLY_ON_DEVICE,
      onDeviceParams: {
        createOptions: nanoTextOptions(),
        promptOptions: { responseConstraint: LOCAL_GRAPH_SCHEMA },
      },
    })
    await model.initializeDeviceModel((progress) => {
      const percent = Number.isFinite(progress) ? ` ${Math.round(progress * 100)}%` : ''
      element('local-result').textContent = `Chrome is preparing its on-device model.${percent}`
    })

    element('local-result').textContent = 'Running one Firebase AI Logic local-only inference…'
    const inferenceStartedAt = performance.now()
    const result = await model.generateContent(LOCAL_PROMPT)
    const inferenceDurationMs = Math.round(performance.now() - inferenceStartedAt)
    if (result.response.inferenceSource !== InferenceSource.ON_DEVICE) {
      setStatus(localStatusEls, 'blocked', 'BLOCKED')
      element('local-result').textContent =
        `BLOCKED — Firebase did not confirm ON_DEVICE (reported source: ${result.response.inferenceSource ?? 'missing'}). ONLY_ON_DEVICE was configured; no cloud fallback occurred.`
      return
    }

    assertInferenceClassification({
      classification: InferenceClassification.REAL_ON_DEVICE,
      isNativePromptApi: Boolean(globalThis.LanguageModel),
      sdkSource: result.response.inferenceSource,
    })

    const responseText = result.response.text()
    const extraction = JSON.parse(responseText)
    if (!validateLocalExtraction(extraction)) {
      setStatus(localStatusEls, 'fail', 'FAIL')
      element('local-result').textContent =
        `FAIL — inference source was ON_DEVICE, but the response did not match exactly two expected entities and one correctly directed FOUNDED edge. Latency: ${inferenceDurationMs} ms.\n\n${responseText}`
      return
    }

    setStatus(localStatusEls, 'pass', 'PASS')
    element('local-result').textContent = [
      `PASS — ${ResultClassification.REAL_ON_DEVICE} — Firebase AI Logic confirmed ${InferenceSource.ON_DEVICE}; ONLY_ON_DEVICE prevented cloud fallback.`,
      `Grounded synthetic edge: ${LOCAL_EXPECTED_EDGE.source} —${LOCAL_EXPECTED_EDGE.relationship}→ ${LOCAL_EXPECTED_EDGE.target}`,
      `Inference latency: ${inferenceDurationMs} ms`,
      `Model response:\n${responseText}`,
    ].join('\n')
  } catch (error) {
    const blocked = error instanceof NanoReadinessError || /unavailable|not available|not supported|prompt api|on.device model/i.test(
      errorText(error),
    )
    setStatus(localStatusEls, blocked ? 'blocked' : 'fail', blocked ? 'BLOCKED' : 'FAIL')
    element('local-result').textContent =
      `${blocked ? 'BLOCKED' : 'FAIL'} — Firebase AI Logic local extraction did not complete. Cloud fallback is disabled. ${errorText(error)}`
  }
})

deterministicButton.addEventListener('click', () => {
  try {
    const result = extractDeterministicGraph()
    assertDeterministicResult(result)
    setStatus(deterministicStatusEls, 'deterministic', ResultClassification.DETERMINISTIC)

    const entityF1 = (result.metrics.entities.f1 * 100).toFixed(1)
    const relationshipF1 = (result.metrics.relationships.f1 * 100).toFixed(1)
    const firstEdge = result.extraction.relationships[0]
    element('deterministic-result').textContent = [
      `${ResultClassification.DETERMINISTIC} — explicit local rules; not Gemini Nano and not a generative model call.`,
      `Source: ${ResultClassification.DEMO_SYNTHETIC} approved fixture.`,
      `Entities: ${result.extraction.entities.length}; entity F1 ${entityF1}%.`,
      `Relationships: ${result.extraction.relationships.length}; relationship F1 ${relationshipF1}%.`,
      `First edge: ${firstEdge.source} —${firstEdge.type}→ ${firstEdge.target}`,
    ].join('\n')
  } catch (error) {
    setStatus(deterministicStatusEls, 'blocked', ResultClassification.BLOCKED)
    element('deterministic-result').textContent =
      `${ResultClassification.BLOCKED} — deterministic extraction did not complete. ${errorText(error)}`
  }
})

documentInput.addEventListener('input', () => {
  updateDocumentCount()
  if (documentReview.original || documentReview.state !== DocumentReviewState.INPUT) {
    clearDocumentReviewView()
    documentResult.textContent =
      'Source changed. Inspect the document again before preparing or approving a payload.'
  }
})

documentInspectButton.addEventListener('click', () => {
  clearDocumentReviewView()
  updateDocumentCount()
  try {
    const inspection = documentReview.inspect(documentInput.value)
    documentOriginal.textContent = inspection.original
    documentRedacted.value = inspection.redactedText
    renderDocumentFindings(inspection.findings)
    setDocumentStatus(DocumentReviewState.INSPECTED)
    documentResult.textContent = inspection.hadSensitiveData
      ? 'Inspected locally. Detected patterns were replaced in the redacted preview. The original has not been sent or logged.'
      : 'Inspected locally. No known sensitive patterns were detected. Review the redacted preview before preparing a payload.'
  } catch (error) {
    documentReview.fail()
    setDocumentStatus(DocumentReviewState.ERROR)
    documentResult.textContent =
      `${DocumentReviewState.ERROR} — the document could not be inspected. Nothing was prepared or sent. ${errorText(error)}`
  }
  updateDocumentControls()
})

documentRedacted.addEventListener('input', () => {
  if (!documentReview.original) return
  try {
    documentReview.editRedacted(documentRedacted.value)
    clearDocumentPayloadDisplay()
    setDocumentStatus(DocumentReviewState.REVIEW)
    documentResult.textContent =
      'Redacted preview changed. The previous payload and consent are invalidated; revalidate before approval.'
  } catch (error) {
    clearDocumentPayloadDisplay()
    setDocumentStatus(DocumentReviewState.REVIEW)
    documentResult.textContent =
      `${DocumentReviewState.REVIEW} — the redacted preview is not valid yet. ${errorText(error)}`
  }
  updateDocumentControls()
})

documentRevalidateButton.addEventListener('click', async () => {
  documentRevalidateButton.disabled = true
  try {
    const prepared = await documentReview.prepareConsent()
    documentRedacted.value = prepared.redactedText
    documentPayloadPre.textContent = prepared.payload
    documentHash.textContent = prepared.payloadHash
    documentHashLabel.textContent = 'HASH BOUND TO CONSENT REQUEST'
    documentApproval.checked = false
    setDocumentStatus(DocumentReviewState.REVIEW)
    documentResult.textContent =
      'Payload prepared from the redacted preview. Review the exact payload and SHA-256 hash, then approve explicitly. Nothing has been sent.'
  } catch (error) {
    documentReview.fail()
    clearDocumentPayloadDisplay()
    setDocumentStatus(DocumentReviewState.ERROR)
    documentResult.textContent =
      `${DocumentReviewState.ERROR} — the payload could not be prepared. Nothing was approved or sent. ${errorText(error)}`
  } finally {
    updateDocumentControls()
  }
})

documentApproval.addEventListener('change', updateDocumentControls)

documentApproveButton.addEventListener('click', async () => {
  if (!documentApproval.checked) return
  documentApproveButton.disabled = true
  try {
    const token = await documentReview.approve(true)
    documentApproval.disabled = true
    documentHashLabel.textContent = `CONSENT ${token.status} / EXACT HASH BOUND`
    const localReady = ['available', 'downloadable', 'downloading'].includes(localAvailability)
    if (localReady) {
      setDocumentStatus(DocumentReviewState.APPROVED)
      documentResult.textContent =
        `${DocumentReviewState.APPROVED} — explicit consent is bound to the displayed hash. Local routing is eligible, but no document graph inference has run. Cloud routing remains blocked. No document was sent.`
    } else {
      documentReview.markLocalUnavailable()
      setDocumentStatus(DocumentReviewState.LOCAL_UNAVAILABLE)
      documentResult.textContent =
        `${DocumentReviewState.LOCAL_UNAVAILABLE} — explicit consent is bound to the displayed hash, but this browser cannot route the document locally. Cloud routing remains blocked. No document was sent.`
    }
    updateDocumentRoutes()
  } catch (error) {
    documentReview.fail()
    setDocumentStatus(DocumentReviewState.ERROR)
    documentResult.textContent =
      `${DocumentReviewState.ERROR} — approval did not complete. Nothing was sent. ${errorText(error)}`
  }
  updateDocumentControls()
})

function updateCloudButton() {
  cloudButton.disabled =
    !approval.checked ||
    !firebaseApp ||
    !appCheckConfigured ||
    !appCheckVerified ||
    !privacyPassed ||
    cloudAttemptStarted
}

function initializeConfiguredAppCheck() {
  if (appCheckInstance) return appCheckInstance
  if (appCheckDebugEnabled) {
    globalThis.FIREBASE_APPCHECK_DEBUG_TOKEN = appCheckDebugToken || true
    appCheckInstance = initializeAppCheck(firebaseApp, {
      provider: new CustomProvider({
        getToken: async () => {
          throw new Error('The App Check debug provider did not intercept token generation.')
        },
      }),
      isTokenAutoRefreshEnabled: false,
    })
  } else if (appCheckSiteKey) {
    appCheckInstance = initializeAppCheck(firebaseApp, {
      provider: new ReCaptchaEnterpriseProvider(appCheckSiteKey),
      isTokenAutoRefreshEnabled: false,
    })
  } else {
    throw new Error('Configure the localhost debug provider or reCAPTCHA Enterprise first.')
  }
  return appCheckInstance
}

appCheckButton.addEventListener('click', async () => {
  if (!firebaseApp || !appCheckConfigured) return

  appCheckButton.disabled = true
  appCheckStatus.textContent = 'Verifying…'
  element('app-check-result').textContent =
    'Requesting an App Check token only. No Firebase AI Logic model request will be sent.'
  try {
    const appCheck = initializeConfiguredAppCheck()
    await verifyAppCheckToken(() => getToken(appCheck, true))

    appCheckVerified = true
    appCheckStatus.textContent = 'Verified; token hidden'
    element('app-check-result').textContent =
      'PASS — Firebase App Check accepted a token. The token is not displayed or copied by VEIL PROOF. No Gemini request was sent.'
    setStatus(cloudStatusEls, 'pending', 'NOT RUN')
    element('cloud-result').textContent =
      'App Check verified. Review the exact graph payload and explicitly approve before the one cloud request.'
  } catch (error) {
    appCheckVerified = false
    appCheckStatus.textContent = 'Blocked'
    setStatus(cloudStatusEls, 'blocked', 'BLOCKED')
    if (appCheckDebugEnabled) {
      element('app-check-note').textContent =
        'Verification did not complete. Check connectivity and existing debug-token registration privately; a timeout does not prove rejection. No automatic retry or model request was made.'
    }
    element('app-check-result').textContent =
      `BLOCKED — App Check verification failed; no Gemini request was sent. ${errorText(error)}`
  } finally {
    appCheckButton.disabled = false
    updateCloudButton()
    updateG2Controls()
  }
})

approval.addEventListener('change', updateCloudButton)

cloudButton.addEventListener('click', async () => {
  if (
    !approval.checked ||
    !firebaseApp ||
    !appCheckVerified ||
    !privacyPassed ||
    cloudAttemptStarted
  ) return

  cloudAttemptStarted = true
  cloudButton.disabled = true
  approval.disabled = true
  setStatus(cloudStatusEls, 'pending', 'RUNNING')
  element('cloud-result').textContent =
    `Sending one approved synthetic graph request to ${MODEL_NAME}…`
  const requestStartedAt = performance.now()

  try {
    const ai = getConfiguredAI()
    const model = getGenerativeModel(ai, {
      model: MODEL_NAME,
      generationConfig: {
        responseMimeType: 'application/json',
        responseSchema: CLOUD_GRAPH_SCHEMA,
      },
    })
    const consentToken = await consentRouter.grantConsent({
      approved: approval.checked,
      payload: cloudPayload,
    })
    const { result } = await cloudEgressBoundary.executeCloudEgress({
      payload: cloudPayload,
      consentToken,
      sender: async (verifiedPayload) => {
        return sendApprovedSyntheticGraphPayload({
          approved: approval.checked,
          payload: verifiedPayload,
          send: (p) => model.generateContent(p),
        })
      },
      sensitiveItems: [SYNTHETIC_NOTE],
      metadata: { model: MODEL_NAME, caller: 'veil-proof-feasibility' },
    })
    const elapsedMs = Math.round(performance.now() - requestStartedAt)
    const responseText = result.response.text()
    if (!responseText.trim()) throw new Error('Firebase AI Logic returned no text.')
    const answer = validateSyntheticGraphAnswer(JSON.parse(responseText))

    setStatus(cloudStatusEls, 'pass', 'PASS')
    element('cloud-result').textContent = [
      `PASS — ${ResultClassification.CLOUD} — Firebase AI Logic returned a real response from ${MODEL_NAME}.`,
      `Latency: ${elapsedMs} ms.`,
      `Grounded edge: ${answer.source} —${answer.relationship}→ ${answer.target}.`,
      `Model response:\n${responseText}`,
    ].join('\n')
  } catch (error) {
    const elapsedMs = Math.round(performance.now() - requestStartedAt)
    const blocked = isAppCheckFailure(error) || /\b(?:401|403)\b/.test(errorText(error))
    setStatus(cloudStatusEls, blocked ? 'blocked' : 'fail', blocked ? 'BLOCKED' : 'FAIL')
    element('cloud-result').textContent = blocked
      ? `BLOCKED — Firebase rejected the single request, likely due to App Check. Elapsed: ${elapsedMs} ms. No automatic retry was made. Details: ${errorText(error)}`
      : `FAIL — the single Firebase AI Logic request did not produce a verified grounded answer. Elapsed: ${elapsedMs} ms. No automatic retry was made. Details: ${errorText(error)}`
  }
})

updateDocumentCount()
updateDocumentRoutes()
updateG2Controls()
checkLocalAvailability()
