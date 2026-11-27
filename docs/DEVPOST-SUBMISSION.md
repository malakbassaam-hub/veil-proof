# Devpost Submission Draft

Status: unpublished draft. November 27 local-first completion is verified locally. Owner publication/deployment authorization is conditional on release gates. Public source remains the prior release until this candidate is safely published; exact Nano 4 compliance and full offline inference are unresolved.

## Evidence snapshot

- Final local runtime: **264/264 unit tests**, **62-module production build**, **66/66 production browser checks**.
- Seven-tab workspace: Overview, Living Network, Workbench, Privacy Decision, Evidence & Reports, Verification, Engine Room; separate Workbench/Decision ownership and Back/Forward history.
- G2 local deterministic journey: 7 nodes, 8 grounded edges, exact 1,709-byte payload, local denial/rehydration/reset.
- Resilient local analysis: optional genuine SDK `on_device` selection, plus deterministic fallback only on unavailable/failure/timeout. Fallback is labelled `DETERMINISTIC_LOCAL`, never Gemini Nano, and never authorizes cloud.
- Evidence export: canonical sanitized JSON receipt and a sanitized **three-page PDF** report. PDF export is disabled until an actual privacy decision (such as **Keep local only**) produces a valid evidence receipt; the app never fabricates a report from an empty state. Browser smoke fails if pagination exceeds three pages.
- Workbench graph: all seven node cards render at distinct positions after the `.living-graph` container fix.
- Living Network V3: 20 synthetic entities, 32 source-backed directed relationships.
- G2 live cloud: **CONTROLLED LOCAL BROWSER PASS / HOSTED BLOCKED**; one HTTP 200 with validated/rehydrated result and sanitized receipt. T7 header-removal: **CONTROLLED LOCAL BROWSER PASS / HOSTED BLOCKED**; real 401/UNAUTHENTICATED App Check rejection, not packet or hosted attestation.
- Gemini Nano: **PARTIAL / BLOCKED**; genuine SDK `on_device` results are retained, but full offline proof and exact Nano 4 attribution remain missing. No new Nano generation was attempted in this integration because resources remained below the approved readiness threshold.
- Hosted App Check/judging URL: **BLOCKED / not implemented**. Public source: `8566a84`; final workspace is not pushed.

## Project name

VEIL PROOF

## Tagline

Privacy you can inspect: deterministic local extraction, exact-byte review, and consent-gated cloud inference.

## Short description

VEIL PROOF is a resilient local-first hybrid AI prototype that keeps sensitive labels local, shows the exact bytes it wants to send, and asks for explicit consent before one Firebase AI Logic request. Its local analysis tries an already-available Chrome built-in model, then falls back to the deterministic engine only when that attempt is unavailable, fails, or times out; fallback is never labelled Gemini Nano and never sends to cloud. The current build proves the seven-tab local workflow, the repaired Workbench graph, Living Network V3, the consent boundary, a sanitized JSON/PDF evidence path, the resilient local fallback, a mocked cloud path, and controlled local-browser G2/T7 evidence. Hosted App Check/judging access, full offline Gemini Nano proof and exact model attribution are not yet verified.

## Inspiration

Most hybrid AI demos ask users to trust a status badge. VEIL PROOF starts from a stricter question: can the app show what stays local, what would leave, and why the user should approve it? The project explores a consent boundary that is inspectable rather than implied.

## What it does

1. Takes a fixed synthetic document and performs deterministic local entity and relationship extraction.
2. Validates every graph claim against evidence in the source text.
3. Optionally asks an already-available Chrome built-in model to select one grounded edge. If that bounded local attempt is unavailable, fails, or times out, the deterministic engine selects an edge already present in the reviewed graph. The fallback is labelled `DETERMINISTIC_LOCAL`, not Gemini Nano, and cannot authorize cloud.
4. Replaces original labels with pseudonymous IDs and keeps the rehydration map local.
5. Renders a living relationship network with real grounded edges, keyboard tracing, zoom/pan, local rehydration and an accessible table.
6. Shows the exact outgoing JSON, its SHA-256 hash, and a leak-scanner result.
7. Requires explicit boolean approval bound to the payload hash.
8. Sends one request through Firebase AI Logic only after App Check verification.
9. Validates the returned edge against the reviewed graph and rehydrates it locally.
10. Records a sanitized audit entry with provenance tags and exports a sanitized evidence receipt.
11. Projects the same receipt into a human-readable, sanitized three-page PDF while keeping the JSON canonical. PDF export stays disabled until an actual privacy decision produces a valid evidence receipt; an empty state cannot generate or fabricate a report.

