> November 27 release candidate: recovered OpenCode local-first integration completed; **264 unit tests**, **66 production browser checks**, **45 MOCK-only fallback UI checks**, and production build pass. The original genuine Nano and local-browser G2/T7 evidence retains its scope. Current release is prepared locally; Nano 4 compliance, full OS-offline inference and hosted App Check remain unverified. No new Nano diagnostics or cloud inference were performed.

# VEIL PROOF

VEIL PROOF is a privacy-first hybrid AI feasibility prototype for the #BuildHybridAI 2026 hackathon. It demonstrates a deterministic local graph workflow, exact-byte human review, explicit consent, a single consent-gated Firebase AI Logic cloud call, response validation, and local rehydration.

This repository is a **competition prototype with disclosed limits**. The workbench now uses one resilient local-first flow: deterministic graph extraction, optional genuine Firebase SDK on-device edge selection, and deterministic fallback only when that local model attempt is unavailable, fails, or reaches its bounded timeout. Fallback results are labelled `DETERMINISTIC_LOCAL` and are never attributed to Gemini Nano. No local failure triggers cloud transmission. Two independent historical product generations returned SDK `on_device`, passed response validation and local rehydration, and matched observed native output hashes; this is additional to the older diagnostic pair. Full offline transport proof and exact Nano 4 attribution remain unverified. Hosted App Check and submission gates remain separate. See [on-device proof and reproduction](docs/ON-DEVICE-PROOF.md) and `docs/VERIFICATION.md`.

Rights and distribution scope: [RIGHTS-REVIEW.md](docs/RIGHTS-REVIEW.md). Project-owned contributions use Apache-2.0; retained Vite scaffold portions and dependencies keep their upstream licenses.

## Current status

| Area | Status | Evidence |
|---|---|---|
| G1 Firebase AI Logic cloud boundary | POSITIVE CALLS VERIFIED; T7 LOCAL PASS / HOSTED BLOCKED | Prior 3/3 positive report retained. A controlled local-browser header-removal test now returned HTTP 401/UNAUTHENTICATED with explicit App Check rejection and correlated absence evidence; this is browser observation, not packet or hosted attestation. The historical unbound negative capture remains documented; no live replay. |
| G2 local deterministic journey | VERIFIED PASS | Browser reaches review with 7 pseudonymous nodes, 8 edges, a 1,709-byte exact payload, local denial, local rehydration, and reset. |
| G2 mocked cloud sender | VERIFIED PASS | The sender receives the exact reviewed payload once; response validation, local rehydration, and sanitized audit pass. |
| G2 live cloud end-to-end | LOCAL BROWSER PASS / HOSTED BLOCKED | One controlled local-browser POST returned HTTP 200 with SDK `in_cloud`, validated response, local rehydration and a sanitized receipt. A prior Node SDK/service 200 remains retained. Hosted origin/provider proof is missing. |
| G2a real Gemini Nano | PRODUCT ON_DEVICE VERIFIED / OVERALL PARTIAL | Two November 22 product generations with matching SDK/native output hashes, exact prompt bindings, validated graph answers and zero cloud sender attempts. Full offline transport and exact Nano 4 attribution remain unverified. Deterministic extraction stays separate. |
| Resilient local analysis | LOCAL PASS | Deterministic extraction plus optional SDK `on_device` selection. Unavailable, failed, or timed-out local model attempts fall back to an edge already present in the reviewed graph; fallback is labelled `DETERMINISTIC_LOCAL`, never Gemini Nano, and never authorizes cloud. |
| Hosted judging access | BLOCKED | No verified hosted URL; local production site key is unset. Console provider/enforcement state is unknown. |
| Seven-tab workspace + PDF | LOCAL PASS | Seven approved tabs, separate Workbench/Decision ownership, V3 isolation, repaired seven-node graph, Back/Forward history and a sanitized three-page PDF pass 66/66 production browser checks. |
| Submission pack | INCOMPLETE | License and disclosure are present; public source is stale at `8566a84`; final commit, video, final Devpost text, and user eligibility/registration confirmation remain open. |

