# VEIL PROOF — November 18 Closeout, Master Plan Alignment & G2 Readiness

**Date:** 2026-11-18  
**Repository:** `C:\Users\user\veil-proof`  
**Branch:** `qa/nov16-benchmark-diagnostics`  
**Task type:** Safe inspection, verification, testing, documentation, and narrowly scoped confirmed fixes  
**Report path:** `docs/reports/2026-11-18-closeout-and-g2-readiness.md`

## Executive Verdict

**GO WITH BLOCKERS for the November 18 documentation closeout. NO-GO for claiming G1 or G2a PASS. NO-GO for starting broad-document cloud ingestion without approval.**

The dual-engine architecture is present and its deterministic path is verified by automated tests, a production build, and an automated headless-browser interaction. The existing Gemini Nano path still uses Firebase AI Logic with `ONLY_ON_DEVICE` and a strict `ON_DEVICE` source gate. Privacy, consent, exact-hash payload binding, and audited cloud egress are covered by unit tests.

The real G2a gate remains blocked. G1 cloud success is not proven in repository evidence. No real HTTP 200, App Check header capture, or successful repeatability artifact exists. The complete G2 user journey is not implemented beyond fixed synthetic payloads.

**MASTER_PLAN_NOT_AVAILABLE.** No DOCX, PDF, or Markdown copy of “VEIL PROOF — Master Development, Repair and Submission Plan” dated November 14, 2026 was found in the repository. The known schedule supplied in the task prompt is treated as planning context, not as a verified copy of the Master Plan. No line-by-line compliance claim is made.

No source code, tests, configuration, secrets, deployment state, or remote state were changed. One new report file was added. No real Gemini Nano benchmark, real cloud request, deployment, or push was performed.

## Scope and Evidence Standard

Factual claims use these labels:

- **VERIFIED** — directly checked in the repository, automated output, or a locally executed safe browser test.
- **REPORTED** — supplied by the user, prior notes, or the task prompt but not independently reproduced in this closeout.
- **HYPOTHESIS** — plausible inference or residual risk without direct reproduction.
- **NOT_INSPECTED** — not checked, unavailable, or outside the safe scope of this task.

Automated unit tests use mocks where cloud transmission is involved. They do not prove Firebase/backend, App Check, or real model behavior.

## Actual Files Inspected

### Repository and documentation

- `.gitignore`
- `package.json`
- `README.md`
- `index.html`
- `PREFLIGHT_PROGRESS.md`
- `PRE_FLIGHT_HANDOFF.md`
- `docs/qa/QA-2026-11-17.md`
- `docs/opencode-g2a-report.md`
- `docs/opencode-dual-engine-report.md`
- `docs/reports/2026-11-18-dual-engine-architecture.md`

### Application and library source

- `src/main.js`
- `src/deterministic-extractor.js`
- `src/consent-router.js`
- `src/privacy-guard.js`
- `src/cloud-boundary.js`
- `src/cloud-graph.js`
- `src/privacy.js`
- `src/local-inference.js`
- `src/graph-benchmark.js`
- `src/firebase-ai.js`
- `src/style.css`
- `scripts/local-benchmark.js`

### Tests

- `test/deterministic-extractor.test.js`
- `test/privacy-guard.test.js`
- `test/consent-router.test.js`
- `test/cloud-boundary.test.js`
- `test/cloud-graph.test.js`
- `test/graph-benchmark.test.js`
- `test/local-inference.test.js`
- `test/local-benchmark.test.js`
- `test/firebase-ai.test.js`
- `test/privacy.test.js`

### Not inspected

- `.env.local` was deliberately not read, printed, or modified.
- Backup file contents were not reviewed. The backup inventory was preserved.
- `dist/` contents were not manually audited; the build regenerated ignored output.
- External Firebase Console state, App Check registration state, cloud quota, and live network traces were not inspected.
- The original Master Plan DOCX/PDF was not present and therefore was not inspected.

## Actual Files Changed

Only one repository file was added by this closeout:

- `docs/reports/2026-11-18-closeout-and-g2-readiness.md`

No source code, tests, package files, environment files, Firebase settings, or deployment files were changed.

The existing dirty worktree and untracked backups were preserved. No duplicate reports, backup files, malformed untracked files, or temporary benchmark code were deleted.

## Tests and Build Output