A separate document-review card redacts pasted text locally. Cloud routing for pasted documents is intentionally blocked in this phase. A separate Living Network V3 explorer presents 20 synthetic entities and 32 source-backed relationships without touching consent or cloud state.

## How we built it

- Firebase AI Logic and Firebase App Check for the cloud boundary.
- Vite and vanilla JavaScript for the web interface.
- Deterministic extraction and evidence-backed graph validation.
- SHA-256 payload binding with the Web Cryptography API.
- A consent state machine with expiry, revocation, and strict boolean approval.
- A centralized cloud egress boundary with leak scanning, exact-payload checks, one transmission per approval, and sanitized audit logs. Eligible 429/500/503 failures can offer up to two additional attempts, each requiring a fresh review and explicit approval of identical bytes.
- A bounded local-analysis fallback that only accepts deterministic edges already present in the reviewed graph and records engine attribution separately from Nano.
- Node's built-in test runner for privacy, graph, consent, retry, provenance, fallback, and G2 journey tests.

## Challenges

- Separating deterministic privacy code from model output so the privacy guarantee does not depend on a non-deterministic model.
- Binding consent to exact bytes rather than a description of the payload.
- Preventing silent cloud fallback and preventing a mock or unattributed result from being labeled as SDK-reported evidence.
- Keeping App Check enforced without using a debug token for hosted judging access.
- Designing a failure policy that treats delivery as unknown after a sender error and requires new authorization for each additional transmission.
- Diagnosing a graph-rendering defect where a CSS animation transform overrode SVG coordinates, and adding a browser regression so node positions cannot silently collapse to the origin again.
- Keeping a sanitized PDF within three pages while routing edges around unrelated nodes and preventing label collisions.

## Accomplishments

- G1 real-cloud boundary verified with real HTTP 200 responses and a 401 negative control.
- G2 local deterministic journey verified in a browser: 7 pseudonymous nodes, 8 grounded edges, a 1,709-byte exact payload, local denial, local rehydration, and reset.
- Seven-tab workspace, resilient local fallback and three-page PDF pass 264/264 unit tests, a 62-module production build and 66/66 production browser checks.
- Living Network V3 verified with 20 entities and 32 source-backed directed relationships; the earlier V2 explorer remains separately documented.
- Two genuine Firebase SDK `on_device` diagnostic results retained with randomized fixtures, plus a separate aborted native trial. Full offline proof and exact Nano 4 attribution remain open. No new Nano call was made during this integration.
- Controlled local-browser evidence: one G2 HTTP 200 with validated/rehydrated result and sanitized receipt; one T7 header-removal request with real 401/UNAUTHENTICATED App Check rejection. Hosted provider/packet attestation remains open.
- 200 synthetic documents exercised against raw, case-varied, URL-encoded, Base64, hex, whitespace-split, and zero-width identifier variants.
- A failure matrix for 400/401/403/429/500/503/timeout/network errors, with no automatic retries.
- Provenance-tagged evidence, a sanitized JSON receipt, a three-page PDF, and a 175-second English production package with verified silent UI footage.

## What we learned

- A privacy claim is only credible when the app can show the exact outgoing bytes and the code path that produced them.
- Consent must be a state, not a checkbox. It needs a hash, an expiry, a revocation path, and a failure mode that fails closed.
- The most dangerous failure is not an explicit error. It is a silent fallback that looks successful.
- Honest labels matter more than a polished claim. A deterministic demo must never be presented as Gemini Nano.