## What the app does

1. Shows a fixed synthetic graph document. No user documents are uploaded to a server.
2. Runs deterministic local extraction and validates the graph against evidence in the source text.
3. Optionally asks an already-available Chrome built-in model to select one grounded edge. If that bounded local attempt is unavailable, fails, or times out, the deterministic engine completes the same selection from an edge already present in the reviewed graph. A fallback is labelled `DETERMINISTIC_LOCAL`, not Gemini Nano, and never triggers cloud.
4. Replaces original labels with pseudonymous IDs and keeps the rehydration map in memory only.
5. Shows the exact outgoing JSON bytes, their SHA-256 hash, and a leak-scanner result.
6. Requires an explicit boolean approval bound to that exact payload hash.
7. Sends one request to Firebase AI Logic only after App Check is verified.
8. Validates the returned edge through the journey controller, rehydrates locally, and records a sanitized audit entry with provenance tags.
9. Allows a sanitized evidence receipt to be downloaded as canonical JSON and as a three-page human-readable PDF. Original labels, payload bytes, and the rehydration map are not exported.

The Dark Shell + Light Document workspace includes seven persistent product areas, desktop/mobile navigation with Back/Forward history, a state-derived workbench stepper, a keyboard-accessible directed graph and table, a provenance-tagged evidence panel, local state history, verification guidance and disclosure. The local analysis flow shows “Local Analysis Complete” when either the SDK-reported on-device result or the deterministic fallback produces a valid result; Evidence & Reports keeps those attributions separate. These states do not certify hosted App Check, full offline transport or an exact Nano version.

A separate document-review card accepts pasted text for local-only inspection and redaction. Cloud routing for pasted documents is deliberately blocked in this phase.

## Quick start

Requirements (verified with Node.js 24.22.1 and npm 11.19.1):

- Node.js and npm.
- Use Node.js 22.12+ (24 LTS recommended) for the installed Vite toolchain.
- Google Chrome desktop for the browser checks.
- A Firebase web app if you want to exercise App Check and cloud inference.

Install and run:

```powershell
npm ci
Copy-Item .env.example .env.local
# Fill the Firebase web app values in .env.local. Never commit .env.local.
npm run dev
```

Open the Vite URL in Chrome desktop.

Firebase configuration is optional for deterministic analysis and the local-only model route. That route uses explicitly synthetic SDK configuration, as in the retained genuine diagnostics; it does not initialize App Check or use live project credentials. Chrome must already report its English text model available. Downloadable/downloading states stop before model creation; downloads and browser changes require owner approval. If the model is unavailable, fails, or times out, the deterministic engine completes the same bounded edge selection locally and the evidence labels the fallback `DETERMINISTIC_LOCAL`.

### Firebase configuration

`.env.example` documents the required variables:

- `VITE_FIREBASE_API_KEY`
- `VITE_FIREBASE_PROJECT_ID`
- `VITE_FIREBASE_APP_ID`
- `VITE_FIREBASE_AUTH_DOMAIN` (optional)
- `VITE_FIREBASE_APP_CHECK_RECAPTCHA_ENTERPRISE_SITE_KEY` (hosted App Check)
- `VITE_FIREBASE_APPCHECK_DEBUG` (localhost debug provider only)
- `APPCHECK_DEBUG_TOKEN` (optional already-registered local debug token; no `VITE_` prefix)

The debug token is exposed only to the Vite development server. `vite.config.js` sets `__APPCHECK_DEBUG_TOKEN__` only when `command === 'serve'`, so a production build does not embed the token. Do not add localhost to a production reCAPTCHA key's allowed domains.

### App Check

The cloud routes require App Check and never bypass enforcement. The separate ONLY_ON_DEVICE service does not use the cloud project or initialize App Check.