### Automated tests

Command:

```text
npm test
```

Result:

```text
tests 57
pass 57
fail 0
cancelled 0
skipped 0
todo 0
duration_ms 347.2487
```

**Status: VERIFIED.** This is a unit/integration-logic suite using synthetic data and mocks for cloud transmission. It does not prove live Firebase, App Check, or Gemini Nano behavior.

### Production build

Command:

```text
npm run build
```

Result:

```text
vite v8.3.7 building client environment for production...
29 modules transformed.
dist/index.html                    1.35 kB | gzip: 0.65 kB
dist/assets/index-DPVJdXss.css     4.68 kB | gzip: 1.69 kB
dist/assets/local-benchmark-...js  12.54 kB | gzip: 4.80 kB
dist/assets/index-...js           123.99 kB | gzip: 37.40 kB
built in 336ms
```

**Status: VERIFIED.** A successful build does not establish runtime model readiness or cloud success.

### Headless browser UI smoke test

A VEIL PROOF Vite server was started on `127.0.0.1:5188`, separate from an unrelated Vite server already running on port 5173. Google Chrome headless was driven through the local DevTools protocol. The deterministic button was clicked programmatically.

**VERIFIED results:**

- Page title: `VEIL PROOF — Feasibility Test`
- Steps rendered in order:
  - `01 / LOCAL`
  - `02 / DETERMINISTIC`
  - `03 / CLOUD`
  - `04 / PRIVACY`
- Deterministic status: `DETERMINISTIC`
- Deterministic summary: `DETERMINISTIC`
- Deterministic result:
  - `DETERMINISTIC — explicit local rules; not Gemini Nano and not a generative model call.`
  - `Source: DEMO/SYNTHETIC approved fixture.`
  - `Entities: 7; entity F1 100.0%.`
  - `Relationships: 8; relationship F1 100.0%.`
  - `First edge: Alice Alder —OWNS→ Cedar Labs`
- Cloud status: `BLOCKED`
- Cloud button disabled: `true`
- Privacy summary: `PASS`
- No Firebase API-key pattern was present in the rendered body text.

**Limitations:** This was automated headless interaction, not manual native Chrome UX review. The deterministic error branch was inspected in source but not runtime-exercised. The local card was still `CHECKING` at snapshot time. No model inference or cloud request occurred.

## Dual-Engine Verification

| Claim | Result | Label | Evidence |
|---|---|---|---|
| Gemini Nano path still uses Firebase AI Logic | **VERIFIED** | VERIFIED | `src/main.js:348` configures `InferenceMode.ONLY_ON_DEVICE` |
| `REAL_ON_DEVICE` requires SDK-confirmed `ON_DEVICE` | **VERIFIED** | VERIFIED | `src/main.js:362`; `src/consent-router.js:232-248`; automated tests |
| Local path has no cloud fallback mode | **VERIFIED** | VERIFIED | `ONLY_ON_DEVICE` configuration; no fallback branch |
| Deterministic engine is labeled `DETERMINISTIC` / `DEMO/SYNTHETIC` | **VERIFIED** | VERIFIED | `src/deterministic-extractor.js:9-23`; unit tests; headless UI result |
| Deterministic result cannot be labeled Gemini Nano / `REAL_ON_DEVICE` | **VERIFIED** | VERIFIED | `assertDeterministicResult()` at `src/deterministic-extractor.js:173`; unit tests |
| Deterministic engine rejects arbitrary documents | **VERIFIED** | VERIFIED | `assertApprovedDocument()` at line 87; `UNSUPPORTED_DOCUMENT` test |
| Deterministic card, button, and success handler work in a browser | **VERIFIED** | VERIFIED | Headless Chrome click test |
| Deterministic error branch works at runtime | **NOT_INSPECTED** | NOT_INSPECTED | Source inspected; no runtime error injection performed |
| No automatic cloud fallback was introduced | **VERIFIED** | VERIFIED | Source inspection; cloud path requires explicit click, approval, App Check, and consent |
| Live Gemini Nano inference still works | **NOT_INSPECTED** | REPORTED / NOT_INSPECTED | Nine historical `ON_DEVICE` responses are user-reported; no live run in this task |

## Privacy and Security Verification Matrix

