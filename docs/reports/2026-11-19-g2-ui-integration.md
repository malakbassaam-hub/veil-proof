# G2 UI Integration

Date: 2026-11-19  
Scope: wire the existing G2 privacy modules into the production UI and verify the full local-to-review-to-consent journey  
Status labels: VERIFIED / NOT TESTED / BLOCKED / NI

## COPY-READY SUMMARY

- G2 is now wired into the production UI as card `06 / G2 JOURNEY`.
- The integrated path runs: approved synthetic input -> deterministic local extraction -> evidence-backed graph validation -> pseudonymisation -> exact payload review -> leak scan -> SHA-256 consent binding -> explicit approval gate -> single cloud egress boundary -> response validation -> local rehydration -> sanitized audit display.
- The local review stage is VERIFIED in the browser. The smoke run produced 7 pseudonymous nodes, 8 edges, a 1,709-byte exact payload, a 64-character SHA-256, and zero original labels in the outgoing payload.
- Consent denial is VERIFIED in the browser. It produced `LOCAL_ONLY`, `cloudPayloadSent: false`, no audit entry, and a locally rehydrated graph. The smoke run made 0 external requests, 0 POST requests, 0 Firebase model requests, and 0 sensitive network payloads.
- The cloud sender is wired to Firebase AI Logic with App Check gating, but no live G2 cloud request was made during this task. G2 cloud end-to-end is NOT TESTED here. G1 cloud verification remains the separate verified evidence.
- G2a real on-device Gemini Nano is still NOT MET. The integrated local stage is explicitly labelled `DETERMINISTIC / DEMO-SYNTHETIC`, not Nano.
- Tests: 99/99 passed. Build: Vite 8.3.7 passed, 36 modules transformed.

## 1. What Was Integrated

### 1.1 Production UI

`src/main.js` now imports and uses:

- `G2Journey` for the plan-aligned journey state machine.
- `ConsentRouter` and `CloudEgressBoundary` instances dedicated to the G2 journey, so G1 and G2 consent state cannot interfere.
- `extractDeterministicGraph` and `assertDeterministicResult` for the local demo extraction.
- `SYNTHETIC_GRAPH_DOCUMENT` as the approved demo input.
- `validateG2CloudAnswer` and `localizeG2CloudAnswer` for cloud response validation and local rehydration.
- The existing App Check initialization path, without weakening it.

The new card is placed after the document-review card and spans the full grid width. It uses the existing visual system and adds a small set of G2-specific styles in `src/style.css`.

### 1.2 Journey stages bound to UI

| Stage | UI behaviour | Implementation |
|---|---|---|
| Input | Approved synthetic graph document is displayed locally | `SYNTHETIC_GRAPH_DOCUMENT` |
| Local extraction | Deterministic extraction, labelled DETERMINISTIC | `extractDeterministicGraph()` |
| Graph validation | Evidence-backed schema validation before review | `prepareEvidenceBackedGraph()` |
| Pseudonymisation | Original labels replaced with `PERSON_001` / `COMPANY_001` IDs | `pseudonymizeGraph()` |
| Exact review | Exact outgoing string and human-readable pseudonymous graph shown | `journey.prepareReview()` |
| Leak scan | Patterns, original labels, and mapping fields checked before consent | `assertPayloadClean()`, `assertNoPseudonymMapLeak()` |
| Consent binding | SHA-256 displayed and bound to the consent request | `computePayloadHash()`, `ConsentRouter.requestConsent()` |
| Explicit approval | Strict checkbox plus App Check requirement | `journey.approveAndSend({ approved: true })` |
| Single cloud egress | One sender call through the boundary | `CloudEgressBoundary.executeCloudEgress()` |
| Response validation | Returned edge must match the reviewed graph | `validateG2CloudAnswer()` |
| Local rehydration | Original labels restored locally only | `journey.rehydrate()`, `localizeG2CloudAnswer()` |
| Sanitized audit | Status, hash, model, latency, request ID; no labels or payload | `audit-sanitizer.js` via boundary |

### 1.3 Cloud sender

The G2 sender uses the same Firebase AI Logic model and App Check path as G1:

- Model: `gemini-3.5-flash-lite`.
- Transport: Firebase AI Logic generated model, no direct API key.
- App Check: required before the approve button can be enabled.
- Exact bytes: the sender rejects any payload that is not identical to the reviewed payload.
- System instruction: a fixed, non-user-data instruction tells the model to return one edge from the supplied pseudonymized graph.
- Response schema: `source`, `relationship`, `target`, `explanation`.

No live cloud request was made while integrating or testing this card.

### 1.4 New pure module

`src/g2-cloud.js` adds testable response validation:

- Accepts only an edge that exists in the reviewed pseudonymous graph.
- Rejects unknown source or target nodes.
- Rejects self edges.
- Rejects unsupported relationships.
- Runs the local leak scanner over the returned answer.
- Maps the validated pseudonymous edge back to the local rehydrated edge without exposing the vault.

