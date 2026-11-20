# Final G2 Closeout

Date: 2026-11-19  
Repository: `C:\Users\user\veil-proof`  
Branch: `qa/nov16-benchmark-diagnostics`  
HEAD: `88b0680`  
Scope: final G2 acceptance audit, mocked cloud sender, browser journey, G1/security regression, final tests/build, and November 20 plan

Status labels: PASS / FAIL / BLOCKED. A PASS requires observed evidence. A live G2 cloud call was not made.

## 1. Bottom Line

| Area | Verdict | Reason |
|---|---|---|
| Gate G1 cloud boundary | PASS | Prior verified evidence: 3/3 real requests returned HTTP 200 with `X-Firebase-AppCheck`; negative control returned HTTP 401. |
| G2 local journey | PASS | Browser reached `REVIEW`, produced 7 nodes, 8 edges, a 1,709-byte exact payload, hash `8c92324...f5e96`, zero original labels in the payload, local denial, local rehydration, and reset. |
| G2 mocked cloud sender | PASS | The tested sender received the exact reviewed payload once; response validation, local rehydration, and sanitized audit passed. |
| G2 live cloud end-to-end | BLOCKED | No approved G2 request was sent to Firebase AI Logic. No PASS is claimed. |
| Gate G2 minimum journey | BLOCKED | Local review/denial and mocked cloud are verified; the live cloud segment has no evidence. |
| G2a real Gemini Nano | BLOCKED | No SDK-reported `ON_DEVICE` result and no offline accuracy run on this host. The deterministic demo is not Nano. |
| Hosted judging access | BLOCKED | No hosted URL and no reCAPTCHA Enterprise App Check provider/site key. |
| Submission pack | FAIL | LICENSE, public remote, video, Devpost description, and pre-existing-code disclosure are missing. |
| Overall | NOT READY | The engineering path is credible, but the submission gates and live G2 evidence are incomplete. |

No deploy, push, Firebase Console change, App Check change, or live Gemini request was performed during this closeout.

## 2. Work Completed Today

1. Added `test/g2-closeout.test.js` with three closeout tests:
   - mocked-sender success with exact-payload equality, response validation, local rehydration, and sanitized audit;
   - payload mutation after consent blocks transmission and never calls the sender;
   - mocked sender failure reaches `CLOUD_ERROR` and sanitizes every original label.
2. Repaired 31 double-encoded glyph sequences in `src/main.js` affecting the middle dot, em dash, ellipsis, arrow, and apostrophe. The browser now renders those characters correctly.
3. Clarified the G2 review guard: when App Check is unverified it now points to Card 03 and states that local-only remains available.
4. Added an explicit disclosure that `G2_CLOUD_SYSTEM_INSTRUCTION` is fixed app code and is not part of the reviewed payload.
5. Corrected `README.md`: G1 is now described as verified, G2 live cloud as not claimed, G2a as unverified, and hosted App Check as still blocked.
6. Removed a trailing blank line at EOF in `src/local-inference.js`.
7. Ran the final test suite, production build, browser closeout, credential scan, dist scan, and encoding audit.

## 3. Evidence

### 3.1 Final automated tests

Command: `npm test`

```text
tests 102
pass 102
fail 0
duration 844.8419 ms
```

The three new closeout tests passed. The full suite includes consent, redaction, pseudonymisation, response validation, mocked egress, failure sanitization, browser-independent document review, and App Check ordering.

### 3.2 Final production build

Command: `npm run build`

```text
vite v8.3.7
36 modules transformed
dist/index.html                        1.35 kB | gzip 0.65 kB
dist/assets/index-D4g1UFXw.css         8.73 kB | gzip 2.54 kB
dist/assets/local-benchmark-CQ72iwl8.js 12.54 kB | gzip 4.80 kB
dist/assets/index-B6cbOz3e.js         164.54 kB | gzip 47.30 kB
built in 214 ms
```

### 3.3 Browser closeout

Environment: headless Chrome via CDP, Vite dev server on `http://127.0.0.1:5191/`. No App Check bypass and no live model call.

```text
checks: 32
failed: 0
total requests: 26
external requests: 0
POST/PUT/PATCH/DELETE: 0
Firebase model requests: 0
sensitive request payloads: 0
page exceptions: 0
console errors: 0
G2 payload: 1,709 bytes
G2 SHA-256: 8c92324cabd7e0f0bed2089f915cf725e521fc36a3f6765faf356464a0af5e96
G2 graph: 7 nodes / 8 edges
G2 result: REVIEW, then LOCAL_ONLY after denial, then IDLE after reset
document result: APPROVED locally; cloud route CLOUD_BLOCKED
localStorage/sessionStorage/IndexedDB/cache/service-worker leaks: 0
App Check debug token in DOM: false
UI encoding defects: 0
```