| Control | Result | Label | Evidence |
|---|---|---|---|
| PII detection for email, phone, SSN, valid card, secrets | **VERIFIED** | VERIFIED | `src/privacy-guard.js`; `test/privacy-guard.test.js` |
| Redaction to allowlisted placeholders | **VERIFIED** | VERIFIED | `redactSensitiveContent()` and tests |
| Fail-closed invalid, oversized, null-byte input | **VERIFIED** | VERIFIED | `validateInputString()` and tests |
| Exact outgoing payload is displayed | **VERIFIED** | VERIFIED | `src/main.js` sets `#cloud-payload` to the fixed `cloudPayload` |
| Consent requires strict boolean `true` | **VERIFIED** | VERIFIED | `src/consent-router.js:127-160`; tests |
| Consent is bound to exact SHA-256 payload hash | **VERIFIED** | VERIFIED | `src/consent-router.js:171-210`; tests |
| Payload change invalidates prior consent | **VERIFIED** | VERIFIED | `PAYLOAD_HASH_MISMATCH`; consent and cloud-boundary tests |
| All cloud calls pass through one audited boundary | **VERIFIED** | VERIFIED | Only cloud `generateContent` wrapper is inside `CloudEgressBoundary.executeCloudEgress()` at `src/main.js:524-531`; boundary at `src/cloud-boundary.js:36` |
| No cloud transmission before explicit approval | **VERIFIED** | VERIFIED | Cloud button gating; boundary consent check; unit tests; no live request |
| App Check initializes before AI service creation | **VERIFIED** | VERIFIED | `src/firebase-ai.js`; `test/firebase-ai.test.js` |
| App Check token is not displayed or copied by the app | **VERIFIED** | VERIFIED | `src/main.js` checks token presence only; token value not rendered |
| Live App Check acceptance | **BLOCKED** | REPORTED / NOT_INSPECTED | Earlier HTTP 401 is recorded; no successful verification artifact |
| Pseudonym mapping and original labels stay out of abstract graph payload | **VERIFIED** | VERIFIED | `createPseudonymizedGraph()`; `test/graph-benchmark.test.js` |
| Pseudonymization is wired into the end-to-end cloud journey | **NOT_INSPECTED** | NOT_INSPECTED | Helper exists but is not used by the fixed synthetic cloud request |
| Audit log cannot be modified externally | **VERIFIED** | VERIFIED | `getAuditLog()` and `test/cloud-boundary.test.js` |
| Audit error strings are guaranteed sanitized against arbitrary sender errors | **HYPOTHESIS** | HYPOTHESIS | `CloudEgressBoundary` stores `error.message` in the audit entry. Current fixed path does not demonstrate a leak, but no test proves arbitrary sender errors are scrubbed. Hardening requires approval. |
| No automatic cloud retry | **VERIFIED** | VERIFIED | `cloudAttemptStarted` latch at `src/main.js:503`; no retry branch |

## G1 and G2a Status

### G1 — Firebase cloud success

**Status: BLOCKED / NOT VERIFIED.**

- **REPORTED:** An earlier approved synthetic request reached Firebase AI Logic and returned HTTP 401 because the App Check token was invalid.
- **NOT_INSPECTED:** A real HTTP 200 cloud response.
- **NOT_INSPECTED:** A captured `X-Firebase-AppCheck` header or equivalent request trace.
- **NOT_INSPECTED:** Repeatability of a successful cloud request.
- **VERIFIED:** The application path is consent-gated and audited; automated negative tests pass.
- **VERIFIED:** The current cloud payload is fixed synthetic data only.

A G1 PASS cannot be claimed from mock tests, a build, or the existing 401 evidence.

### G2a — Real Gemini Nano quality and stability

**Status: BLOCKED.**

- **REPORTED:** A prior benchmark returned nine `ON_DEVICE` responses. No raw per-run export, browser recording, or model responses are present in the repository.
- **REPORTED:** The latest 10-attempt run failed before scoring with `kErrorUnknown`, `InvalidStateError`, and `AI/api-not-enabled`.
- **REPORTED:** Chrome reported `Device performance class: Loading`.
- **REPORTED:** The recorded hardware is below Chrome’s published CPU/GPU thresholds.
- **VERIFIED:** The deterministic fixture reports entity and relationship F1 of 1.0.
- **VERIFIED:** Fixture F1 does not establish general model accuracy.
- **NOT_INSPECTED:** A post-change real Chrome run against approved G2a acceptance criteria.
- **NOT_INSPECTED:** A documented authoritative G2a quality/stability threshold.