## 2. Verification Evidence

### 2.1 Unit and integration tests

VERIFIED on 2026-11-19:

```text
npm test
tests 99
pass 99
fail 0
duration ~1329 ms
```

New coverage:

- `test/g2-cloud.test.js`: 6 tests for response validation and local rehydration.
- `test/g2-journey.test.js`: production deterministic-path test asserting every original label stays out of the cloud payload and a validated answer rehydrates locally.

### 2.2 Production build

VERIFIED:

```text
npm run build
vite v8.3.7
36 modules transformed
dist/index.html                    1.35 kB
dist/assets/index-D4g1UFXw.css     8.73 kB
dist/assets/local-benchmark-...js 12.54 kB
dist/assets/index-BHwqswkt.js    164.82 kB
built in 316 ms
```

### 2.3 Headless Chrome smoke test

VERIFIED environment:

- Chrome headless, CDP port 9224.
- Vite dev server on `http://127.0.0.1:5190/`.
- No Firebase model request was triggered.

Observed local review:

```text
state: REVIEW
summary: REVIEW
entities: 7
relationships: 8
exact payload: 1709 bytes
payload SHA-256: 8c92324cabd7e0f0bed2089f915cf725e521fc36a3f6765faf356464a0af5e96
node IDs pseudonymous: true
original labels in payload: none
original labels in graph view: none
rehydration-map field present: false
approval checkbox enabled: true
approve button before checkbox: disabled
approve button without App Check: disabled
deny button enabled: true
```

Observed consent denial:

```text
state: CONSENT_DENIED
summary: CONSENT_DENIED
receipt route: LOCAL_ONLY
cloud payload sent: false
locally rehydrated graph contains original label: true
payload hash shown: true
audit transmission entry: none
reset to IDLE: pass
```

Observed network and runtime:

```text
total requests observed: 27
external requests: 0
POST requests: 0
Firebase model requests: 0
sensitive values in network payloads: 0
page exceptions: 0
```

The smoke test deliberately stopped at consent denial. No live Gemini request was made.

### 2.4 What is not verified here

- G2 live cloud end-to-end: NOT TESTED in this task. The sender is wired, but the actual approved send was not clicked.
- G2a real on-device Gemini Nano: BLOCKED / NOT MET. The integrated local stage is deterministic and is labelled as such.
- Production App Check provider for hosted judges: NOT TESTED.
- Full HTTP failure matrix, retry policy, T4 seeded-identifier matrix, and browser storage/IndexedDB scan: NOT TESTED.
- Full G3 visual redesign: NOT STARTED. The existing cream/green shell and dark document surface were preserved.
- G4 hosting, public repo, license, video, and Devpost: NOT STARTED.

## 3. Gate Impact

| Gate | Before | After | Reason |
|---|---|---|---|
| G1 Cloud green | PASS | PASS (unchanged) | No G1 code path was weakened; G1 evidence remains separate. |
| G2a Local green | NOT MET | NOT MET | No real Nano `ON_DEVICE` result was produced. |
| G2 Minimum Complete Journey | NOT MET | PARTIAL / INTEGRATED, CLOUD E2E NOT TESTED | The production UI now binds every stage; local review and denial are verified. Live G2 cloud send remains unexecuted. |
| G3 Full UI | NOT STARTED | NOT STARTED | Only the G2 card was added inside the existing visual system. |
| G4 Freeze/hosting | NOT STARTED | NOT STARTED | No deployment or hosting work. |

## 4. Files Changed

Added:

- `src/g2-cloud.js`
- `test/g2-cloud.test.js`

Changed:

- `src/main.js`
- `src/style.css`
- `test/g2-journey.test.js`

No changes were made to `.env.local`, Firebase Console, Firebase rules, App Check enforcement, or deployment state. No token or secret was printed.

## 5. Remaining Work

1. Exercise the G2 cloud sender once with a real approved request and record the HTTP/model result, App Check evidence, validated edge, and local rehydration. Do not call this PASS until that is observed.
2. Keep G2a separate: run real Chrome Prompt API hardware, obtain SDK-reported `ON_DEVICE`, and repeat offline. Do not label deterministic output as Nano.
3. Add the full T4 seeded-identifier matrix and encoded/split/zero-width cases.
4. Add the T6 HTTP failure matrix and explicit retry policy.
5. Add browser storage/IndexedDB/console checks for T12.
6. Resolve the G3 visual-token conflict and bind the full interface to the approved design system.
7. Add provenance badges and an exportable receipt/evidence view for T9.
8. Complete G0/G4 submission artifacts: Apache-2.0 LICENSE, pre-existing-code disclosure, public repo, hosted URL with production App Check, video, and Devpost text.