- Local development: set `VITE_FIREBASE_APPCHECK_DEBUG=true`, start Vite, and click **Verify App Check (no Gemini request)**. Register the SDK-printed debug token privately in Firebase Console.
- Hosted deployment: register a reCAPTCHA Enterprise web provider for the hosted origin and set `VITE_FIREBASE_APP_CHECK_RECAPTCHA_ENTERPRISE_SITE_KEY`.
- The page reports only whether a token was accepted. It never displays the token value.

### Run the G2 journey

Click **Analyze synthetic case**, inspect the pseudonymized graph and exact outgoing payload, then choose:

- **Keep local only** to deny consent and rehydrate locally, or
- **Run local analysis · no cloud** for one bounded, cancelable local analysis on the reviewed pseudonymous graph. It first uses an already-available Chrome built-in model; on unavailable, failure, or timeout it completes with the deterministic local engine. Cloud approval is cleared; no cloud fallback occurs. A fresh journey is required for another local attempt, or
- check the approval box and **Send one approved request** after App Check is verified.

The approve button stays disabled until App Check is verified and the exact payload is approved.

## How Firebase AI Logic is used

`src/main.js` imports `getAI`, `GoogleAIBackend`, `getGenerativeModel`, `InferenceMode`, `InferenceSource` and `Schema` from `firebase/ai`. `getConfiguredAI()` initializes App Check before creating the cached AI service through `src/firebase-ai.js`.

- Product local integration: `src/firebase-local.js` creates a dedicated SDK service with `InferenceMode.ONLY_ON_DEVICE`. `src/on-device-workflow.js` gates initialization on readiness, hashes the graph-bound prompt, makes one generation, and rejects missing or cloud source attribution. `G2Journey` validates the returned edge and rehydrates locally. `src/local-analysis.js` classifies bounded Nano failures and selects an edge already present in the reviewed graph for deterministic fallback; it never invents an edge or calls cloud. The controller has a 180-second total bound and explicit cancellation; the successful historical cold run needed 75 seconds. Independent full offline proof remains outstanding. If the model result is SDK-reported, evidence says so; if fallback is used, evidence says `DETERMINISTIC_LOCAL` and `NOT GEMINI NANO`.
- G2 cloud: `getGenerativeModel(ai, { mode: InferenceMode.ONLY_IN_CLOUD, inCloudParams: { model, systemInstruction, generationConfig } })`. The single-use boundary invokes `createG2CloudSender()` with the exact reviewed string. `generateContent()` returns `{ response }`; text is read from `result.response.text()`.
- G1 retains its previously verified legacy cloud model configuration and synthetic fixture. It was not called again during recovery.
- The G2 model system instruction and response schema are fixed application code, additional to the reviewed graph text. Inspect the full SDK request envelope in DevTools during an owner-approved live run. The hash covers the reviewed text part, not the whole HTTP envelope.
- `scripts/local-benchmark.js` is a separate, click-only `ONLY_ON_DEVICE` diagnostic. `PREFER_ON_DEVICE` automatic cloud fallback is never used. Remote Config is not implemented.

## Privacy and network behavior

- The G2 local engine is labeled `DETERMINISTIC / DEMO-SYNTHETIC`. It is not Gemini Nano. A successful SDK `on_device` result is labelled separately; a deterministic fallback is never upgraded to Nano or AI inference.
- Original labels and the rehydration map never enter the outgoing payload.
- A leak scanner checks the exact outgoing string for raw, case-varied, URL-encoded, Base64, hex, whitespace-split, and zero-width-split identifiers.
- Consent is strict boolean `true`, bound to a SHA-256 hash, expiring, and revocable.
- Cloud egress is centralized. The sender receives the exact reviewed payload.
- There are **no automatic retries**. Only 429/500/503 failures can offer an additional attempt, at most two per journey. Each requires reopening the identical payload and granting fresh explicit approval. All other failures stop. Failed delivery is reported as unknown because a sender error does not prove that no data left.
- Audit entries contain a request ID, hash, status, latency, model label, attempt count, and sanitized error. They do not contain original labels, raw payloads, or the rehydration map.
- Evidence distinguishes SDK source fields, local observations, deterministic output, mocks and unverified results. A boolean `sdkReported` marker is insufficient. This is app-generated evidence, not cryptographic or network attestation; a stub can imitate SDK fields, so mocked tests remain mock evidence.
- The app does not deploy itself, change Firebase Console settings, or create cloud resources.