Repository records are also internally inconsistent about whether the historical runs produced scored outputs or only validation failures. One section reports nine scored outputs and 11.1% structural agreement; another reports nine validation failures and zero scored extractions. Neither is independently reproducible from repository evidence. This reinforces the BLOCKED status.

### Quota Sprint 2

**NOT_INSPECTED / HYPOTHESIS.**

No definition of “Quota Sprint 2” was found in the repository. No evidence of quota exhaustion was found. The current blockers are App Check/G1 proof and G2a model/hardware readiness, not a demonstrated cloud quota shortage. A quota sprint request is not justified by repository evidence at this time. If an external program defines it differently, that definition must be supplied.

## G2 Readiness Inventory and Implementation Gaps

| G2 component | Current state | Evidence label | Gap |
|---|---|---|---|
| Document input | Fixed synthetic constants and prompts only; no textarea, file, paste, or upload control | VERIFIED | General document input is missing |
| Privacy inspection | `privacy-guard.js` supports detection/redaction; not integrated into a general input flow | VERIFIED | No user-facing inspect/edit/redact journey |
| Exact payload disclosure | Fixed synthetic graph payload is displayed | VERIFIED | No general payload construction or hash display for arbitrary redacted content |
| Consent | Robust exact-hash consent state machine | VERIFIED | Only wired to the fixed synthetic payload |
| Local inference | One fixed “Mira Vale founded Example Works” prompt | VERIFIED | Not document-driven; no general extraction UI |
| Cloud inference | Fixed four-edge synthetic graph with one exact expected edge | VERIFIED | No broad-document prompt, schema, or response validation |
| Graph validation | Fixture-specific ground truth, evidence grounding, scoring, and diagnostics | VERIFIED | Not generalized beyond the approved fixture |
| Pseudonymization / rehydration | Isolated helper and unit tests | VERIFIED | Not wired into the cloud journey |
| Evidence display | Deterministic metrics and raw local/cloud response text | VERIFIED | No evidence-backed graph view or interactive graph |
| End-to-end G2 journey | Not present | VERIFIED | Input → redaction → review → consent → local/cloud → validated graph is incomplete |

**Verified cloud-path fact:** The current cloud path accepts only the fixed synthetic graph payload. `src/cloud-graph.js` enforces exact payload equality, and `src/main.js` sends that fixed payload.

## Remaining November 18 Tasks

| # | Task | Status | Required action |
|---|---|---|---|
| N1 | G1 cloud evidence: real HTTP 200, App Check header, repeatability | **BLOCKED** | Privately complete App Check setup, then perform only an explicitly approved synthetic request with a captured network trace |
| N2 | G2a readiness: model available and approved quality/stability criteria | **BLOCKED** | Use Chrome/hardware that meets requirements; approve numeric criteria; preserve per-run sanitized evidence |
| N3 | Authoritative Master Plan and G1/G2 acceptance definitions | **BLOCKED** | Provide the Master Plan DOCX/PDF or authoritative link and gate definitions |
| N4 | Native Chrome manual UI review | **BLOCKED / optional** | Use native Chrome at a VEIL PROOF server URL; confirm the same labels and disabled cloud state manually |

## November 19 Starting Point

Start with G2 design approval and the smallest safe end-to-end slice:

1. Define supported document types, maximum size, and prohibited data classes.
2. Add a document input and privacy inspection screen with a mandatory user review/edit step.
3. Wire the existing redaction helpers into the document flow.
4. Wire `createPseudonymizedGraph()` and local rehydration into the outgoing-payload flow.
5. Display the exact outgoing payload and its hash before consent.
6. Require explicit boolean consent bound to that hash.
7. Send only redacted/pseudonymized data through the existing audited egress boundary.
8. Validate cloud output against a general evidence-backed graph schema and ground every edge.
9. Build the evidence display and graph view.
10. Add synthetic-only regression tests and a safe local UI smoke test.

Do not start broad-document cloud ingestion until the document/privacy/consent design is approved and App Check/G1 setup is ready.

## Risks, Blockers, and Required Human Actions

### Active blockers

