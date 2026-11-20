# VEIL PROOF — November 20 Sprint 2

Date: 2026-11-20 (Asia/Riyadh). Starting checkpoint: `7eceb34e0f4135b5fd33581d865f0132b4732bfa`, branch `qa/nov16-benchmark-diagnostics`.

**Publication decision: BLOCKED. Submission readiness: NOT READY.** Local implementation and verification progressed. No remote/push/public repository, deployment, Firebase settings change, paid service, live Gemini request or Nano activation was performed. Previously verified G1 positives were not repeated.

## Starting-state confirmation and recovery completion

Read actual Git status, the latest recovery report, original-ID VERIFICATION matrix, SUBMISSION-CHECKLIST and the Master Plan's state/UI/test requirements. Two recovery documentation artifacts were still uncommitted; they were preserved and incorporated. The unusual unrelated untracked shell-output file remains untouched.

The previous fresh-clone operation had not finished: there was no npm exit record, no build, and no recorded test run. It was not marked PASS from assumptions. Installation was restarted in `C:\Users\user\AppData\Local\Temp\veil-proof-fresh-clone-20261120-164018`, which has no .env.local and no retained origin. Actual results for 7eceb34:

- npm ci completed: 152 packages added, 153 audited, zero vulnerabilities. npm 11's script policy left the two unapproved Firebase-util/protobufjs postinstall scripts unexecuted; tests/build still passed. No script-policy setting was changed.
- Full tests: **131/131 PASS**, zero failures/skips.
- Production build: **PASS**, Vite 8.3.7, 38 modules.
- Clean clone Git status: empty; no private environment copied.
- Chrome 157.0.8103.79 production smoke: **25/25 PASS**, 4 GETs, zero external/model/non-GET requests or page errors, zero storage canaries. Includes an actual sanitized receipt download.
- Evidence: `evidence/2026-11-20-clone-7eceb34-browser.json`. The recovery report now records this actual result.

A final Sprint 2 source checkpoint/fresh-clone result is recorded in the validation appendix after local checkpointing. Public GitHub clone evidence remains unavailable because publication is not authorized.

## Locally actionable verification gaps closed

| ID | Sprint 2 action / evidence | Remaining limitation |
|---|---|---|
| T4 | Preserved the already passed 200-document preparation, seven-encoding matrix, 800 extra single-token split/JSON-escape cases. No unnecessary separate rerun was used to inflate proof; the required final full suite exercises them. | Known-identifier detection is not anonymity or universal PII coverage. |
| T6 | Firebase SDK fetch errors encode HTTP status as `[429 ...]`; the classifier now recognizes that installed-SDK format. One approval still permits exactly one sender call. A denial of a renewed retry retains earlier unknown delivery/attempt count rather than falsely reporting zero sends. | No real HTTP failure was induced. Every additional cloud attempt still requires fresh explicit authorization. |
| T9 | Local provenance derives from actual extractor metadata/explicit mock attribution; an arbitrary graph is UNVERIFIED. Graph counts and hash comparison are locally computed. Receipt displays reviewed/boundary hashes, their local comparison, total attempts, delivery and response validation with field provenance. | App-generated evidence is not network attestation; mocked SDK shapes remain mock evidence. |
| T12 | Extended the real Chrome harness to download and read the actual receipt file and reject known originals/maps. New evidence/history views use textContent and memory only. Existing console/local/session/IndexedDB/cache/cookie/service-worker scans remain clean in tested flows. | Screen-reader audit and every live/error-state UI branch remain untested. |
| T13 | Preserved ten actual deterministic graph accuracy repetitions and perfect fixture scores/stability. The full suite still checks them. | One fixed synthetic fixture, zero Nano activations, no general model-quality claim. |
| T14 | Completed clean local-clone installation/tests/build/browser evidence for the recovery checkpoint. Final Sprint 2 candidate reproduction is below. | No public remote/public clone, no hosted integration proof. |

## G2 path audit and integration repair

The live-wired UI's supported input is the approved fixed synthetic graph document. Arbitrary pasted documents are a separate local redaction tool whose cloud route remains hard-blocked. This sprint does not silently expand ingestion scope.

Audited path: fixture input → deterministic extractor → source/evidence validation → pseudonymisation/local vault → exact serialized payload and SHA-256 review → strict explicit consent/App Check gating → CloudEgressBoundary → ONLY_IN_CLOUD Firebase AI Logic sender → response validation → local rehydration → sanitized evidence/download.

Implemented:

1. `G2Journey.completeCloudResult()` now owns parsing, grounding, known-identifier response checks, local rehydration and validation-state transition. The production UI calls this same tested path, replacing duplicated validation/localisation code.
2. The journey derives known labels from its local map even when callers omit sensitiveItems. Provider error sanitization and final leak scanning no longer depend on callers remembering that list.
3. Invalid/empty/unparseable/invented-edge responses transition to CLOUD_RESPONSE_INVALID. Arbitrary parser excerpts/model text are not retained in thrown errors; an attempted send remains recorded as attempted/sent even if its answer fails.
4. Deterministic extractor metadata is retained into the journey instead of being discarded. Unattributed local graphs and explicit mocks cannot inherit a deterministic or real-Nano label.
5. Denial after a failed first attempt means **no additional transmission**; its receipt preserves delivery=UNKNOWN_ON_FAILURE and the existing attempt count/audit.
6. Firebase error-status recognition is aligned with SDK message syntax without adding any automatic retry or model failover.

A deterministic integration test follows the whole supported pipeline using the real sender adapter and a mocked `{response: {inferenceSource, text()}}` result: exact approved bytes, one sender call, grounded edge, local original labels, and a sanitized MOCK-attributed export with graph counts and local hash comparison. This is **mock transport evidence**, never a live G2 PASS.

## Working G3 implementation

Implemented the approved #080E1C / #799BFF / #B49AFF / #F3F7FF / #FFC857 / #FF5C7A palette as an actual workspace:

- Desktop rail and mobile bottom navigation with functioning Overview/Workbench/Evidence/Verify/Disclosure anchors and a skip link.
- New overview with workbench CTA; all existing G1, deterministic, document-review and Nano diagnostic controls preserved.
- Four-stage workbench stepper derived from real journey state and validation state, including unavailable, blocked, local-only, cloud error, invalid response and unknown prior delivery. No timers or invented model progress.
- Evidence panel with a truthful empty state, field-level provenance, reviewed/boundary hash comparison, sender attempts and delivery. Reset clears receipt and local event history.
- Local journey state-history disclosure, independent DevTools verification instructions, and pre-existing-code/privacy-limit disclosure.
- Existing keyboard graph/table/original-label toggle, light document panels, visible focus and reduced-motion behavior retained.

Browser smoke verifies real section navigation, state-derived review, receipt population/reset, actual sanitized download, widths 1440/900/390 and basic keyboard focus. This is meaningful product work, not a claim that the complete G3 gate or accessibility review is finished. Full view routing, scenario pack, all forced error UIs and supported-device model-progress UX remain follow-up work.

## Validation results

Environment: Windows; Node 24.22.1; npm 11.19.1; Vite 8.3.7; Chrome 157.0.8103.79.

| Check | Actual result |
|---|---|
| Focused integration/provenance/retry tests | 25/25 passed in the initial focused run; new Sprint 2 file subsequently passed 7/7, including stepper states. Overlap is not counted as new unique tests. |
| Final full npm test | **138/138 PASS**, 0 failures/skips. Seven tests added relative to recovery. |
| Final npm run build | **PASS**, 39 modules. |
| Development Chrome smoke | **31/31 PASS**; zero external/model/non-GET requests and storage canaries. |
| Production Chrome smoke | **32/32 PASS**, 5 GETs, zero external/model/non-GET requests, zero page errors/storage canaries. Added real navigation assertion. |
| Downloaded evidence | Actual JSON file parsed; no known original labels, payload bytes or map content; deterministic local provenance and cloudPayloadSent=false on first denial. |
| git diff --check | PASS on Sprint 2 changes, normal CRLF conversion notices only. |
| Production dependency findings | Zero at resumed npm ci audit; lockfile/dependency versions unchanged this sprint. The earlier explicit npm audit --omit=dev result is retained. |
| Full local Git-object scan | 228 blobs at 7eceb34 plus 107 working files: no configured secret in source/history, no debug token in dist. 13 generic Firebase-key blobs are synthetic fixture history, not discovered live credentials. Final checkpoint scan below. |

Evidence: `evidence/2026-11-20-sprint-2-browser-dev.json`, `evidence/2026-11-20-sprint-2-browser-production.json`, the new integration tests and preserved repetition artifact. Screenshots under docs/screenshots show actual local UI. The harness blocks external requests before sending and never clicks App Check, G1 cloud, Nano or benchmark controls.

The first production navigation assertion failed because of quoting in the new browser test selector. That harness defect was corrected; the final production run is 32/32. No application regression was hidden. No live cloud failure was tested.

## GitHub publication preparation and decision

**BLOCKED**, for precise reasons:

1. `src/assets/hero.png` is preserved and unused, but retained authorship/redistribution rights are absent. Owner must verify rights or approve a preservation/publication strategy. Do not assume all images inherit Vite's MIT license.
2. Owner must choose/approve account, repository name, visibility and credential-free remote URL before remote creation or push. No external repository exists and no public Apache About detection can be proved.

