# VEIL PROOF Master Plan Audit and G2 Foundations

Date: 2026-11-18  
Scope: read-only Master Plan reconciliation, G2 Phase 1 verification review, safe G2 foundation work, and evidence recording  
Status labels: VERIFIED / REPORTED / HYPOTHESIS / NI

## COPY-READY SUMMARY

- The authoritative `docs/VEIL-PROOF-Master-Plan.docx` is now readable. It was parsed successfully into 299 extracted lines / 57,636 bytes. The earlier `MASTER_PLAN_NOT_AVAILABLE` state is resolved.
- The Master Plan requires C1-C18 compliance, tests T1-T14, gates G0-G4, a consent-gated hybrid journey, deterministic redaction, a single cloud egress path, App Check, a public repo with Apache-2.0, a public demo video under 3:00, hosted testing access, and honest evidence labels.
- G2 Phase 1 remains verified as a scoped foundation only: inspect, redact, edit, revalidate, hash-bind, approve, and block cloud routing for pasted documents. It is not the Master Plan's full G2 Minimum Complete Journey.
- New G2 foundations were added: evidence-backed graph validation, pseudonymization with a local rehydration vault, audit error sanitization, a plan-aligned G2 state machine, and a synthetic end-to-end journey harness with fake cloud transport.
- Verification: `npm test` passed 92/92 (27 new tests); `npm run build` passed with Vite 8.3.7; headless Chrome 157.0.8103.79 passed the G2 Phase 1 regression with 0 external requests, 0 sensitive network payloads, and 0 console/page exceptions.
- G1 is NOT MET. No real cloud HTTP 200 with a valid `X-Firebase-AppCheck` header was observed. No live request was made in this audit.
- G2a is NOT MET. No real Gemini Nano `ON_DEVICE` result or offline pass was produced in this audit. Headless Chrome reports no usable Prompt API and ends in `LOCAL_UNAVAILABLE`.
- Full G2 is NOT MET. The new journey modules are a synthetic harness and are not wired into the production UI. No real local model, real cloud sender, hosted URL, or full evidence view exists yet.
- G3 and G4 are NOT STARTED. The current visual system does not match the Master Plan's Midnight Mint Violet specification, and two different token sets exist in the working notes.
- The next blocking work is G1 App Check/cloud proof, G2a real on-device proof, then integration of the synthetic foundations into the actual UI and network/evidence path.

## 1. Master Plan Reconciliation

### 1.1 Plan availability and scope

VERIFIED:

- `docs/VEIL-PROOF-Master-Plan.docx` exists and was extracted via .NET `ZipFile` plus XML parsing.
- Extracted text: 299 lines, 57,636 bytes.
- The plan contains the full C1-C18 matrix, T1-T14 test matrix, G0-G4 gates, P1-P8 repairs, S1-S24 execution steps, the Midnight Mint Violet UI specification, submission checklist, and decision tree.

The plan is therefore usable as the authoritative requirements source. Earlier reports that treated it as unavailable are superseded.

### 1.2 Requirements that change priority

VERIFIED from the plan:

- Official deadline: Nov 30, 2026, 2:00 PM PT = Dec 1, 2026, 1:00 AM Saudi time.
- Internal targets: feature freeze Thu Nov 26 night; submission-ready Sat Nov 28; submit Sun Nov 29; absolute safe limit Nov 30 11:00 PM Saudi time.
- The judging criterion is effective hybrid inference, so the demo must show on-device first and a consent-gated fallback path.
- Pre-existing code must be disclosed.
- The hosted demo needs a working App Check provider for judges, not only a personal debug token.
- `PREFER_ON_DEVICE` can silently fall back to cloud, so the product must build its own router with `ONLY_ON_DEVICE`, explicit review, and `ONLY_IN_CLOUD`.
- Redaction must be deterministic; an LLM must not be the privacy boundary.
- A final leak scanner must run on the exact outgoing string.
- The claim must be "inspectable and independently checkable," not a claim of mathematical privacy.

### 1.3 State-machine reconciliation

VERIFIED:

- The Master Plan state machine is:
  `IDLE -> LOCAL_RUNNING -> LOCAL_DONE -> SANITIZING -> REVIEW -> (CONSENT_DENIED | SENDING) -> (CLOUD_DONE | CLOUD_ERROR)`, plus `BLOCKED_BY_GUARD` and `LOCAL_UNAVAILABLE`.
- The existing G2 Phase 1 `DocumentReviewState` uses:
  `INPUT`, `INSPECTED`, `REVIEW`, `APPROVED`, `LOCAL_UNAVAILABLE`, `CLOUD_BLOCKED`, `ERROR`.
- These are not the same model. G2 Phase 1 is a UI/session foundation, not the plan's journey state machine.
- A new `src/g2-state-machine.js` now implements the Master Plan states and transitions, but it is not yet wired into `src/main.js`.

### 1.4 Visual-token reconciliation

VERIFIED:

- The Master Plan section 5 specifies Midnight Mint Violet:
  background `#070B1A` / `#0B1228`, surface `#111A36`, border `#1F2B52`, mint `#3DF5C0`, teal `#14B8A6`, violet `#8B5CF6` / `#A78BFA`, text `#E8ECFF`, muted `#9AA7D0`, warning `#FFC857`, danger `#FF5C7A`.
- The current app still uses a cream/green palette. The G2 Phase 1 card computed dark green and paper backgrounds, not the plan's navy/mint/violet system.
- A separate working token note lists Midnight Navy `#080E1C`, Electric Blue `#799BFF`, Cyber Violet `#B49AFF`, Ice White `#F3F7FF`, Signal Amber `#FFC857`, and Threat Red `#FF5C7A`. This does not match the DOCX.
- Decision needed before G3: either treat the DOCX Midnight Mint Violet specification as authoritative or record an explicit approved deviation. Do not claim the UI is plan-compliant until one source wins.

### 1.5 Current gate status

| Gate | Status | Reason |
|---|---|---|
| G0 Protect/inspect/admin | NOT MET | Backup folder exists, but no Apache-2.0 LICENSE, no remote repository, no README pre-existing-code disclosure, and no confirmed Devpost registration. |
| G1 Cloud green | NOT MET | No real cloud 200, no observed App Check header, no negative control, no three-run reproduction. |
| G2a Local green | NOT MET | No real on-device result this session; no offline pass; no 10-run accuracy evidence. |
| G2 Minimum Complete Journey | NOT MET | G2 Phase 1 plus synthetic foundations exist, but the real input -> local -> sanitize -> consent -> cloud -> result -> evidence journey is not integrated. |
| G3 Full UI | NOT STARTED | Current UI is not bound to the plan state machine or plan visual system. |
| G4 Freeze/hosting | NOT STARTED | No hosted URL, production App Check provider, or full verification matrix. |

## 2. C1-C18 Compliance Matrix

| ID | Status | Evidence / gap |
|---|---|---|
| C1 | PARTIAL | Firebase AI Logic is imported and called in runtime code, and App Check initialization exists. No successful real cloud call was observed. |
| C2 | PARTIAL | Target platform is Web/Chrome. A real `ON_DEVICE` result was REPORTED previously, but not verified in this audit. Headless Chrome has no usable Prompt API. |
| C3 | PARTIAL | App Check code and local debug provider configuration exist. No accepted token, `X-Firebase-AppCheck` header, or cloud 200 was observed. |
| C4 | NOT YET | Full install/run/functionality as shown in the planned video does not exist. |
| C5 | ACTION | `README.md` lacks the required pre-existing-code disclosure. File timestamps suggest some code predates the submission period. Full history review is NI. |
| C6 | NOT YET | No Devpost text description with final Firebase AI Logic usage, features, and value proposition. |
| C7 | NOT YET | No git remote observed; no public repository. Runtime Firebase imports exist, but the submission repository does not. |
| C8 | NOT YET | No `LICENSE` file. Apache-2.0 is not present. |
| C9 | NOT YET | No public YouTube demo video under 3:00. |
| C10 | NOT YET | No hosted testing URL, no production App Check provider for judges, no testing instructions in final form. |
| C11 | PARTIAL | `.env.local` is ignored and `.env.example` contains names only. Repository history/secret scan is NI; rotation status is NI. |
| C12 | OK BY DESIGN | Current interface and materials are English. |
| C13 | PARTIAL | No third-party logos were observed in the current UI. Dependency/license review and video logo review are incomplete. |
| C14 | PENDING | Platform is intended to be Web/Chrome but no Devpost form was submitted. |
| C15 | USER ACTION | Eligibility and employer/individual status must be confirmed by the user. Saudi Arabia is not an excluded jurisdiction. |
| C16 | NI | Devpost registration was not checked. |
| C17 | INFO | Judging is pass/fail presence first, then four equal criteria. |
| C18 | INFO | Commits after Nov 30, 2:00 PM PT are not evaluated; freeze before then. |