1. **Master Plan unavailable.** Provide the authoritative DOCX/PDF or link. Until then, no line-by-line compliance claim is possible.
2. **G1 cloud success unproven.** Complete App Check registration/verification privately. Capture HTTP status, App Check header evidence, and repeated success without exposing tokens or payloads.
3. **G2a quality/stability blocked.** The test machine appears below Chrome’s published thresholds, the model performance class was reported as `Loading`, and no approved acceptance threshold exists. Do not mark G2a PASS from fixture tests.
4. **Native Chrome manual UI review unavailable.** Headless Chrome verified the deterministic render and click path, but not a manual native Chrome UX session.

### Submission and delivery risks

- `index.html` still contains a temporary local benchmark block, including a 10-attempt button. It should be removed or explicitly gated before feature freeze, with approval.
- The repository contains duplicate dual-engine reports:
  - `docs/opencode-dual-engine-report.md`
  - `docs/reports/2026-11-18-dual-engine-architecture.md`
- The repository contains numerous backups and malformed untracked artifacts, including `ntent .index.html ? Select-Object -Last 45`.
- No authoritative G1/G2 acceptance definitions are in the repository.
- No raw G2a per-run evidence or G1 cloud trace is checked in.
- The approved Dark Shell + Light Document visual override is not implemented. Current CSS still uses the earlier cream/green palette. This is compatible with the stated G3 schedule, but it is a known visual deviation.
- Prior dependency audit evidence reports high-severity transitive Firebase/`@grpc/grpc-js` findings. No dependency changes were made.
- The full G2 journey is not ready for a real user document.

### Required human actions

1. Provide the Master Plan file or authoritative link.
2. Define G1 and G2/G2a acceptance criteria.
3. Complete App Check setup privately and capture non-secret network evidence.
4. Approve a controlled G2a run on suitable hardware, including numeric thresholds.
5. Approve the G2 document-input/privacy/consent architecture before implementation.
6. Decide whether to remove the temporary benchmark launcher and duplicate/backup artifacts before feature freeze.

## Evidence References

- `docs/qa/QA-2026-11-17.md` — historical benchmark, privacy, consent, cloud, and gate-readiness records.
- `docs/opencode-g2a-report.md` — G2a diagnosis, Chrome performance-class blocker, and no-benchmark decision.
- `docs/opencode-dual-engine-report.md` — deterministic engine and prior 57/57 test evidence.
- `docs/reports/2026-11-18-dual-engine-architecture.md` — duplicate copy of the dual-engine report.
- `PREFLIGHT_PROGRESS.md` and `PRE_FLIGHT_HANDOFF.md` — earlier App Check, cloud 401, local inference, and hardware evidence.
- `src/main.js:348` — `InferenceMode.ONLY_ON_DEVICE`.
- `src/main.js:362` — strict `InferenceSource.ON_DEVICE` check.
- `src/main.js:401` — deterministic UI handler.
- `src/main.js:520-540` — consent grant, audited egress, fixed payload sender, and grounded cloud answer validation.
- `src/deterministic-extractor.js:9-23`, `:87`, `:150`, `:173` — classifications, approved-document guard, extraction, and attribution assertion.
- `src/consent-router.js:171-210` — exact payload-hash consent verification.
- `src/privacy-guard.js:72-248` — PII inspection/redaction and SHA-256 hashing.
- `src/cloud-boundary.js:36-110` — single audited egress boundary.
- `src/cloud-graph.js` — fixed synthetic payload and exact-edge answer validation.
- `src/graph-benchmark.js:586-663` — pseudonymization and local rehydration.
- `test/deterministic-extractor.test.js` — deterministic engine, attribution, unsupported-document, and blocked-cloud tests.
- `test/privacy-guard.test.js`, `test/consent-router.test.js`, `test/cloud-boundary.test.js` — privacy and consent security tests.
- `test/graph-benchmark.test.js` — scoring, evidence, decoy, and pseudonymization tests.

## Explicit Limitations

- No real Gemini Nano inference, benchmark, or 10-attempt run was performed.
- No real cloud request was sent.
- No HTTP 200, App Check header, or successful cloud repeatability evidence was captured.
- Automated tests use mocks for cloud transmission.
- Headless UI verification is not manual native Chrome verification.
- The deterministic error-state UI path was not runtime-exercised.
- No general document input or broad-document cloud flow exists.
- No Master Plan document was available.
- No authoritative G1/G2/G2a thresholds were available.
- No external Firebase Console, quota, or App Check state was inspected.
- No source code, tests, secrets, deployment, or remote state were changed.

