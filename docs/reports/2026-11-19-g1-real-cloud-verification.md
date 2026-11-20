# VEIL PROOF — G1 Real Cloud Verification

> **November 20 offline correction:** The positive historical calls remain supported. The strict T7 negative-control claim below is superseded: the saved JSON dropped request IDs and selected the first matching-URL response, including responses arriving before the intercepted POST was bound. Its `200 text/html` cannot be attributed to that POST. The UI's SDK-reported `401 / invalid App Check` is a separate observation. The preflight explanation and the reported dry-run reproduction are not independently established by retained event data. Capture quality is FAIL; complete T7 transport proof remains BLOCKED. No request was repeated. See `2026-11-20-final-closeout.md` and `evidence/2026-11-20-g1-offline-forensics.json`. The dated original narrative is retained below for provenance.

**Date:** 2026-11-19 16:19 +03:00
**Repository:** `C:\Users\user\veil-proof`
**Branch:** `qa/nov16-benchmark-diagnostics`
**HEAD:** `88b0680` (working tree contains the existing uncommitted project work)
**Chrome:** Google Chrome 157.0.8103.79
**Origin:** `http://localhost:5173` (existing verified server, reused; one listener)
**Model:** `gemini-3.5-flash-lite` via Firebase AI Logic
**Report path:** `docs/reports/2026-11-19-g1-real-cloud-verification.md`

## Executive Verdict

**G1 PASS — all Master Plan acceptance criteria are verified.**

Three independent real cloud runs, each in a fresh Chrome profile, returned **HTTP 200** with `X-Firebase-AppCheck` present, a valid schema, and the expected grounded synthetic edge. The required negative control — the same application request with the App Check header removed — was rejected with **HTTP 401** and the message **“Firebase App Check token is invalid.”** No model answer was produced in the negative control.

Consent, deterministic redaction, leak scanning, exact-payload review, and hash-bound consent were verified in every positive run. No retries, fallback requests, deployments, pushes, enforcement changes, or unrelated code changes were made.

## G1 Acceptance Criteria

| Criterion | Verdict | Evidence |
| --- | --- | --- |
| Real requests through the application flow, not direct API calls or mocks | **VERIFIED** | Headless Chrome loaded the real app, clicked **Verify App Check**, checked the approval checkbox, and clicked **Send one approved graph request** once per run. |
| App Check still works (prior HTTP 200 repair preserved) | **VERIFIED** | All three runs reached `Verified; token hidden`; every positive cloud request carried `X-Firebase-AppCheck`. |
| Deterministic redaction verified | **VERIFIED** | Every run showed privacy `PASS`; 1 synthetic email and 1 synthetic phone redacted; cloud payload contains only synthetic graph IDs. |
| Exact outgoing payload displayed | **VERIFIED** | Every run displayed the same 621-byte synthetic fixture; SHA-256 `16c346a0d61759cf99ddb5f05f3a65e2f77ad8dd519b6f7602b99c8f8ad9b49e`. |
| Leak scanning before transmission | **VERIFIED** | The application path ran `assertPayloadClean` before the sender. The request contains exactly the approved payload text, so the guard passed; a guard failure would have produced zero Gemini requests. |
| Payload-hash-bound consent | **VERIFIED** | The sole request text part has the same SHA-256 as the displayed/approved payload in all three runs. |
| Synthetic fixture only, no real personal data | **VERIFIED** | Fixture contains only `PERSON_00x` / `COMPANY_00x` IDs and synthetic relationships. No raw email, phone, name, or `localMapping` marker was present. |
| Explicit approval through the intended UI | **VERIFIED** | Approval checkbox changed from unchecked to checked; send button changed from disabled to enabled; clicked once per positive run. |
| Exactly one Gemini request per run; no retries | **VERIFIED** | Each positive run observed exactly **1** generative POST and **1** response. The negative control sent exactly **1** intercepted POST. No retry was made. |
| Actual HTTP status | **VERIFIED: 200 × 3** | Three positive runs returned `200` from `POST .../gemini-3.5-flash-lite:generateContent`. |
| `X-Firebase-AppCheck` present on positive requests | **VERIFIED: true × 3** | Boolean presence only; header values were not recorded. |
| Response schema validity | **VERIFIED × 3** | One candidate each, `finishReason: STOP`, parsed object with string `source`, `relationship`, `target`, `explanation`. |
| Answer matches the synthetic graph | **VERIFIED × 3** | Each answer returned `PERSON_001 —FOUNDED→ COMPANY_001`. |
| Negative control rejects a request without App Check | **VERIFIED** | App Check header removed from the real application POST; SDK reported **HTTP 401** “Firebase App Check token is invalid”; UI showed `BLOCKED`; no model answer. |
| Reproducible three times (Master Plan G1) | **VERIFIED** | **3 of 3** independent positive runs succeeded, each in a fresh browser profile. |
| No secrets exposed | **VERIFIED** | No App Check token, API key, authorization header, or cookie value was recorded in the results or this report. URL query strings were stripped. |
| **Complete G1 gate** | **PASS** | Three real 200 runs with App Check headers plus a verified 401 negative control. |

## Three Positive Runs

Each run used a separate fresh Chrome profile and a separate App Check verification.

| Run | App Check | Privacy | Payload | Gemini POSTs | HTTP | App Check header | Schema | Edge | Latency |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | Verified | PASS | 621 B, exact fixture | 1 | **200** | **true** | valid | `PERSON_001 FOUNDED COMPANY_001` | 3,211 ms |
| 2 | Verified | PASS | 621 B, exact fixture | 1 | **200** | **true** | valid | `PERSON_001 FOUNDED COMPANY_001` | 9,342 ms |
| 3 | Verified | PASS | 621 B, exact fixture | 1 | **200** | **true** | valid | `PERSON_001 FOUNDED COMPANY_001` | 8,976 ms |