## 3. T1-T14 Test Matrix

| ID | Status | Evidence / gap |
|---|---|---|
| T1 No cloud before consent | PARTIAL | Synthetic U tests assert zero sender calls before approval and zero audit entries on denial. Real-browser/network integration is NOT TESTED. |
| T2 Explicit boolean consent | PASS (U) | Existing consent tests plus the new journey test reject non-`true` approval. |
| T3 Approved text equals transmitted text | PASS (U) | Exact payload, SHA-256 binding, and one-call assertions pass. Real DevTools payload comparison is NOT TESTED. |
| T4 No raw sensitive identifiers leave | PARTIAL | The 200-document regression asserts raw entity labels do not enter the graph payload. Encoded, split, zero-width, and broader identifier coverage are not proven at T4 scale. |
| T5 Local-only is local | PARTIAL | Synthetic `LOCAL_UNAVAILABLE` path makes no cloud calls. Real offline Chrome/on-device test is NOT TESTED. |
| T6 Correct failure behaviour | PARTIAL | Sender failures are sanitized and audited. The full 400/401/403/429/500/503/timeout matrix and retry policy are not implemented. |
| T7 Real App Check | NOT TESTED | No live App Check header or negative control. |
| T8 Actual on-device inference | NOT TESTED | No real Prompt API/on-device inference in this audit. |
| T9 Audit honesty | PARTIAL | Result classifications and evidence labels exist. Full provenance badges and proof that no mock data can render a verified badge are incomplete. |
| T10 Guard fails closed | PASS (U) | Sensitive review content is blocked before consent and before any audit/cloud call. |
| T11 Pseudonym map stays local | PASS (U) | Mapping is not serialized; 200 synthetic documents pass raw-label checks; vault has no mapping export. |
| T12 No stray originals | PARTIAL | Headless network inspection found no sensitive network payloads. Console/storage/IndexedDB inspection is incomplete. |
| T13 Graph accuracy | PARTIAL | Deterministic fixture scoring and stability tests pass. Real 10-run Nano accuracy targets are not verified. |
| T14 Fresh clone | NOT TESTED | No clean clone, `npm ci`, test, build, and documented-URL run were performed. |

## 4. What Was Implemented

### 4.1 `src/graph-schema.js`

New general evidence-backed graph validator.

Verified behavior:

- Supports default entity types `PERSON`, `COMPANY`.
- Supports `OWNS`, `FOUNDED`, `CFO_OF`, `PAID`, `MANAGING_DIRECTOR_OF`, `INTRODUCED`, `AUDITED`.
- Supports `explicit` / `ambiguous` confidence.
- Rejects unknown fields, unsupported types, missing evidence, ungrounded evidence, duplicate entities, duplicate relationships, self-loops, and missing relationship endpoints.
- Supports optional `sourceText` grounding and optional `claimSupport`.
- Returns all failures rather than stopping at the first.

### 4.2 `src/graph-preparation.js`

New local graph-preparation layer.

Verified behavior:

- Validates a graph before pseudonymization.
- Creates deterministic `PERSON_001` / `COMPANY_001` pseudonyms.
- Replaces entity labels inside relationship evidence.
- Keeps the rehydration mapping local.
- Rehydrates nodes, edge endpoints, and evidence locally.
- Rejects mapping field names, raw label leaks, encoded variants, sensitive graph evidence, and ambiguous endpoints.
- Exposes `LocalRehydrationVault` without a serialization path for the mapping.
- Runs a 200-document synthetic regression.

