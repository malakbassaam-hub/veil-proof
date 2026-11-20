# Devpost Submission Draft

Status: draft. Do not publish until the claims match the final evidence.

## Project name

VEIL PROOF

## Tagline

Privacy you can inspect: deterministic local extraction, exact-byte review, and consent-gated cloud inference.

## Short description

VEIL PROOF is a hybrid AI prototype that keeps sensitive labels local, shows the exact bytes it wants to send, and asks for explicit consent before one Firebase AI Logic request. The current build proves the local graph workflow, the consent boundary, a mocked cloud path, and a previously verified G1 real-cloud boundary. Live G2 cloud, real Gemini Nano on-device inference, and hosted judging access are not yet verified.

## Inspiration

Most hybrid AI demos ask users to trust a status badge. VEIL PROOF starts from a stricter question: can the app show what stays local, what would leave, and why the user should approve it? The project explores a consent boundary that is inspectable rather than implied.

## What it does

1. Takes a fixed synthetic document and performs deterministic local entity and relationship extraction.
2. Validates every graph claim against evidence in the source text.
3. Replaces original labels with pseudonymous IDs and keeps the rehydration map local.
4. Shows the exact outgoing JSON, its SHA-256 hash, and a leak-scanner result.
5. Requires explicit boolean approval bound to the payload hash.
6. Sends one request through Firebase AI Logic only after App Check verification.
7. Validates the returned edge against the reviewed graph and rehydrates it locally.
8. Records a sanitized audit entry with provenance tags and exports a sanitized evidence receipt.

A separate document-review card redacts pasted text locally. Cloud routing for pasted documents is intentionally blocked in this phase.

## How we built it

- Firebase AI Logic and Firebase App Check for the cloud boundary.
- Vite and vanilla JavaScript for the web interface.
- Deterministic extraction and evidence-backed graph validation.
- SHA-256 payload binding with the Web Cryptography API.
- A consent state machine with expiry, revocation, and strict boolean approval.
- A centralized cloud egress boundary with leak scanning, exact-payload checks, one transmission per approval, and sanitized audit logs. Eligible 429/500/503 failures can offer up to two additional attempts, each requiring a fresh review and explicit approval of identical bytes.
- Node's built-in test runner for privacy, graph, consent, retry, provenance, and G2 journey tests.

## Challenges

- Separating deterministic privacy code from model output so the privacy guarantee does not depend on a non-deterministic model.
- Binding consent to exact bytes rather than a description of the payload.
- Preventing silent cloud fallback and preventing a mock or unattributed result from being labeled as SDK-reported evidence.
- Keeping App Check enforced without using a debug token for hosted judging access.
- Designing a failure policy that treats delivery as unknown after a sender error and requires new authorization for each additional transmission.

## Accomplishments

- G1 real-cloud boundary verified with real HTTP 200 responses and a 401 negative control.
- G2 local deterministic journey verified in a browser: 7 pseudonymous nodes, 8 edges, a 1,709-byte exact payload, local denial, local rehydration, and reset.
- G2 mocked cloud pipeline verified: exact reviewed payload, response validation, local rehydration, and sanitized audit.
- 200 synthetic documents exercised against raw, case-varied, URL-encoded, Base64, hex, whitespace-split, and zero-width identifier variants.
- A failure matrix for 400/401/403/429/500/503/timeout/network errors, with no automatic retries.
- Provenance-tagged evidence and a sanitized receipt export.

## What we learned

- A privacy claim is only credible when the app can show the exact outgoing bytes and the code path that produced them.
- Consent must be a state, not a checkbox. It needs a hash, an expiry, a revocation path, and a failure mode that fails closed.
- The most dangerous failure is not an explicit error. It is a silent fallback that looks successful.
- Honest labels matter more than a polished claim. A deterministic demo must never be presented as Gemini Nano.

## What's next

1. Complete a live G2 cloud request with App Check evidence and record the validated response.
2. Run real Gemini Nano `ON_DEVICE` inference and an offline accuracy test on supported hardware.
3. Register a hosted reCAPTCHA Enterprise App Check provider and publish a judging URL.
4. Add the full visual design system, keyboard checks, mobile checks, and reduced-motion checks.
5. Publish the repository, record the demo video, and finish the submission.

## Built with

Firebase AI Logic, Firebase App Check, Firebase JavaScript SDK, Vite, JavaScript, Web Crypto API, Node.js test runner.

## Try it

Local instructions: see `README.md`. A hosted judging URL is not available yet.

## Repository and license

Repository URL: not published yet.

License: Apache-2.0. See `LICENSE`.

Pre-existing-code disclosure: see `docs/DISCLOSURE.md`.

## Demo video script (target: 2:40)

### 0:00-0:15 - Problem

"Hybrid AI apps often hide the moment data leaves the device. VEIL PROOF makes that moment inspectable."

### 0:15-0:35 - Local stage

Show the fixed synthetic document and click **Run local deterministic journey**.

"The local engine is deterministic, not Gemini Nano. It extracts the graph, validates evidence, and replaces every original label with a pseudonym."

### 0:35-1:05 - Exact review

Show the pseudonymized graph, exact outgoing payload, SHA-256 hash, and leak-scanner result.

"This is the exact JSON that would be sent. The original labels and the rehydration map are not in it. The hash binds consent to these bytes."

### 1:05-1:25 - Denial path

Click **Keep local only**.

"Denial sends nothing. The graph is rehydrated locally, and no transmission audit entry is created."

### 1:25-2:05 - Consent and cloud boundary

Run the journey again, verify App Check, approve the exact payload, and send one request. If a live G2 cloud result is not available, stop and show the mocked test evidence instead of claiming a live pass.

"Only after App Check and explicit approval does one request cross the boundary. The response must match the reviewed graph, and the evidence is tagged with its actual provenance."

### 2:05-2:25 - Failure policy

Show the retry tests or the sanitized failure receipt.

"A failed sender may already have transmitted. Nothing retries automatically. Only 429, 500, and 503 can offer another attempt, at most twice, and each needs a new explicit approval of the same bytes."

### 2:25-2:40 - Close

"VEIL PROOF is a feasibility prototype, not a finished product. The current build proves the local workflow and the consent boundary. The next step is live G2 cloud evidence, real Nano evidence, and hosted App Check."

## Submission notes

- Do not claim G2 live cloud, G2a Nano, or hosted judging access as PASS.
- Do not show the App Check debug token value.
- Use synthetic data only.
- Keep the video under 3:00; only the first 3 minutes are evaluated.
- Re-check the official rules before submitting. Codex successfully fetched them on 2026-11-20, superseding OpenCode's earlier 403 result. Eligibility and registration remain unconfirmed.