## Tests and build

```powershell
npm test
npm run build
git diff --check
```

Coverage includes privacy redaction and adversarial encodings, 200 synthetic documents, strict consent and hash binding, retry/failure behavior, pseudonymisation, local rehydration, graph grounding, G2 response validation, provenance, and App Check ordering.

On Windows with a restricted PowerShell script policy, use `npm.cmd`. The final integrated workspace passes **264/264 unit tests**, a **62-module production build** and **66/66 production browser checks**. The focused fallback tests cover Nano unavailable, timeout, runtime failure, successful deterministic fallback, accurate provenance, ineligible cancellation/hash/cloud-source cases, and zero unauthorized cloud egress. The browser suite retains the seven-tab workspace, separate Workbench/Decision ownership, V3 counts, repaired seven-node graph geometry, exact payload hash, local denial/rehydration, JSON receipt download, sanitized three-page PDF, PDF graph label clearance, storage/console leak checks, responsive overflow, reduced motion, keyboard focus, compact desktop actions and Back/Forward history. Clean-clone reproducibility and recovery-bundle verification for the new sanitized release candidate are recorded in the final integration report. Start Vite or `npm run preview`, then run `npm.cmd run test:browser -- http://127.0.0.1:5173` or the preview origin. Set `CHROME_PATH` if needed. Recorded smoke evidence is in `docs/reports/evidence/2026-11-26-final-integration-browser-smoke.json`.

Known-identifier scanning is not a proof of anonymity. Unknown free-text secrets and unseen encodings may escape deterministic rules. Originals live in page memory and explicit local graph/document views; the exported evidence receipt excludes their content. No document data is persisted by app code.

## Documentation

- `docs/reports/2026-11-26-final-integration.md` - Codex repair integration, resilient local-first fallback, verification and release-candidate status.
- `docs/TECHNICAL-RESOLUTION-2026-11-26.md` - bounded App Check verification, strict T7 provenance and retained live localhost evidence.
- `docs/reports/2026-11-25-final-competition-closeout.md` - prior seven-tab/PDF workspace evidence, graph repair, UI review and remaining gates.
- `docs/COMPLIANCE-MATRIX.md` - C1-C18 submission compliance matrix.
- `docs/VERIFICATION.md` - T1-T14 verification matrix and evidence.
- `docs/SUBMISSION-CHECKLIST.md` - submission materials, approvals, and blockers.
- `docs/DEVPOST-SUBMISSION.md` - draft Devpost description, video script, and tagline.
- `docs/DISCLOSURE.md` - pre-existing versus competition-period work.
- `docs/reports/2026-11-20-codex-recovery.md` - recovered work, repaired defects, evidence, and remaining approvals.
- `docs/reports/2026-11-20-codex-sprint-2.md` - current integration/UI work, clean-clone results, publication decision and tomorrow's tasks.
- `docs/reports/2026-11-20-final-closeout.md` - offline T7 forensics and the isolated asset-filtered publication review candidate. Never publish the original archive unfiltered.
- `docs/ASSET-AUDIT.md` - tracked assets, private preservation proof and conservative publication exclusions.
- `docs/THIRD-PARTY-LICENSES.md` - dependency and asset audit, including an unresolved raster-asset provenance question.
- `docs/PUBLICATION-PLAN.md` - publication procedure and the dated conditional authorization.
- `docs/reports/2026-11-19-final-closeout.md` - prior closeout evidence.
- `docs/reports/2026-11-19-g1-real-cloud-verification.md` - G1 real-cloud evidence.
- `docs/reports/2026-11-19-g2-ui-integration.md` - G2 integration evidence.
- `docs/opencode-g2a-report.md` - G2a blocked diagnosis.