### 4.3 `src/audit-sanitizer.js`

New sanitizer for audit errors.

Verified behavior:

- Normalizes unsafe error codes.
- Redacts email, phone, Firebase-style API keys, bearer tokens, JWT-like values, labeled secrets, UUID-like tokens, long quoted text, and known sensitive values.
- Redacts raw, URL-encoded, Base64, and hex variants of known values.
- Truncates long messages without exceeding the requested limit.
- Prevents empty audit messages.

### 4.4 `src/cloud-boundary.js`

Updated:

- Imports the audit sanitizer.
- Audit entries and thrown `CloudEgressError` messages now use sanitized error text.
- No original payload or original error object is stored in the audit entry.
- Existing consent, payload-hash, privacy, and single-send behavior is unchanged.

### 4.5 `src/g2-state-machine.js`

New plan-aligned state machine.

Verified behavior:

- Implements all Master Plan states.
- Allows only declared transitions.
- Records a bounded transition history.
- Rejects bypass attempts such as `IDLE -> SENDING`.
- Preserves state after a rejected transition.

### 4.6 `src/g2-journey.js`

New synthetic end-to-end harness.

Verified behavior:

- `runLocal(extractor)` implements `IDLE -> LOCAL_RUNNING -> LOCAL_DONE` or `LOCAL_UNAVAILABLE`.
- `prepareReview()` implements `SANITIZING -> REVIEW` and hash-binds the prepared payload.
- `denyConsent()` produces `LOCAL_ONLY` with no cloud transmission.
- `approveAndSend()` requires strict `true`, obtains consent, sends exactly once through `CloudEgressBoundary`, and records `CLOUD_DONE` or `CLOUD_ERROR`.
- Guard failures move to `BLOCKED_BY_GUARD`.
- The sender must be injected; only a fake sender is used in tests.

### 4.7 `src/graph-benchmark.js`

Refactored existing wrappers:

- `createPseudonymizedGraph()` now delegates to `pseudonymizeGraph()`.
- `rehydrateGraph()` now delegates to `rehydratePseudonymizedGraph()`.
- Existing fixture scoring, validation, stability, and pseudonymization tests still pass.

## 5. Verification Evidence

### 5.1 Unit and integration tests

VERIFIED on 2026-11-18:

```text
npm test
tests 92
pass 92
fail 0
duration ~620 ms
```

The previous baseline was 65 tests. This adds 27 tests across graph schema, graph preparation, audit sanitization, the plan state machine, and the synthetic G2 journey.

### 5.2 Production build

VERIFIED:

```text
npm run build
vite v8.3.7
33 modules transformed
built in 353 ms
```

Output included `dist/index.html`, CSS, `local-benchmark` JS, and the main app bundle.

### 5.3 Headless Chrome regression

VERIFIED environment:

- Chrome `157.0.8103.79`
- Vite dev server on `http://127.0.0.1:5189/`
- Chrome run in headless mode with CDP

Observed:

- `INPUT -> INSPECTED`
- Prepared hash length: 64
- `REVIEW`
- Final state: `LOCAL_UNAVAILABLE`
- Local route: `LOCAL_UNAVAILABLE`
- Cloud route: `CLOUD_BLOCKED`
- Redacted preview contained `[REDACTED_EMAIL]` and `[REDACTED_PHONE]`
- No raw email or phone appeared in the prepared payload or redacted preview
- 23 network requests, all local
- 0 external requests
- 0 sensitive network payloads
- 0 console errors
- 0 page exceptions
- 0 error-level browser log entries

Headless Chrome does not expose a usable Prompt API, so `LOCAL_UNAVAILABLE` is the correct observed state. This is not a real Nano test.

### 5.4 App Check and environment audit

VERIFIED without printing values:

- `.env.local` contains `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_APP_ID`, and `VITE_FIREBASE_APPCHECK_DEBUG=true`.
- `VITE_FIREBASE_AUTH_DOMAIN` is absent.
- `VITE_FIREBASE_APP_CHECK_RECAPTCHA_ENTERPRISE_SITE_KEY` is absent.
- The app permits the debug provider only in Vite development on `localhost` or `127.0.0.1`.
- Using both `localhost` and `127.0.0.1` can create different origins and different debug tokens.
- No accepted App Check token, no HTTP 200, and no `X-Firebase-AppCheck` header were observed.

G1 remains blocked until one origin is selected, the current debug token is registered privately for the correct web app, and a real cloud request returns 200 with the header present. A negative control with an invalid token must also be recorded.

### 5.5 Dependency audit

VERIFIED:

```text
npm audit --omit=dev
4 high vulnerabilities
```

Affected packages:

- `@firebase/firestore`
- `@firebase/firestore-compat`
- `@grpc/grpc-js`
- `firebase`

The suggested fix is `firebase@9.14.0`, a semver-major change. No dependency upgrade, audit fix, or `--force` operation was performed.

### 5.6 Visual audit

VERIFIED:

- Current page styling is cream/green and does not implement the Master Plan Midnight Mint Violet specification.
- The G2 Phase 1 card has a dark surface, but the measured colors do not match the DOCX tokens.
- The separate working token note conflicts with the DOCX token set.
- No full G3 visual redesign was attempted.

## 6. Important Limitations

- G2 Phase 1 is not full G2.
- The new G2 journey is synthetic and not imported by the production UI.
- No real Gemini Nano inference was performed.
- No real cloud inference was performed.
- No live App Check request was made.
- No hosted demo, public repository, license, video, or Devpost submission exists.
- No browser storage/IndexedDB/console scan was completed for T12.
- The 200-document regression covers raw labels, not every encoded/split/zero-width identifier variant required by T4.
- The redaction layer detects known patterns (email, phone, secrets, SSN, card candidates). It does not automatically redact arbitrary names, which is why the headless smoke intentionally does not treat a synthetic name as an email/phone leak.
- The current dependency vulnerabilities remain unresolved.
- No secrets were printed, copied into source, or sent over the network during this work.

## 7. Ordered Remaining Work

1. G1: choose one origin, register the current App Check debug token privately, verify a real cloud 200 with `X-Firebase-AppCheck`, and record a negative control. Do not retry blindly; capture status, headers, and redacted response body.
2. G2a: run real Chrome with Prompt API support on supported hardware, obtain an SDK-reported `ON_DEVICE` result, and repeat under DevTools Offline. Record Chrome version, model state, and evidence. Do not label deterministic output as Nano.
3. G2 integration: wire the new schema/preparation/vault/state machine/journey into the actual UI and one real cloud sender, while keeping the fake sender for tests only.
4. T4/T6/T12: add seeded-identifier matrices, encoded/split/zero-width cases, the full HTTP failure matrix, and browser storage/console checks.
5. T9/T13: add provenance badges, receipt/evidence UI, and 10-run real accuracy evidence or the documented deterministic fallback.
6. G3: resolve the visual-token conflict, implement the approved design system, and bind every state to real state.
7. Submission: add Apache-2.0 LICENSE, README pre-existing-code disclosure, public repo, hosted URL with production App Check, screenshots, public video under 3:00, Devpost text, and fresh-clone verification.

## 8. Files Added or Changed

Added:

- `src/graph-schema.js`
- `src/graph-preparation.js`
- `src/audit-sanitizer.js`
- `src/g2-state-machine.js`
- `src/g2-journey.js`
- `test/graph-schema.test.js`
- `test/graph-preparation.test.js`
- `test/audit-sanitizer.test.js`
- `test/g2-state-machine.test.js`
- `test/g2-journey.test.js`

Changed:

- `src/cloud-boundary.js`
- `src/graph-benchmark.js`
- `test/graph-benchmark.test.js` was already modified in the working tree before this audit and was preserved.

Preserved:

- Existing dirty-worktree changes, backups, reports, scripts, and unrelated `index.html` benchmark work. No destructive cleanup was performed.

No deployment, push, destructive operation, live cloud request, secret exposure, or dependency upgrade was performed in this audit.