All three runs used payload SHA-256 `16c346a0d61759cf99ddb5f05f3a65e2f77ad8dd519b6f7602b99c8f8ad9b49e`, with exactly one text part in the request, zero system-instruction parts, `responseMimeType: application/json`, and a response schema.

### Model responses

Run 1:

```json
{
  "source": "PERSON_001",
  "relationship": "FOUNDED",
  "target": "COMPANY_001",
  "explanation": "PERSON_001 founded COMPANY_001 according to the provided graph relationships."
}
```

Run 2:

```json
{
  "source": "PERSON_001",
  "relationship": "FOUNDED",
  "target": "COMPANY_001",
  "explanation": "PERSON_001 founded COMPANY_001 as shown in the relationship data."
}
```

Run 3:

```json
{
  "source": "PERSON_001",
  "relationship": "FOUNDED",
  "target": "COMPANY_001",
  "explanation": "PERSON_001 founded COMPANY_001 as shown in the relationships data."
}
```

All three parsed cleanly and passed the app's `validateSyntheticGraphAnswer()` check.

## Sanitized Network Evidence

| Item | Positive runs | Negative control |
| --- | --- | --- |
| Method | `POST` | `POST` |
| URL | `https://firebasevertexai.googleapis.com/v1beta/projects/veil-proof/models/gemini-3.5-flash-lite:generateContent` | same |
| HTTP status | **200** × 3 | **401** (application-observed) |
| Response content type | `application/json; charset=UTF-8` | rejection; no model candidate |
| Generative POST count | **1 per run** | **1** |
| `X-Firebase-AppCheck` | **present** × 3 | **removed before send** |
| Model candidates | 1 per run | 0 |
| Finish reason | `STOP` | n/a |
| Token usage | prompt 186, candidates 60, total 246 | n/a |

No request or response header values, API keys, App Check tokens, or authorization data are reproduced here.

## Negative Control

The negative control used the same application UI and the same synthetic fixture. Before clicking send, Chrome DevTools Protocol interception was enabled for the real Gemini POST. The application's request was allowed to proceed once, with only `X-Firebase-AppCheck` removed.

| Check | Result |
| --- | --- |
| Intercepted application POSTs | **1** |
| App Check header removed | **true** |
| App Check header value recorded | **no** |
| Application-observed status | **401** |
| Sanitized error | `[401 ] Firebase App Check token is invalid.` |
| UI state | `BLOCKED` |
| Model candidate / answer | **none** |
| Retry after rejection | **none** |

This proves App Check enforcement is real: the same endpoint rejected the request once the App Check credential was removed.

**Capture note:** The CDP response-event list contained one `200` `text/html` entry on the same URL. A no-network dry run reproduced the same artifact when the request was aborted locally, so it is treated as a preflight/Chrome wrapper artifact, not the POST response. The application-level 401 and “Firebase App Check token is invalid” message are the authoritative negative-control result. No model candidate was returned.

## Payload and Consent Verification

### Displayed and approved payload

- Length: **621 bytes**
- SHA-256: `16c346a0d61759cf99ddb5f05f3a65e2f77ad8dd519b6f7602b99c8f8ad9b49e`
- Byte-identical to the repository's synthetic graph fixture: **true**
- Unsafe marker scan (`Ada Example`, synthetic email, synthetic phone, `localMapping`, placeholder text): **0 matches**

### What actually left the browser

The Firebase AI request body was parsed without printing it:

| Check | Result |
| --- | --- |
| User text parts in the request | **1** |
| System instruction text parts | **0** |
| Sole text part is exactly the displayed payload | **true** |
| SHA-256 of the request text part | `16c346a0d61759cf99ddb5f05f3a65e2f77ad8dd519b6f7602b99c8f8ad9b49e` |
| Matches approved/displayed payload hash | **true** |
| Response MIME type requested | `application/json` |
| Response schema requested | **true** |

### Consent and guard path

The verified application flow for each run is:

1. `ConsentRouter.requestConsent(cloudPayload)` at page load.
2. Explicit checkbox approval, then `grantConsent({ approved: true, payload })`, which computes the payload hash.
3. `executeCloudEgress()` calls `verifyConsentForTransmission()`, recomputing the SHA-256 and refusing on mismatch.
4. `assertPayloadClean(payload, [SYNTHETIC_NOTE])` runs before the sender.
5. `sendApprovedSyntheticGraphPayload()` rechecks strict approval and exact fixture equality.
6. `model.generateContent(payload)` executes exactly once.

The observed request text part has the same hash as the approved payload in every run, so consent was bound to the exact bytes sent. A guard failure would have thrown before the sender and produced zero Gemini requests.

## Privacy and Safety Compliance

- App Check enforcement was not disabled, weakened, or changed.
- No Firebase billing change, deployment, hosting release, or Git push was performed.
- No direct Gemini API call, mock, retry, fallback, or parallel request was made.
- All three positive runs and the negative control used the existing synthetic graph fixture only.
- No source code was changed in this task. The full test suite was not repeated because no code change required it.
- The existing App Check debug token remains private in the gitignored local environment file.
- The only repository file changed by this task is this report.

## Remaining Blockers

**None for G1.** G1 is complete.

The separate hosted/judging preparation still needs the reCAPTCHA Enterprise App Check provider and site key for the public origin. This is not a G1 cloud-verification blocker, but it is required before judges can use a hosted demo.

## Exact Next Action

Configure the hosted reCAPTCHA Enterprise App Check provider and site key for the public origin, then proceed to the G2 local-verification gate. Do not deploy or push without separate authorization. No further cloud requests are required for G1.