## Limitations and non-claims

- A prior Node SDK/service G2 200 remains retained. A controlled local-browser G2 POST now also returned HTTP 200, SDK `in_cloud`, validated response, local rehydration and a sanitized receipt; hosted G2 and hosted App Check remain unverified. One controlled local-browser T7 header-removal test returned HTTP 401/UNAUTHENTICATED with explicit App Check rejection; this is browser observation, not packet or hosted attestation.
- Two November 22 product SDK `on_device` results are verified separately from the two November 21 diagnostic results. Page CSP blocked connection attempts; navigator remained online during the successful product runs. Full offline transport and exact Nano 4 attribution remain unverified. Deterministic graph extraction is separate from model inference. A deterministic fallback is not Nano inference and is retained as a distinct provenance event.
- No hosted judging URL is verified. A missing local production site key does not establish Console provider state.
- Source publication does not supply a demo video or Devpost project; those remain incomplete.
- The [official rules](https://firebasehybridaihackathon.devpost.com/rules) and [overview](https://firebasehybridaihackathon.devpost.com/) were successfully checked during Codex recovery on November 20. This supersedes the earlier OpenCode 403 result; re-check before submitting.
- Eligibility, age of majority, employer consent, platform selection, and Devpost registration require the submitter's confirmation.

## Official rules and submission-period note

The project's Master Plan records the submission period boundary as 2026-11-11 at 1:30 PM Pacific Time. The pre-existing and competition-period work is disclosed in `docs/DISCLOSURE.md`. Re-check the official rules before submitting; do not rely on cached rule text.

## Pre-existing code vs built during the Submission Period

The scaffold, initial privacy helper, graph fixture/scoring, and cloud-graph helper predate the period. Consent, the guarded egress boundary, evidence-backed graph preparation, deterministic demo, G2 journey/UI, response validation, provenance and recovery repairs are later work. Preserve all Git history. `docs/DISCLOSURE.md` distinguishes the November 11 pre-period planning commits from the November 12 documentation update and records uncertain asset rights.

## License

Apache License 2.0. See `LICENSE`. Third-party components retain their own licenses; see `docs/DISCLOSURE.md`.

## Isolated visual and demo tooling

The workbench uses the approved Dark Shell + Light Document palette, an original privacy-boundary SVG, linked original/payload views, and a real directed relationship graph with selection, keyboard navigation, zoom/pan and table access. No remote fonts, analytics or graph library were added.

After owner authorization for a temporary browser profile, run `node scripts/with-local-server.mjs scripts/visual-regression.mjs http://127.0.0.1:5197` to compare reviewed screenshots and check keyboard/graph behavior. Baselines are Chrome/Windows/system-font specific; update them only after visual review. `scripts/capture-visuals.mjs` captures actual synthetic/local product states.

The owner video package is retained privately and is not a finished or published submission video. Two historical Firebase SDK on_device diagnostic successes remain genuine historical evidence; deterministic fallback, mocked tests and particle animation are not AI execution proof.

### Isolated Living Network V2 review

The local sprint branch implements draggable/pannable/zoomable directed graph exploration, exact source evidence, a readable table and larger typography. View changes and local rehydration do not change the approved payload or consent hash. Fit preserves dragged positions; Reset restores the current layout. Source opens evidence; node positions are memory-only and reset on new analysis, responsive layout change or reload. The workbench remains the deterministic approved synthetic case, with cloud/Nano gates unchanged. V2 rollback and V3 remain available. The original private implementation reports are retained outside the publication projection.

## Local judging route (November 23 release preparation)

Follow [the deterministic three-minute demo](docs/JUDGING-DEMO.md) without credentials or generation. Legacy model benchmarks are now inside a closed Advanced disclosure; opening it does not run a model. [Deployment/live prerequisites](docs/DEPLOYMENT-PREREQUISITES.md) identify the separate owner-approved gates. The seven-tab workspace, five-stage rail and receipt-gated JSON/three-page PDF export are included.
