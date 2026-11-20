> Publication review snapshot: see [PUBLICATION-CANDIDATE.md](PUBLICATION-CANDIDATE.md). Unknown-rights assets and original Git history are excluded; the private original and accurate chronology remain preserved. Publication is authorized subject to safety gates; the public URL must be independently verified before success is claimed.

# VEIL PROOF

VEIL PROOF is a privacy-first hybrid AI feasibility prototype for the #BuildHybridAI 2026 hackathon. It demonstrates a deterministic local graph workflow, exact-byte human review, explicit consent, a single consent-gated Firebase AI Logic cloud call, response validation, and local rehydration.

This repository is **not submission-ready**. The local deterministic G2 journey, mocked cloud pipeline, and G1 real-cloud boundary are verified. Live G2 cloud end-to-end, real Gemini Nano on-device inference, hosted App Check, a demo video, and Devpost registration remain open or blocked. GitHub source publication is tracked separately from these product gates. See `docs/VERIFICATION.md` and `docs/SUBMISSION-CHECKLIST.md`.

Rights and distribution scope: [RIGHTS-REVIEW.md](docs/RIGHTS-REVIEW.md). Project-owned contributions use Apache-2.0; retained Vite scaffold portions and dependencies keep their upstream licenses.

## Current status

| Area | Status | Evidence |
|---|---|---|
| G1 Firebase AI Logic cloud boundary | POSITIVE CALLS VERIFIED; T7 BLOCKED | Prior 3/3 positive report retained. Offline audit found a first-response capture bug and dropped request IDs in the negative harness: its 200 is unbound; UI reports SDK 401. Complete transport proof remains missing. No calls repeated. |
| G2 local deterministic journey | VERIFIED PASS | Browser reaches review with 7 pseudonymous nodes, 8 edges, a 1,709-byte exact payload, local denial, local rehydration, and reset. |
| G2 mocked cloud sender | VERIFIED PASS | The sender receives the exact reviewed payload once; response validation, local rehydration, and sanitized audit pass. |
| G2 live cloud end-to-end | BLOCKED | No live G2 request has been sent. No PASS is claimed. |
| G2a real Gemini Nano | BLOCKED | No SDK-reported `ON_DEVICE` result and no offline accuracy run on this host. The deterministic path is not Nano. |
| Hosted judging access | BLOCKED | No hosted URL and no reCAPTCHA Enterprise App Check provider/site key. |
| Submission pack | INCOMPLETE | License and disclosure are now present; source publication is tracked separately; video, final Devpost text, and user eligibility/registration confirmation remain open. |

## What the app does

1. Shows a fixed synthetic graph document. No user documents are uploaded to a server.
2. Runs deterministic local extraction and validates the graph against evidence in the source text.
3. Replaces original labels with pseudonymous IDs and keeps the rehydration map in memory only.
4. Shows the exact outgoing JSON bytes, their SHA-256 hash, and a leak-scanner result.
5. Requires an explicit boolean approval bound to that exact payload hash.
6. Sends one request to Firebase AI Logic only after App Check is verified.
7. Validates the returned edge through the journey controller, rehydrates locally, and records a sanitized audit entry with provenance tags.
8. Allows a sanitized evidence receipt to be downloaded. Original labels, payload bytes, and the rehydration map are not exported.

The Dark Shell + Light Document workspace includes desktop/mobile navigation, a state-derived workbench stepper, a keyboard-accessible directed graph and table, a provenance-tagged evidence panel, local state history, verification guidance and disclosure. Statuses reflect observed app/SDK state; they do not certify live G2 or Nano.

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

Firebase AI Logic requires App Check. The app never bypasses enforcement.

- Local development: set `VITE_FIREBASE_APPCHECK_DEBUG=true`, start Vite, and click **Verify App Check (no Gemini request)**. Register the SDK-printed debug token privately in Firebase Console.
- Hosted deployment: register a reCAPTCHA Enterprise web provider for the hosted origin and set `VITE_FIREBASE_APP_CHECK_RECAPTCHA_ENTERPRISE_SITE_KEY`.
- The page reports only whether a token was accepted. It never displays the token value.

### Run the G2 journey

Click **Run local deterministic journey**, inspect the pseudonymized graph and exact outgoing payload, then either:

- **Keep local only** to deny consent and rehydrate locally, or
- check the approval box and **Send one approved request** after App Check is verified.

The approve button stays disabled until App Check is verified and the exact payload is approved.

## How Firebase AI Logic is used

`src/main.js` imports `getAI`, `GoogleAIBackend`, `getGenerativeModel`, `InferenceMode`, `InferenceSource` and `Schema` from `firebase/ai`. `getConfiguredAI()` initializes App Check before creating the cached AI service through `src/firebase-ai.js`.

- Local integration: `getGenerativeModel(ai, { mode: InferenceMode.ONLY_ON_DEVICE, onDeviceParams: ... })`, a user-clicked `initializeDeviceModel(progress)`, then `generateContent(LOCAL_PROMPT)`. A local result needs `result.response.inferenceSource === InferenceSource.ON_DEVICE`. Offline proof remains outstanding.
- G2 cloud: `getGenerativeModel(ai, { mode: InferenceMode.ONLY_IN_CLOUD, inCloudParams: { model, systemInstruction, generationConfig } })`. The single-use boundary invokes `createG2CloudSender()` with the exact reviewed string. `generateContent()` returns `{ response }`; text is read from `result.response.text()`.
- G1 retains its previously verified legacy cloud model configuration and synthetic fixture. It was not called again during recovery.
- The G2 model system instruction and response schema are fixed application code, additional to the reviewed graph text. Inspect the full SDK request envelope in DevTools during an owner-approved live run. The hash covers the reviewed text part, not the whole HTTP envelope.
- `scripts/local-benchmark.js` is a separate, click-only `ONLY_ON_DEVICE` diagnostic. `PREFER_ON_DEVICE` automatic cloud fallback is never used. Remote Config is not implemented.

## Privacy and network behavior

- The G2 local engine is labeled `DETERMINISTIC / DEMO-SYNTHETIC`. It is not Gemini Nano.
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

On Windows with a restricted PowerShell script policy, use `npm.cmd` for these commands. The November 20 final closeout passes 145/145 unit tests, including offline capture-correlation and publication-policy checks. Sprint 2's 32/32 browser checks remain separate prior evidence; its harness blocks every external request before sending. Start Vite, then run `npm.cmd run test:browser -- http://127.0.0.1:5173`. Set `CHROME_PATH` if Chrome is installed elsewhere. This harness tests local flows; it never verifies live Firebase or Nano.

Known-identifier scanning is not a proof of anonymity. Unknown free-text secrets and unseen encodings may escape deterministic rules. Originals live in page memory and explicit local graph/document views; the exported evidence receipt excludes their content. No document data is persisted by app code.

## Documentation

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

- No live G2 cloud request has been made.
- No retained current Nano proof meets G2a. Older QA notes report `on_device` observations, but their per-run artifact and offline/internal-state evidence are missing. The latest recorded ten Nano attempts failed before scoring.
- The deterministic local path is a demo, not an on-device model.
- No hosted judging URL or production App Check provider exists yet.
- Source publication does not supply a demo video or Devpost project; those remain incomplete.
- The [official rules](https://firebasehybridaihackathon.devpost.com/rules) and [overview](https://firebasehybridaihackathon.devpost.com/) were successfully checked during Codex recovery on November 20. This supersedes the earlier OpenCode 403 result; re-check before submitting.
- Eligibility, age of majority, employer consent, platform selection, and Devpost registration require the submitter's confirmation.

## Official rules and submission-period note

The project's Master Plan records the submission period boundary as 2026-11-11 at 1:30 PM Pacific Time. The pre-existing and competition-period work is disclosed in `docs/DISCLOSURE.md`. Re-check the official rules before submitting; do not rely on cached rule text.

## Pre-existing code vs built during the Submission Period

The scaffold, initial privacy helper, graph fixture/scoring, and cloud-graph helper predate the period. Consent, the guarded egress boundary, evidence-backed graph preparation, deterministic demo, G2 journey/UI, response validation, provenance and recovery repairs are later work. Preserve all Git history. `docs/DISCLOSURE.md` distinguishes the November 11 pre-period planning commits from the November 12 documentation update and records uncertain asset rights.

## License

Apache License 2.0. See `LICENSE`. Third-party components retain their own licenses; see `docs/DISCLOSURE.md`.