The browser test verified:

- G1 privacy PASS and cloud `BLOCKED` before App Check verification.
- G1 cloud button disabled; G2 approval disabled without App Check.
- G2 exact payload contains no original labels and no rehydration-map fields.
- G2 consent denial produces `Cloud payload sent: false`, no audit transmission entry, and a locally rehydrated graph.
- G2 reset clears the review and receipt.
- Document review redacts email/phone locally, binds a SHA-256, invalidates the hash when the redacted preview changes, and remains cloud-blocked after approval.
- No original label, email, or phone appears in browser storage or any request body.
- No external, POST, or model request occurred.

### 3.4 Mocked G2 cloud sender

`test/g2-closeout.test.js` verifies:

- The sender is called exactly once with `sentPayload === review.outgoingPayload`.
- The audit entry is `SENT`, contains the reviewed hash and model metadata, and contains no original labels, payload, or `localMapping`.
- The mocked response is validated against the reviewed graph and localized back to `Alice Alder -> Cedar Labs` without exposing the vault.
- A one-character payload mutation after consent raises `PAYLOAD_HASH_MISMATCH` and leaves sender calls at 0.
- A mocked provider failure reaches `CLOUD_ERROR`; the audit error contains `[REDACTED` and neither the original label nor the phone number.

### 3.5 G1 regression and App Check

G1 remains separate and unchanged:

- Prior evidence: 3/3 real cloud requests returned HTTP 200 with `X-Firebase-AppCheck`.
- Negative control: HTTP 401, “Firebase App Check token is invalid.”
- `test/firebase-ai.test.js` confirms App Check is initialized before the cached Firebase AI service is created.
- Browser closeout confirms the G1 cloud button and G2 approval button remain disabled until App Check is verified.
- No G1 live request was re-run today.

### 3.6 Secret and credential scan

```text
.env.local tracked: false
.env files tracked: none except .env.example
debug token present: true (in ignored .env.local only)
debug token in source/reports/tracked files: false
debug token in dist: false
debug token in DOM: false
private key / service-account files: none
tracked files containing only key-NAME references: expected
```

The production bundle contains the Firebase SDK's `FIREBASE_APPCHECK_DEBUG_TOKEN` global name, but not the token value. This is SDK code, not a leaked credential.

No secret value was printed in this report.

### 3.7 Encoding and repository hygiene

- `src/main.js` now contains only valid typographic characters; no double-encoded glyph sequences, U+200C/ZWNJ artifacts, U+FFFD, or private-use glyphs remain in `src/`, `test/`, `docs/`, `scripts/`, `README.md`, or `index.html`.
- The production bundle contains no encoding artifacts.
- `git diff --check` reports no whitespace errors after the EOF cleanup. Line-ending conversion warnings are informational.

## 4. Acceptance Matrix

### 4.1 PASS

| Item | Result | Evidence |
|---|---|---|
| T1 No cloud before consent | PASS | Mocked and browser paths: 0 model requests, 0 POSTs before approval; denial sends nothing. |
| T2 Consent is explicit boolean | PASS | Tests reject undefined, `'true'`, `1`, `{}`, and missing hash; only boolean `true` proceeds. |
| T3 Approved bytes equal transmitted bytes | PASS | Mocked sender receives the exact reviewed string; mutation after consent is blocked before sender call. Live G2 network comparison remains blocked. |
| T5 Local-only is local | PASS | Deterministic local journey completes with 0 external requests; `LOCAL_UNAVAILABLE` path has no silent cloud fallback. This is not a Nano claim. |
| T7 G1 real App Check | PASS | Prior 3/3 HTTP 200 with `X-Firebase-AppCheck`; 401 negative control; browser gating intact. |
| T10 Guard fails closed | PASS | Sensitive review blocks cloud; document approval stays `CLOUD_BLOCKED`; tests cover injected leaks. |
| T11 Pseudonym map stays local | PASS | Outbound payload has no labels or map fields; browser storage scan has 0 leaks; rehydration occurs locally. |
| T12 No stray originals in browser storage | PASS | Final scan: 0 leaks in localStorage, sessionStorage, IndexedDB, caches, service workers, and cookies; 0 console errors. |
| T13 Deterministic fixture accuracy | PASS | Ground-truth precision/recall tests pass; deterministic extraction is repeatable and excludes the co-occurrence decoy. Real Nano 10-run accuracy is separate and blocked. |
| C1 Firebase AI Logic runtime use | PASS | G1 real SDK path; G2 uses the Firebase AI Logic model and App Check. |
| C2 Web platform | PASS | Vite web app; Chrome desktop target. On-device capability is separately blocked. |
| C3 Debug App Check / G1 | PASS | Debug-provider verification succeeded earlier; enforcement is not bypassed. Hosted reCAPTCHA is blocked. |
| C11 No secrets in repo | PASS | No tracked env, key, or debug token; token only in ignored `.env.local`; dist scan clean. |
| C12 English materials | PASS | UI and repository materials are English. |
| C13 Third-party branding | PASS | Firebase AI Logic is referenced as text; no Google/Firebase endorsement logo observed. |
| Gate G1 | PASS | Prior real-cloud evidence remains valid and the boundary was not weakened. |

