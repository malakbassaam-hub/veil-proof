# Verification register

[Current version](RELEASE-STATUS.md). Updated 2026-11-27. PASS means stated scope only; simulations are not real inference.

| Evidence | Result and scope |
|---|---|
|Retained baseline|264 units/66 production-browser/45 MOCK fallback checks and build PASS before final two-file correction; reused, not all rerun on3d18b75.|
|Master acceptance audit|14 fresh hosted checks PASS across7 tabs, empty/decision/receipt states, narrative links, mobile fit and zero provider/model requests;111 Markdown links checked with no broken internal targets;16 external URLs returned200.|
|Final correction|17 units/21 MOCK browser checks and build PASS: result presentation, provenance and navigation.|
|Actual hosted journey|17 PASS:7 tabs, state/hash continuity, no consent on navigation, gated/sanitized reports and mobile fit.|
|Hosted App Check|Genuine token exchange200 PASS in interactive Chrome; prior headless403 retained.|
|Hosted G2|One model POST200 PASS with20 evidence criteria, exact review/header observation, answer validation, rehydration and receipt.|
|Public files/source|8 served hashes match;4 private paths404; source3d18b75; Apache-2.0.|
|Historical Nano|Two product ONLY_ON_DEVICE generations PASS in captured runtime, matching native/SDK hashes; separate older diagnostic pair.|

[Sanitized live summary](evidence/2026-11-27-hosted-acceptance.json) retains scope/hashes without credentials/raw bodies. Originals remain private. Optional post-success cloud screenshot did not complete; required proof/receipt had already been captured and no inference was repeated.

## T1-T14

|ID|Requirement|Status/evidence boundary|
|---|---|---|
|T1|No cloud before consent|PASS boundary tests/navigation/live one-request approval.|
|T2|Explicit boolean|PASS strict tests and observed checked approval before Send.|
|T3|Approved vs sent text|PASS hosted1709-byte SHA-256 matches SDK text part; full2835-byte envelope separately hashed.|
|T4|Identifier exclusion|PASS synthetic200-document adversarial known-pattern coverage/live exclusion; not general anonymity.|
|T5|Local-only|PASS app cloud boundary; all-browser/OS offline Nano UNVERIFIED.|
|T6|Failure/retry|PASS retained deterministic matrix; no automatic retry, fresh approval for eligible further send, delivery-unknown on failure.|
|T7|App Check|Hosted positive PASS. November 26 local-browser deliberate removal401 PASS within correlated browser scope; hosted negative NOT TESTED. Old unbound negatives inconclusive.|
|T8|Genuine on-device|Historical product PASS; current repeatability, Nano4 and full offline UNVERIFIED. No new generation.|
|T9|Provenance|PASS scoped tests/captures; SDK/app/deterministic/MOCK remain separate; not cryptographic attestation.|
|T10|Fail closed|PASS retained guard/hash/source/cancellation tests.|
|T11|Local map|PASS synthetic tests/live request and receipt exclusion.|
|T12|Stray copies|PASS scoped storage/console checks; Firebase heartbeat metadata may exist. Originals in page memory/local views, not a forensic all-storage guarantee.|
|T13|Graph accuracy|PASS retained ten deterministic repetitions, not ten Nano activations. V3:20/32; Workbench:7/8.|
|T14|Fresh clone|PASS retained install/tests/build; documentation-only delta checked for runtime/lockfile equality rather than reinstalling.|

Run npm ci; npm test; npm run build. Start preview127.0.0.1:4173, then npm run test:browser -- http://127.0.0.1:4173. [Judging guide](JUDGING-DEMO.md). Browser tests block external requests; they do not prove live inference. Manual screen-reader/physical-device checks NOT TESTED. This document authorizes no new model request.