## DONE / BLOCKED / DEFERRED Checklist

### DONE

- Git status and existing uncommitted work inspected.
- Master Plan availability checked; `MASTER_PLAN_NOT_AVAILABLE` recorded.
- Dual-engine source and UI paths inspected.
- Privacy, consent, exact-hash, egress-boundary, App Check, and pseudonymization code inspected.
- `npm test` passed 57/57.
- `npm run build` passed.
- Headless Chrome UI smoke passed for the deterministic render and click path.
- No source changes were made; no destructive operations were performed.
- This report was created.

### BLOCKED

- G1 cloud success evidence.
- G2a real quality/stability acceptance.
- Authoritative Master Plan and gate definitions.
- Native Chrome manual UX review.

### DEFERRED

1. General document input.
2. User-facing privacy inspection and redaction review.
3. Pseudonymization/rehydration integration into the cloud journey.
4. Exact-payload review and consent for arbitrary documents.
5. General cloud graph extraction and response validation.
6. Evidence-backed graph and interactive UI.
7. End-to-end G2 tests and safe synthetic-document journey.
8. Approved Dark Shell + Light Document visual implementation.
9. Submission housekeeping for the temporary benchmark launcher, duplicate reports, backups, and malformed untracked files.

## COPY-READY SUMMARY

```text
VEIL PROOF — NOV 18 CLOSEOUT
Date: 2026-11-18
Branch: qa/nov16-benchmark-diagnostics
Verdict: GO WITH BLOCKERS for documentation closeout; NO-GO for G1/G2a PASS or broad-document cloud ingestion.
Master Plan: MASTER_PLAN_NOT_AVAILABLE — no DOCX/PDF/MD found in repo; no line-by-line compliance claimed.

VERIFIED
- Dual-engine code present: Nano ONLY_ON_DEVICE; deterministic DEMO/SYNTHETIC; cloud consent-gated.
- REAL_ON_DEVICE requires strict SDK on_device source and native Prompt API.
- Deterministic engine rejects non-approved docs and cannot impersonate Gemini Nano.
- npm test: 57/57 pass, 0 fail, 347.2487 ms.
- npm run build: pass, Vite 8.3.7, 29 modules, 336 ms.
- Headless Chrome UI smoke: steps 01 LOCAL, 02 DETERMINISTIC, 03 CLOUD, 04 PRIVACY; deterministic click returned 7 entities, 8 relationships, F1 100.0%; cloud BLOCKED and disabled; privacy PASS; no API-key pattern in body.
- Privacy/consent/egress unit checks pass: PII detection, redaction, strict boolean consent, SHA-256 payload binding, tamper blocking, single audited boundary, audit immutability.
- Pseudonymization helper keeps original labels out of its abstract payload in tests.
- No source, secrets, deployment, or remote state changed.

REPORTED / NOT VERIFIED
- Nine historical Gemini Nano ON_DEVICE responses are user-reported; no raw per-run evidence in repo.
- Latest 10-run G2a attempt failed pre-scoring; Chrome performance class Loading; hardware below thresholds.
- G1 cloud success is unproven: earlier HTTP 401 reported; no HTTP 200, App Check header, or repeatability evidence captured.
- Fixture F1 1.0 does not establish general accuracy.
- No authoritative G1/G2a acceptance thresholds.

BLOCKERS
1. Master Plan unavailable.
2. G1/App Check cloud proof blocked.
3. G2a hardware/model readiness and quality gate blocked.
4. Native Chrome manual UI review blocked; headless smoke only.

DEFERRED TO NOV 19+
- General document input.
- Privacy inspection/redaction review UI.
- Pseudonymization/rehydration integration.
- Exact-payload consent for arbitrary documents.
- General cloud graph validation.
- Evidence-backed interactive graph.
- End-to-end G2 tests.
- Dark Shell + Light Document visual override.
- Submission housekeeping: temporary benchmark launcher, duplicate reports, backups, malformed untracked file.

COUNTS
Remaining Nov 18 tasks: 4 (all blocked).
Deferred tasks: 9.
Total open tasks: 13.
Active blockers: 4.
```