### 4.2 FAIL

| Item | Result | Gap |
|---|---|---|
| T4 Full seeded-identifier matrix | FAIL | The 200-document test covers raw labels and `privacy-guard.test.js` covers case, URL, Base64, and hex. It does not cover the required space-split and zero-width-split variants. |
| T6 Full HTTP failure matrix and retry policy | FAIL | Errors are sanitized and there is no automatic retry, but the required 400/401/403/429/500/503/timeout matrix and “retry only 429/500/503, max 2, same payload” policy are not implemented/tested. |
| T9 Audit honesty / provenance tags | FAIL | Audit entries exist and are sanitized, but every evidence field lacks provenance badges and there is no exportable receipt/evidence view. |
| C5 Pre-existing-code disclosure | FAIL | `README.md` has no explicit “Pre-existing code vs built during the Submission Period” section. |
| C6 Devpost text description | FAIL | No submission-ready description of Firebase AI Logic usage, features, and value proposition. |
| C7 Public repository | FAIL | `git remote -v` is empty; no public GitHub/GitLab repository is configured. Runtime Firebase code exists, but the public-repo gate does not. |
| C8 Open-source license | FAIL | No `LICENSE`, `LICENSE.md`, or `COPYING` file; no detectable repo license. Apache-2.0 is still missing. |
| C9 Demo video | FAIL | No public under-3-minute YouTube video. |
| G3 Full UI / design system | FAIL | The G2 card is wired, but the full approved Midnight Mint Violet design system, graph view, provenance/evidence view, and complete error/empty states are not built. |

### 4.3 BLOCKED

| Item | Result | Blocker |
|---|---|---|
| T3 Live G2 network comparison | BLOCKED | No live G2 cloud request; only the mocked sender proves byte equality. |
| T7 G2 live App Check | BLOCKED | G2 approve is disabled without App Check; no live G2 request to inspect for `X-Firebase-AppCheck`. |
| T8 Actual on-device inference | BLOCKED | No SDK-reported `ON_DEVICE`, no `chrome://on-device-internals` capture, no offline accuracy run on this host. |
| T13 Real Nano 10-run accuracy | BLOCKED | No Nano result; deterministic fixture metrics are not a substitute. |
| T14 Fresh clone works | BLOCKED | No remote or committed clean tree to clone; uncommitted/untracked work is still present. |
| C2 On-device claim | BLOCKED | Chrome headless has no usable Prompt API result; G2a remains unmet. |
| C3 Hosted App Check | BLOCKED | No reCAPTCHA Enterprise provider/site key for the hosted origin. |
| C4 Full installed/running journey | BLOCKED | Local journey runs, but the live G2 cloud segment and hosted path are not verified. |
| C10 Hosted testing access | BLOCKED | No deployed URL and no working hosted App Check. |
| C14/C15/C16 Submission actions | BLOCKED | Platform selection, eligibility, and Devpost registration require user action/confirmation. |
| Gate G2 | BLOCKED | Local review/denial and mocked cloud pass; live cloud evidence is absent. |
| Gate G2a | BLOCKED | No real Nano `ON_DEVICE` plus offline accuracy evidence. |
| Gate G4 | BLOCKED | Hosting, production App Check, full matrix, and freeze have not started. |

## 5. Critical Findings

1. **Hosted App Check is the top submission blocker.** The app is honest and blocked locally, but judges cannot use a hosted URL until a reCAPTCHA Enterprise provider and site key are registered. Do not use the debug token for judging access.
2. **G2 live cloud is still unproven.** The sender is correct at the module boundary but has not received a real approved request. Do not call Gate G2 or G2 cloud PASS until a real 200, App Check header, validated response, and local rehydration are recorded.
3. **T4 and T6 are real gaps, not documentation gaps.** Add split/zero-width adversarial cases and the required retry/failure matrix before claiming T1-T14 complete.
4. **T9 evidence presentation is incomplete.** The sanitized audit object is useful internally, but judges need provenance tags and a receipt/evidence view.
5. **Submission artifacts are missing.** LICENSE, public remote, pre-existing-code disclosure, Devpost text, video, and hosted access are all still absent.
6. **G2a remains blocked.** The deterministic G2 path is clearly labeled and must never be presented as Gemini Nano output.
7. **G1 is genuinely green.** Do not weaken the App Check gate while fixing G2; the live G2 path should reuse the verified G1 boundary.

