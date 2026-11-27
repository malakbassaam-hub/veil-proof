> **HISTORICAL RECORD - superseded for current status.** Original dated outcomes/instructions below are preserved, not current release authorization. See [current release](RELEASE-STATUS.md). Private reports/footage referenced below are intentionally not distributed and are not installation prerequisites.

# VEIL PROOF Dual-Engine Architecture Final Report

**Task:** Dual-Engine Architecture  
**Date:** 2026-11-18  
**Branch:** `qa/nov16-benchmark-diagnostics`  
**Status:** Scoped implementation complete. Automated tests and production build passed. The real Gemini Nano G2a quality/stability gate remains blocked. Broader-document cloud ingestion was not implemented.

> No source code was changed while saving this report. Tests were not rerun for this report. No deployment or push was performed.

## Features Implemented

### 1. Deterministic demo extraction engine

Added a local, rule-based knowledge-graph extractor for the approved `SYNTHETIC_GRAPH_DOCUMENT` fixture.

- Explicit entity rules for 7 fixture entities.
- Explicit relationship rules for the fixture relationship types.
- Produces 7 entities and 8 relationships on the approved fixture.
- Reuses the existing graph validator and scorer from `src/graph-benchmark.js`.
- Reports fixture entity and relationship F1 of `1.0` in the automated test.
- Excludes the `Devin Frost` / `Evan Gray` co-occurrence decoy.
- Is repeatable: repeated runs produce identical results.

### 2. Strict source attribution

Deterministic output is explicitly separated from real on-device and cloud output.

- `ResultClassification.DETERMINISTIC`
- `ResultClassification.DEMO_SYNTHETIC`
- `isGenerativeModel: false`
- `model: null`

`assertDeterministicResult()` rejects results that do not carry those labels. The deterministic result is never labeled `REAL_ON_DEVICE` and is never attributed to Gemini Nano.

### 3. Approved-fixture boundary

`extractDeterministicGraph()` only accepts the exact approved synthetic fixture by identity. Any other document is rejected with `UNSUPPORTED_DOCUMENT`.

This deliberately prevents the deterministic engine from being presented as a general-purpose document extractor.

### 4. Product UI integration

The main VEIL PROOF UI now presents three distinct execution paths:

- `01 / LOCAL` — existing Firebase AI Logic Gemini Nano `ONLY_ON_DEVICE` path.
- `02 / DETERMINISTIC` — new rule-based demo path.
- `03 / CLOUD` — existing consent-gated Firebase cloud path.
- `04 / PRIVACY` — existing redaction verification.

The deterministic card clearly states that its output is `DETERMINISTIC` and `DEMO/SYNTHETIC`, and that it is not Gemini Nano and not a generative model call. The UI runs the deterministic extractor locally and displays fixture entity/relationship counts and F1 metrics.

Successful local and cloud result text was also prefixed with `REAL_ON_DEVICE` and `CLOUD` respectively to improve attribution clarity.

### 5. Regression coverage

Added five deterministic-engine tests covering:

- Perfect fixture extraction and scoring.
- Repeatability and decoy exclusion.
- Source attribution that cannot be confused with Gemini Nano.
- Rejection of non-approved documents.
- Blocked cloud transmission without explicit consent, including an audit entry with status `BLOCKED` and confirmation that the sender was not called.

## Exact Files Changed

### New files

- `src/deterministic-extractor.js`
  - `ResultClassification` at line 9.
  - `DETERMINISTIC_ENGINE` at line 17.
  - `DETERMINISTIC_ENTITY_RULES` at line 25.
  - `assertApprovedDocument()` at line 87.
  - `extractRelationships()` at line 125.
  - `extractDeterministicGraph()` at line 150.
  - `assertDeterministicResult()` at line 173.

- `test/deterministic-extractor.test.js`
  - 5 new tests at lines 21, 42, 56, 75, and 84.

- `docs/opencode-dual-engine-report.md`
  - This report.

- `docs/reports/2026-11-18-dual-engine-architecture.md`
  - Copy of this report under the new standing report location.

### Modified files

