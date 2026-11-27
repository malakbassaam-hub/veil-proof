> **HISTORICAL RECORD - superseded for current status.** Original dated outcomes/instructions below are preserved, not current release authorization. See [current release](RELEASE-STATUS.md). Private reports/footage referenced below are intentionally not distributed and are not installation prerequisites.

> Historical preflight. Superseded current evidence and authorization: November 23 blockers review (private historical record; not distributed). Node G2 200 exists; strict T7 remains BLOCKED. Fresh owner approval is required for any further cloud request. The unused old ceiling is not permission.

# G2/T7 preflight - 2026-11-21

Status: **PREFLIGHT ONLY. NO LIVE G2 OR T7 REQUEST HAS BEEN SENT.** This document defines the exact evidence needed before any owner-approved live operation. It does not authorize a request, deployment, Firebase Console change, or token disclosure.

## Current state

- G2 local deterministic journey: PASS. Exact preview is 1,709 bytes with SHA-256 `8c92324cabd7e0f0bed2089f915cf725e521fc36a3f6765faf356464a0af5e96`.
- G2 live cloud: BLOCKED. No current live request or correlated response evidence.
- T7 negative transport proof: BLOCKED. The prior capture is not accepted as a bound negative control.
- App Check: local initialization exists; hosted provider/judging access is not verified.
- Retained G1 3/3 positive calls and 401 negative control are historical and must not be replayed as G2/T7.

## Exact G2 request under review

- Model route: `gemini-3.5-flash-lite` through Firebase AI Logic, `InferenceMode.ONLY_IN_CLOUD`.
- System instruction: the disclosed VEIL PROOF edge-validation instruction in `src/main.js`.
- User payload: the exact reviewed JSON bytes, including pseudonymous IDs, relationship type, and evidence spans. Original labels and the rehydration map must be absent.
- Response schema: one `{source, relationship, target, explanation}` edge object, validated against the reviewed graph.
- Consent binding: SHA-256 of the exact bytes above. Any byte change invalidates approval.
- App Check: required and verified before the approve control becomes available. Debug tokens are acceptable only where the rules allow; their values must never appear in evidence.

## Preconditions for a live G2 run

- [ ] Owner authorizes one live G2 request and confirms the permitted no-charge service scope.
- [ ] App Check is configured and verified for the exact origin; no debug-token value will be captured.
- [ ] Fresh browser profile/session, synthetic fixture, no unrelated tabs or extensions.
- [ ] Exact preview re-captured from the current runtime; byte count and SHA-256 match the reviewed value.
- [ ] Consent checkbox unchecked at capture start; one approval only.
- [ ] Network capture and screen recording start before approval; capture scope is documented.
- [ ] No automatic retry, no manual second send, no fallback to a mock or another model.
- [ ] A sanitized evidence destination is prepared; raw headers/tokens/env files are excluded.

## Live G2 capture sequence

1. Record browser version, OS, runtime commit, origin, and UTC start time.
2. Reset the app and run the synthetic local journey.
3. Capture the exact outgoing preview, byte count, and SHA-256 before approval.
4. Compare the hash to the reviewed value; abort on mismatch.
5. Record App Check readiness without reading or storing token contents.
6. Check the approval box once and record the consent state.
7. Send exactly one request.
8. Capture request method/URL/model, body byte count/hash, status, response body, and timing. Redact headers and credentials.
9. Validate the returned edge against the reviewed graph; rehydrate locally only after validation.
10. Export the sanitized receipt and correlate it to the capture session.
11. Stop. Do not retry, even on an eligible 429/500/503, without a fresh review and explicit approval.

## G2 acceptance criteria

- Exactly one request is observed.
- Decoded SDK contents[0].parts[0].text bytes match the reviewed payload and SHA-256. Record the complete SDK envelope byte count/hash separately: it also contains system instructions, generation configuration and response schema.
- No original labels or rehydration-map values appear in the request.
- App Check is present/verified for the origin; no token value is retained.
- Response status and body are recorded; the response validates against the reviewed graph.
- Rehydration is local and the audit entry preserves provenance.
- Evidence distinguishes observed request/response facts from SDK-source claims.
- No cloud fallback, automatic retry, or mock result is presented as live.

## T7 negative-control preflight

T7 requires separate owner authorization. It must not replay a positive G1 call.

- [ ] Owner authorizes one T7 negative operation and its exact failure mode.
- [ ] Use a fresh synthetic fixture and a fresh approval bound to its exact bytes.
- [ ] Make App Check deliberately invalid or absent in the authorized test setup only.
- [ ] Capture the correlated request attempt, status, and proof that no model inference succeeded.
- [ ] Confirm no automatic retry and no fallback.
- [ ] Sanitize all tokens, headers, and environment values before retention.
- [ ] Record the result as a negative control, not as a product success.

## Abort conditions

Abort and retain only a blocked-state record if any of the following occurs:

- App Check is missing, unverified, or cannot be evidenced without exposing a token.
- The preview byte count or SHA-256 changes.
- Any original label or rehydration-map value appears in the outgoing payload.
- An unexpected network destination, retry, or fallback occurs.
- The response cannot be validated against the reviewed graph.
- The owner approval scope is ambiguous.

## Evidence handling

- Store only sanitized JSON and screenshots needed to prove the claim.
- Never store raw HARs, authorization headers, App Check tokens, env values, or original labels.
- Record exact-byte SHA-256, byte count, runtime commit, browser/OS, timestamps, and provenance tags.
- Keep failed/aborted attempts; do not overwrite them with a later run.
- Link the final report to this preflight and to the retained evidence files.

## Approval block

- Owner: ____________________
- Date/time (UTC): ____________________
- Authorized operation: [ ] G2 live  [ ] T7 negative  [ ] both
- Permitted service scope: ____________________
- Evidence destination: ____________________
- Stop conditions acknowledged: [ ]

No live operation may start until this block is completed and the owner confirms the exact request scope.

## November 22 bounded authorization and transport correction

The owner explicitly authorized up to three G2 attempts and three T7 negative attempts in the final integration sprint. This supersedes the historical blank approval block for this bounded sprint only. No Console, provider, credentials, billing or enforcement changes are authorized. Reserve attempts privately before transport. Correlate the actual POST request ID, decoded reviewed text and separate SDK-envelope hash; never use the first navigation response. Hosted App Check remains a separate verification gate.