## 6. November 20 Plan

### P0 — Unblock judging and live evidence

1. **08:30-09:30 — Register hosted App Check.**
   - Create/confirm the reCAPTCHA Enterprise web provider for the hosted origin.
   - Add `VITE_FIREBASE_APP_CHECK_RECAPTCHA_ENTERPRISE_SITE_KEY` outside source control.
   - Verify a hosted App Check token without sending a model request.
   - Do not reuse or publish the localhost debug token.

2. **09:30-10:30 — One live G2 approved request.**
   - Open the production UI in Chrome desktop.
   - Verify App Check, run the local deterministic journey, inspect the exact payload/hash, approve once.
   - Record HTTP status, `X-Firebase-AppCheck` presence (not value), latency, validated edge, local rehydration, and sanitized audit.
   - If it fails, stop and diagnose; do not retry automatically or label it PASS.

3. **10:30-12:00 — Close T4 and T6.**
   - Add seeded documents with raw, lowercased, Base64, URL-encoded, hex, space-split, and zero-width-split identifiers.
   - Add the 400/401/403/429/500/503/timeout/network matrix.
   - Implement retries only for 429/500/503, max 2, same approved payload.
   - Assert no original text reaches errors or audit logs.

### P1 — Evidence and submission pack

4. **12:00-13:30 — T9 provenance and export.**
   - Add provenance tags (`SDK-reported`, `LOCAL`, `DETERMINISTIC`, `MOCK`, `BLOCKED`) and prevent “verified” from rendering on mock data.
   - Add a receipt/evidence view with hash comparison, App Check status, model, latency, and local rehydration.
   - Re-run the browser closeout and storage scan.

5. **13:30-15:30 — Submission artifacts.**
   - Add Apache-2.0 `LICENSE`.
   - Add the pre-existing-code vs submission-period section to `README.md`.
   - Create the public repository/remote and verify `.env.local` is absent.
   - Draft the Devpost text, screenshots, and under-3-minute video script.
   - Complete C14/C15/C16.

6. **15:30-17:00 — G3/G4 readiness.**
   - Decide whether to implement the approved design system or document the visual deviation.
   - Run keyboard, 390 px mobile, reduced-motion, and forced-error checks.
   - Run a fresh-clone test (`T14`) after the repo is publishable.
   - Fill the full T1-T14 matrix with no blank rows.

### P2 — Final gate

7. **17:00-18:00 — Re-run final proof.**
   - `npm test`
   - `npm run build`
   - browser closeout and storage/network scan
   - `git diff --check`
   - secret/dist scan
   - freeze the submission candidate only after all P0 items have evidence.

## 7. Submission Checklist

- [x] G1 real-cloud boundary verified.
- [x] G2 local deterministic journey, review, denial, reset verified.
- [x] G2 mocked cloud sender, response validation, and local rehydration verified.
- [x] Full tests pass (102/102).
- [x] Production build passes.
- [x] No secrets in tracked files, source, DOM, or dist.
- [x] G2 UI encoding repaired.
- [ ] Hosted App Check provider/site key.
- [ ] Hosted URL available to judges.
- [ ] Live G2 cloud request with App Check evidence.
- [ ] G2a real `ON_DEVICE` plus offline accuracy.
- [ ] T4 split/zero-width matrix.
- [ ] T6 retry/failure matrix.
- [ ] T9 provenance badges and exportable receipt.
- [ ] Apache-2.0 LICENSE.
- [ ] Public repo/remote with fresh-clone test.
- [ ] Pre-existing-code disclosure.
- [ ] Devpost description and screenshots.
- [ ] Public demo video under 3:00.
- [ ] C14/C15/C16 confirmed.
- [ ] Full T1-T14 matrix completed on hosted and local paths.
- [ ] Final freeze and backup.

## 8. Exact Claims Allowed Today

Allowed:

- G1 is verified with prior real-cloud evidence.
- The G2 local deterministic UI journey is verified.
- The G2 mocked-sender cloud pipeline is verified.
- G2 cloud end-to-end is not tested and remains blocked.
- G2a real Nano is not verified.
- Hosted judging access is not ready.

Not allowed:

- “G2 is complete.”
- “The G2 cloud path passed.”
- “Gemini Nano passed.”
- “The app is ready for judges.”
- “The submission pack is complete.”

## 9. Files Changed in This Closeout

- `test/g2-closeout.test.js` (new).
- `src/main.js` (encoding repair, guard copy, system-instruction disclosure).
- `README.md` (G1/G2/G2a and hosted App Check status).
- `src/local-inference.js` (EOF whitespace cleanup).
- `docs/reports/2026-11-19-final-closeout.md` (this report).

No changes were made to `.env.local`, Firebase Console, App Check enforcement, Firebase rules, deployment state, or git history.