Prepared: full Apache-2.0 root LICENSE/package metadata; truthful actual Firebase SDK calls/setup; corrected pre-existing-code disclosure; blank env example; ignored private configuration/builds/backups; 177-entry dependency/license inventory and 38 retained notice texts; full-object secret scan; local fresh-clone evidence; explicit PUBLICATION-PLAN. Firebase/SDK versions and lockfile are unchanged in Sprint 2. The unrelated untracked shell file remains excluded from candidate commits and preserved in the verified backup.

This decision concerns public source distribution. Live G2/Nano/hosting/submission evidence remains independently blocked; passing local tests does not waive those product/submission requirements.

## Blocked and untested

- Live G2/App Check header/actual network payload/validated service response: no authorization, no request made.
- G1 negative-control conflict remains: retained network artifact says 200/passed=false while UI says 401/invalid App Check. No fresh T7 PASS and no repetition of the 3/3 positive calls. Reconcile retained evidence first.
- Nano ON_DEVICE/offline/internals: no complete retained current proof; no model activation in this sprint. Hardware track is independent of local engineering.
- Hosted provider/deployment, public clone/license detection, video/upload/Devpost: not performed.
- Personal eligibility, registration, employer conditions and platform choice: owner confirmation required.
- Every forced cloud/error UI branch, a full keyboard-only journey and screen-reader audit: not claimed from the local smoke run.

## Exact work for tomorrow — November 21

1. Resolve hero.png rights and owner repository/account/visibility choice; only after separate approval add the chosen remote and push the concrete reviewed candidate. Recheck the public tree, About license and public fresh clone afterward.
2. Correlate retained G1 negative-control request IDs/body/status offline. If evidence is insufficient, request explicit authorization for one controlled negative diagnostic; never replay positive G1 calls automatically.
3. With explicit separate approval, run ONE G2 service attempt with current App Check, exact reviewed text/hash and disclosed fixed request metadata; retain status/header-presence-only, grounded edge, local rehydration and sanitized receipt. Stop on failure. Each eligible additional attempt needs renewed explicit consent.
4. Independently obtain supported-device Nano source/offline/internals and synthetic accuracy artifacts. Do not confuse the ten deterministic graph repetitions with activation proof.
5. Extend remaining G3 error-state/accessibility and model-progress UX; avoid adding optional scope while core evidence is open.
6. Owner confirms eligibility/registration/platform, then authorizes hosting/provider work or a verified alternative judging package; prepare actual video and submission assets using only evidence that exists.

## Changed files and source checkpoint

Core: src/cloud-boundary.js, src/evidence.js, src/g2-cloud.js, src/g2-journey.js, src/main.js, src/style.css; new src/workspace-ui.js. Tests: test/evidence.test.js, new test/sprint-2-integration.test.js; scripts/browser-smoke.mjs. Documentation: README, VERIFICATION, SUBMISSION-CHECKLIST, completed recovery appendix, this report and new sanitized evidence/screenshots. Full final allowlist/stat is in Git.

Sprint 2 tested source checkpoint: df59e5f5525a2164522f35255aeaa142d6923b14. The final validation appendix records its actual full hash, candidate-clone result and final scan. Later documentation-only commits do not change the tested runtime source. No submission/freeze tag is warranted.

## Final validation appendix

Tested source commit: `df59e5f5525a2164522f35255aeaa142d6923b14`. Its fresh local clone at `C:\Users\user\AppData\Local\Temp\veil-proof-sprint-2-clone-20261120-173850` contains no .env.local and retains no origin. `npm ci --offline` completed from the populated npm cache: 152 packages added, no settings changed. Full suite **138/138 PASS**, production build **PASS** (39 modules), Git status clean. Chrome production smoke **32/32 PASS**, 5 GETs and zero external/model/non-GET requests, page errors or storage canaries. The actual downloaded receipt was parsed and sanitized. This validates current local reproduction, not a public GitHub clone or live service.

Final source/history audit at that checkpoint: **248 Git blobs / 113 working files**, zero configured secret hits in source or history and no debug token in dist. Thirteen generic key-pattern history blobs are synthetic fixtures already triaged. Only .env.example is tracked; .env.local remains byte-identical to the initial verified backup. The working repository has zero remotes. Evidence: `evidence/2026-11-20-sprint-2-repository-audit.json`, `evidence/2026-11-20-sprint-2-clone-validation.json`, `evidence/2026-11-20-sprint-2-clone-browser.json`. Desktop screenshot: `../screenshots/2026-11-20-sprint-2-desktop.png`.

A final documentation-only commit records these results; it changes no runtime/test/dependency files from the tested source commit. Publication remains **BLOCKED** for unresolved raster rights and absent owner publication approval. Live G2, T7 discrepancy, real Nano/offline, hosted App Check and personal submission conditions remain unverified or blocked. No public/freeze tag was created.