- `src/main.js`
  - Deterministic imports at lines 43-46.
  - Deterministic summary item at line 125.
  - Deterministic card at lines 143-153.
  - Existing cloud card renumbered to `03 / CLOUD` at line 157.
  - Existing privacy card renumbered to `04 / PRIVACY` at line 180.
  - Deterministic button/status references at lines 199 and 206.
  - Deterministic click handler at lines 401-421.
  - `REAL_ON_DEVICE` result label at line 386.
  - `CLOUD` result label at line 544.

- `src/style.css`
  - `.deterministic-dot` at line 124.
  - `.status.deterministic` at line 128.

The worktree already contained unrelated uncommitted changes before this task. This report lists only task-specific changes. No changes were made to `.env.local`, Firebase configuration, deployment configuration, or remote state.

## Tests and Build Results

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
duration_ms 324.2713
```

The suite now contains 52 pre-existing tests plus 5 new deterministic-engine tests. The new deterministic tests passed, including:

- `deterministically extracts the approved synthetic graph with perfect fixture scores`
- `deterministic extraction is repeatable and excludes the co-occurrence decoy`
- `attributes results to the deterministic demo engine, never to Gemini Nano`
- `rejects documents outside the approved synthetic demonstration dataset`
- `deterministic output cannot reach the cloud without explicit consent`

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
built in 313ms
```

### Verification limits

- No real Gemini Nano inference was run during this task.
- No cloud request was sent during this task.
- No 10-attempt Nano benchmark was run.
- The browser UI was not manually exercised after integration; only the production build was verified.

## Privacy and Security Verification

### Verified by automated tests

- Deterministic extraction produces only `DETERMINISTIC` / `DEMO/SYNTHETIC` output.
- Deterministic output is not accepted as `REAL_ON_DEVICE`.
- Non-approved documents are rejected with `UNSUPPORTED_DOCUMENT`.
- Deterministic output cannot reach the cloud without explicit consent.
- A blocked deterministic-to-cloud attempt does not call the sender.
- The egress audit entry records status `BLOCKED`.
- Existing consent, privacy, cloud-boundary, and redaction tests continue to pass as part of the 57/57 suite.

### Architectural verification

- `src/deterministic-extractor.js` is local-only; it imports graph validation/scoring utilities and has no cloud sender or network call.
- The deterministic path has no automatic cloud fallback.
- The existing Nano path still requires `ONLY_ON_DEVICE` and strict `InferenceSource.ON_DEVICE` verification before reporting `REAL_ON_DEVICE`.
- The existing cloud path remains consent-gated through `ConsentRouter`, `CloudEgressBoundary`, explicit approval, exact-payload hashing, App Check, and audit logging.
- No secrets were read, printed, modified, or committed.
- `.env.local` was not read or changed.
- No deployment or push occurred.

### Not verified

- Manual browser behavior, layout, and interaction of the new deterministic card.
- Actual end-to-end cloud behavior in this task.
- Actual Gemini Nano quality or stability.

## Remaining Blockers

### 1. Gemini Nano G2a remains blocked

The real on-device benchmark cannot be treated as passed. Prior diagnosis established:

- Chrome on-device diagnostics reported `Device performance class: Loading`.
- Failures included `kErrorUnknown`, `InvalidStateError`, and `AI/api-not-enabled`.
- Hardware is below Chrome's published CPU/GPU thresholds.
- No authoritative repository-defined G2a quality/stability acceptance threshold was found.

No benchmark rerun was performed, and no Nano pass is claimed.

### 2. Broader-document cloud ingestion is not implemented

The deterministic engine intentionally accepts only the exact approved synthetic fixture. The existing cloud path still sends only the fixed synthetic graph payload.

The interface tells callers to use the consent-gated cloud pathway for broader documents, but no broader-document ingestion UI or payload-expansion flow was added. This prevents accidental sensitive-data egress, but it also means broader document processing is not available end-to-end.

### 3. Manual UI verification is outstanding

The deterministic card and labels compile successfully, but there is no browser automation or manual UI smoke test evidence for this task.

### 4. Master Plan document not located