## What's next

1. Validate hosted G2 and hosted App Check on an owner-approved HTTPS origin; controlled localhost evidence already exists.
2. Complete independent full offline Nano proof and exact Nano 4 attribution on supported hardware.
3. Register a hosted reCAPTCHA Enterprise App Check provider and publish a judging URL if the owner chooses hosting.
4. Record the 175-second English voiceover, assemble the final video, verify captions/playback, and obtain approval to upload.
5. Update the public repository to the tested candidate, confirm eligibility/registration, and submit on Devpost.

## Built with

Firebase AI Logic, Firebase App Check, Firebase JavaScript SDK, Vite, JavaScript, Web Crypto API, Node.js test runner.

## Try it

Local instructions: see `README.md`. A hosted judging URL is not available yet. The public repository currently exposes the earlier `8566a84` reference; the integrated local-first workspace and its new candidate are not pushed.

## Repository and license

Repository URL: https://github.com/malakbassaam-hub/veil-proof (public, currently `8566a84`; tested candidate pending owner-approved push).

License: Apache-2.0. See `LICENSE`.

Pre-existing-code disclosure: see `docs/DISCLOSURE.md`.

## Demo video script (target: 2:55; detailed storyboard in `demo/PRODUCTION-PACKAGE.md`)

### 0:00-0:15 - Problem

"Hybrid AI apps often hide the moment data leaves the device. VEIL PROOF makes that moment inspectable."

### 0:15-0:45 - Local stage

Show the seven-tab workspace, open **Workbench**, expand **Read the approved synthetic case**, then click **Analyze synthetic case** and trace the grounded graph.

"The local engine is deterministic, not Gemini Nano. It extracts the graph, validates evidence, and replaces every original label with a pseudonym. Every node and relationship stays traceable to the source without changing the outgoing bytes. An optional already-available built-in model can select one edge; if it is unavailable or fails, the deterministic engine completes the same bounded selection and the evidence says so."

### 0:45-1:10 - Exact review

Show the pseudonymized graph, exact outgoing payload, SHA-256 hash, and leak-scanner result.

"This is the exact JSON that would be sent. The original labels and the rehydration map are not in it. The hash binds consent to these bytes."

### 1:10-1:30 - Denial path

Open **Privacy Decision** and click **Keep local only**.

"Denial sends nothing. The graph is rehydrated locally, and no transmission audit entry is created."

### 1:30-2:00 - Evidence and PDF

Open **Evidence & Reports**, download the sanitized JSON receipt, then export the PDF.

"The JSON receipt is canonical. The PDF is a sanitized three-page human-readable projection of the same decision. Export was disabled until the privacy decision created this receipt. Neither file is network attestation, and neither contains original labels or the rehydration map."

### 2:00-2:30 - Living Network

Open **Living Network**; select a relationship and inspect its exact source sentence.

"This separate V3 case contains twenty fictional entities and thirty-two source-backed relationships. Exploring it grants no cloud authorization and does not touch the consent-bound Workbench graph."

### 2:30-2:55 - Limits and close

"VEIL PROOF is a feasibility prototype, not a finished product. The current build proves the local workflow, resilient deterministic fallback, the seven-tab evidence path, the sanitized JSON/PDF export, the consent boundary, and controlled local-browser G2/T7 evidence. Hosted App Check, full offline Nano proof and exact model attribution remain open."

## Submission notes

- Do not claim hosted G2, hosted App Check, full offline G2a Nano, or hosted judging access as PASS. Controlled localhost browser G2/T7 evidence may be described only with that scope.
- Do not show the App Check debug token value.
- Use synthetic data only.
- Keep the video under 3:00; only the first 3 minutes are evaluated. The planned master is 2:55.
- The public repository is still `8566a84`; the integrated local-first source and new candidate are not public until the owner approves a safe, non-force push.
- Re-check the official rules before submitting. Codex successfully fetched them on 2026-11-20, superseding OpenCode's earlier 403 result. Eligibility and registration remain unconfirmed.