No VEIL PROOF Master Plan file was found under `docs/`, the repository root, or `README.md`. A line-by-line compliance comparison against that document is therefore not possible from repository evidence alone.

## Deviations from the VEIL PROOF Master Plan

No authoritative VEIL PROOF Master Plan document was found in the repository. The following assessment is therefore against the stated dual-engine task requirements and the existing architecture.

### Intentional design choices, not safety deviations

- A separate `ResultClassification` namespace was added instead of overloading `InferenceClassification`. This keeps deterministic, cloud, and real on-device labels distinct.
- The deterministic engine was restricted to exact fixture identity rather than accepting arbitrary documents. This is intentional fail-closed behavior.

### Scope limitations

- Deterministic extraction supports only the approved synthetic demonstration document.
- Broader-document processing is not wired to the cloud path.
- Real Gemini Nano quality and stability remain unproven and blocked.
- No manual browser verification was completed.

### Safety constraints preserved

- No mock or deterministic result is labeled as real on-device inference.
- No automatic cloud fallback was introduced.
- Consent, exact-payload binding, redaction, App Check, and audit behavior were not weakened.
- No secrets, deployment configuration, or remote repository state were changed.

## COPY-READY SUMMARY

```text
VEIL PROOF — DUAL-ENGINE ARCHITECTURE — FINAL REPORT
Date: 2026-11-18
Branch: qa/nov16-benchmark-diagnostics
Status: Scoped implementation complete; automated tests/build pass; real Gemini Nano G2a remains BLOCKED; broader-document cloud ingestion not implemented.

IMPLEMENTED
- New deterministic local extractor for exact approved SYNTHETIC_GRAPH_DOCUMENT.
- 7 entity rules; fixture produces 7 entities and 8 relationships; entity/relationship F1 1.0.
- Strict labels: DETERMINISTIC + DEMO/SYNTHETIC; isGenerativeModel=false; model=null.
- Non-approved documents rejected with UNSUPPORTED_DOCUMENT.
- New UI card 02/DETERMINISTIC; cloud renumbered 03/CLOUD; privacy 04/PRIVACY.
- Local/cloud success labels clarified as REAL_ON_DEVICE and CLOUD.
- 5 new deterministic regression tests.

FILES CHANGED
- src/deterministic-extractor.js (new)
- test/deterministic-extractor.test.js (new)
- src/main.js (modified: imports, summary, card, refs, handler, labels, step numbers)
- src/style.css (modified: deterministic status/dot)
- docs/opencode-dual-engine-report.md (this report)
- docs/reports/2026-11-18-dual-engine-architecture.md (copy)

VERIFICATION
- npm test: PASS, 57/57 tests, 0 fail, 0 skipped, duration 324.2713 ms.
- npm run build: PASS, Vite 8.3.7, 29 modules transformed, built in 313 ms.
- Deterministic fixture test: perfect F1; repeatable; decoy excluded.
- Attribution test: deterministic result cannot be labeled REAL_ON_DEVICE or Gemini Nano.
- Unsupported-document test: rejected with UNSUPPORTED_DOCUMENT.
- Cloud-without-consent test: sender not called; audit status BLOCKED.
- Existing consent/privacy/cloud-boundary/redaction tests pass within the 57-test suite.

PRIVACY/SECURITY
- Deterministic module is local-only and has no cloud sender or network call.
- No automatic cloud fallback.
- Existing App Check, consent, exact-payload, redaction, and audited egress behavior reused.
- No secrets or .env.local read/modified; no deploy; no push.

NOT VERIFIED
- Manual browser UI smoke test.
- Real Gemini Nano quality/stability benchmark.
- Actual cloud request or broad-document extraction flow.

BLOCKERS
- G2a: Chrome performance class Loading; hardware below published thresholds; no authoritative acceptance threshold.
- Broader-document cloud route is not implemented; deterministic engine is fixture-only.
- No VEIL PROOF Master Plan file found in the repository.

DEVIATIONS
- No intentional deviation from safety constraints.
- Separate ResultClassification and exact-fixture restriction are intentional design choices.
- Scope omissions: fixture-only deterministic extraction, no broad-document cloud ingestion, no real Nano proof.
```
