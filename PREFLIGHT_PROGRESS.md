> **HISTORICAL RECORD - superseded for current status.** Original dated outcomes/instructions below are preserved, not current release authorization. See [current release](docs/RELEASE-STATUS.md). Private reports/footage referenced below are intentionally not distributed and are not installation prerequisites.

# VEIL PROOF preflight progress

Scope: technical readiness only. Full product development remains deferred until ECHO is finished and the user explicitly authorizes it. No ECHO files or other projects are in scope.

## Phase 1 — Environment and baseline

- **Objective:** Record local toolchain, hardware, dependencies, repository state, and baseline test/build results.
- **Actions:** Inspected project files and `git status`; checked Windows, Node/npm, Chrome executable version, CPU/RAM/GPU/disk, Firebase SDK versions; ran `npm test` and `npm run build`.
- **Evidence:** Windows 11 Home build 26200; Node v24.22.1; npm 11.19.1; Chrome 156.0.8078.81; Intel Core i5-13420H, 12 logical processors; 7.7 GiB visible RAM; Intel UHD integrated graphics (reported adapter RAM 2 GiB); C: has 322.1 GiB free. Firebase 13.2.0, `@firebase/ai` 3.0.0, nested Firestore 4.19.1. Initial Git checkpoint `e2e6886`, clean worktree. Tests passed 5/5; production build passed.
- **Status:** PASS for baseline commands and clean checkpoint. Hardware appears below Chrome's published built-in model CPU/RAM requirement when relying on CPU; integrated GPU's reported adapter memory is below the documented discrete-GPU threshold. Playground availability is a separate user-confirmed fact and does not establish app inference.
- **Risks:** OS-reported adapter RAM for integrated graphics may not equal Chrome's effective GPU capability. Chrome profile disk availability and network metering were not independently confirmed.
- **Next:** Current Firebase Hybrid, App Check, privacy, and graph feasibility results are recorded below.

## Phase 2 — Official Firebase Hybrid API and model support

- **Objective:** Verify SDK paths, local-only mode, structured output, source metadata, browser requirements, and cloud model availability against official documentation and installed declarations.
- **Evidence:** Firebase's [Hybrid Web guide](https://firebase.google.com/docs/ai-logic/hybrid/web/get-started) supports SDK v12.5.0+ on Chrome desktop v139+, exposes on-device inference via Chrome Prompt API, and documents single-turn structured text output. The installed Firebase SDK is v13.2.0; its declarations expose `InferenceMode.ONLY_ON_DEVICE`, `initializeDeviceModel()`, and `InferenceSource.ON_DEVICE`. The [structured-output guide](https://firebase.google.com/docs/ai-logic/hybrid/web/generate-structured-output) documents `Schema` response constraints for on-device inference. `gemini-3.8-flash` appears in the current [Firebase model guide](https://firebase.google.com/docs/ai-logic/models).
- **Status:** API/configuration path verified; actual in-app inference not verified.
- **Limitations:** Chrome's official Prompt API requirements list 22 GB free on the Chrome-profile volume and either >4 GB GPU VRAM or 16 GB RAM and 4+ CPU cores. The recorded PC has 7.7 GiB visible RAM and integrated graphics reporting 2 GiB adapter RAM, so it appears below the CPU/GPU thresholds. Chrome profile-volume free space and effective GPU capability were not measured. Chrome's first model download requires network access; the downloaded model can work offline.
- **References:** [Chrome Prompt API](https://developer.chrome.com/docs/ai/prompt-api); [Chrome built-in AI requirements](https://developer.chrome.com/docs/ai/get-started).

## Phase 3 — App Check safety

- **Objective:** Confirm the blocker and select a safe development path without changing Firebase Console settings, enforcement, or exposing a debug token.
- **Evidence:** Existing handoff records the web app as unregistered, no Fraud Defense/reCAPTCHA Enterprise site key configured, and the previous synthetic-only request rejected with HTTP 401 for an invalid App Check token. Official [reCAPTCHA Enterprise setup](https://firebase.google.com/docs/app-check/web/recaptcha-enterprise-provider) requires registering the web app. Official [debug-provider guidance](https://firebase.google.com/docs/app-check/web/debug-provider) requires local debug configuration and registering the token, which grants backend access from an unverified device.
- **Actions:** No App Check debug token was generated, logged, copied, registered, or added to code; no enforcement or console setting was changed. The cloud UI now requires a configured site key and explicit consent; it will not repeat the known-failing request.
- **Status:** BLOCKED pending App Check app registration/provider/site key. No bypass used.

## Phase 4 — Cloud inference

- **Objective:** Verify one consent-gated synthetic cloud request without repeat calls or real data.
- **Evidence:** The earlier approved synthetic-only request reached Firebase AI Logic and returned HTTP 401 because the App Check token was invalid. This mission did not send a second cloud request. The app still uses the official Firebase SDK and supported `gemini-3.8-flash`; cloud sending is currently disabled because the App Check site key is absent.
- **Status:** BLOCKED; no cloud inference PASS.
- **Boundary:** No billing changes, cloud-resource creation, enforcement changes, or real personal data.

## Phase 5 — In-app Firebase on-device path

- **Objective:** Use the official Firebase AI Logic on-device route and require source metadata.
- **Implementation:** The local card constructs a Firebase AI Logic model with `InferenceMode.ONLY_ON_DEVICE`, structured response schema, and `initializeDeviceModel()` after a click. It runs three synthetic extraction passes and only reports local inference PASS if every response explicitly reports `InferenceSource.ON_DEVICE`. No model call is configured to fall back to cloud.
- **Browser evidence:** The app loaded in the integrated browser, which explicitly reported that it was not Google Chrome and disabled the local test. A safe native-Chrome interaction was unavailable; Chrome settings and flags were not changed.
- **Status:** Implementation/build verified; real local inference BLOCKED/UNVERIFIED. User-confirmed Playground behavior remains separate evidence.

## Phase 6 — Synthetic privacy and consent

- **Objective:** Verify redaction, exact outgoing payload, consent, and prevention of accidental raw-data transmission.
- **Evidence:** The fixed synthetic contact test redacts one email and one phone before the cloud payload is constructed. Approval must be the boolean `true`. Automated checks cover raw/base64 identifiers, unredacted or modified payloads, and exact send equality. No real data was used.
- **Status:** PASS for unit-level privacy tests; no cloud send during this phase.

## Phase 7 — Entity/relationship benchmark

- **Objective:** Create a measurable local synthetic extraction benchmark with a decoy edge and repeatability measurement.
- **Evidence:** Ground truth contains seven entities, eight explicit relationships, and an ambiguous co-location decoy. Unit tests verify precision/recall math, the decoy lowers relationship precision, and exact-set agreement over three runs is computed. The UI displays mean precision/recall and stability only after three real ON_DEVICE responses.
- **Status:** Benchmark and tests PASS; model quality remains UNMEASURED until the Chrome model runs.

## Phase 8 — Local rehydration privacy

- **Objective:** Test whether abstract graph payloads exclude identity mappings while allowing local rehydration.
- **Evidence:** Added a local-only pseudonymization helper; tests assert original synthetic names do not appear in the serialized graph payload and that the separate local map restores labels. This helper is not wired to cloud calls.
- **Status:** PASS for isolated unit tests; not an end-to-end privacy certification.

## Phase 9 — Graph library and dependency risk

- **Graph evaluation:** No package was installed. Cytoscape.js is the recommended first prototype for graph-centric styling/selectors/layouts/algorithms; Sigma.js is the scale/WebGL option; vis-network provides quick canvas rendering for a few thousand elements; D3 offers lower-level flexibility with more custom work. This is a docs-based recommendation, not a local performance benchmark.
- **Audit:** `npm audit` found four high findings (`firebase`, Firestore packages, and nested `@grpc/grpc-js`). npm's suggested fix is a major Firebase downgrade to 9.14.0. No automatic fix, downgrade, or dependency change was performed.
- **Status:** Recommendation and warnings documented; dependency selection deferred.

## Phase 10 — Hackathon rules and final verification

- **Rules:** The user supplied the official [#BuildHybridAI 2026 rules URL](https://firebasehybridaihackathon.devpost.com/rules) and reports the page says detailed rules are not yet available. Automated access returned HTTP 403. Eligibility, deliverables, judging criteria, and Firebase/hybrid compliance requirements remain unverified; no assumptions are recorded as requirements.
- **Final checks:** `npm test` passed 11/11 after implementation; `npm run build` passed. `.env.local` is ignored, config values were not printed, and no cloud call was retried.
- **Status:** Tests/build PASS; local and cloud inference remain BLOCKED/UNVERIFIED; rules research BLOCKED.

## Phase 11 — Final blocker follow-up (2026-11-11)

- **App Check documentation update:** Current official [Firebase AI Logic App Check guidance](https://firebase.google.com/docs/ai-logic/app-check) states Firebase AI Logic App Check enforcement is required starting November 2, 2026. For pre-production, it documents the localhost debug provider while keeping enforcement enabled and says production app attestation registration is not required for this debug-only route. The separate [web debug-provider guide](https://firebase.google.com/docs/app-check/web/debug-provider) requires privately registering the generated token. The production route remains registering a web app with the matching reCAPTCHA Enterprise web key; localhost must not be added to a production key's allowed domains.
- **Project configuration:** The last known Firebase Console state remains unregistered App Check app/no reCAPTCHA Enterprise key; no authenticated console state was available for a fresh live check. The prior 401 is not yet resolved. Added localhost-development-only debug provider support, a separate App Check token verification control (no Gemini request), and checks that keep token values out of the page and redact UUID-shaped tokens from error text. The code defaults debug mode off and cannot activate outside Vite development on localhost/127.0.0.1; the ignored local `.env.local` is now opted in and Vite restarted. No token was created or registered.
- **Cloud graph test:** Added an exact fixed synthetic graph payload, strict approval gate, JSON model response schema, exact-edge validator, single-attempt-per-page latch, success/error latency display, and no automatic retries. No cloud request was sent because App Check was not verified and no user-approved request was submitted.
- **Firebase local integration:** Replaced the prior three-run benchmark UI path with one short synthetic Firebase AI Logic call using `InferenceMode.ONLY_ON_DEVICE`; it requires `InferenceSource.ON_DEVICE` and the supplied FOUNDED edge. It is single-attempt-per-page and never falls back to cloud. Google Chrome is installed, but the computer-use interface did not expose a verified local page, so no inference call was made. The user must open `http://127.0.0.1:5173/` in Google Chrome and click **Run one local integration check**.
- **Hackathon rules:** The user supplied the official [#BuildHybridAI 2026 rules URL](https://firebasehybridaihackathon.devpost.com/rules) and reports that detailed rules are not yet available. Automated access remained blocked (HTTP 403). Eligibility, required Firebase AI Logic usage, App Check requirements, submission deliverables, and deadline/time zone are all UNVERIFIED; do not infer requirements.
- **Validation:** Targeted `node --test test/cloud-graph.test.js test/graph-benchmark.test.js` passed 7/7; `npm run build` passed. Earlier 11/11 tests remain prior evidence and were not repeated.
- **Status:** App Check and cloud BLOCKED pending private manual debug-token registration and explicit payload consent. Firebase local integration BLOCKED pending one native Chrome click. Hackathon requirements UNVERIFIED. No billing, cloud settings, enforcement, Chrome flags, dependencies, deploy, or push changed.

## Phase 12 — Final preflight attempt (2026-11-12)

- **Current checkpoint:** Continued from local checkpoint `bf632ff`; no unrelated source changes were present at start.
- **Vite / App Check:** The existing Vite server initially returned HTTP 200 at `http://127.0.0.1:5173/`; when the listener later stopped responding, restarted it and verified HTTP 200 again. The ignored `.env.local` has the localhost-only debug opt-in enabled; values were not printed. The shared browser page showed the graph and App Check button, but it was not native Chrome. Native Google Chrome navigated to `http://localhost:5173/` and displayed the VEIL PROOF page title; the content area stayed blank after a refresh, so no controls were available. App Check was not requested; no debug token was generated or accessed; no Firebase Console registration occurred; no Gemini request was made. **App Check: BLOCKED.**
- **Firebase local integration:** No `InferenceMode.ONLY_ON_DEVICE` request was made because the native Chrome page did not expose app controls. `InferenceSource.ON_DEVICE` and the expected “Mira Vale founded Example Works” relationship were not observed. The earlier Chrome Prompt API Playground success remains separate. **Firebase local: BLOCKED / NOT RUN.**
- **Firebase cloud inference:** No request was made. App Check remains unverified, and the in-page explicit approval gate was not submitted. **Cloud: BLOCKED.**
- **Hackathon rules:** Made one fetch of the official [#BuildHybridAI 2026 rules page](https://firebasehybridaihackathon.devpost.com/rules); it returned HTTP 403. The user reports that the page says detailed rules are not yet available. Eligibility, Firebase AI Logic/App Check requirements, submission deliverables, and deadline remain **UNVERIFIED**. No repeated fetch or assumptions.
- **Automated validation:** `npm test` passed **14/14**. `npm run build` succeeded. `git diff --check` is run for these documentation changes before checkpointing.
- **Dependency audit:** `npm audit` reported **4 high, 0 critical** package entries: `firebase` (direct), `@firebase/firestore`, `@firebase/firestore-compat`, and vulnerable nested `@grpc/grpc-js@1.9.16`; the root `@grpc/grpc-js@1.14.7` is above the affected range. Two underlying advisories affect `@grpc/grpc-js` before 1.13.6: GHSA-m9gg-hp2v-232j (unauthorized certificates treated as authorized in certain auth-context configurations) and GHSA-f596-whhp-79r4 (handler error messages may be transmitted in status messages). Reachability in this browser app is unconfirmed. npm proposes a breaking downgrade to Firebase 9.14.0; no package was changed.
- **Next user action:** In native Chrome, open `http://localhost:5173/`. When page controls are visible, click **Verify App Check (no Gemini request)**. Open DevTools Console with **Ctrl+Shift+J** and copy the generated token directly into Firebase Console → **Security → App Check → Apps → Manage debug tokens**. Never share the token. Then click verification again and report only PASS/FAIL. This step makes no Gemini request.
- **Boundary:** No billing, enforcement settings, cloud resources, dependencies, deployment, push, real personal data, or other project files were changed. The development server remains running because it is needed for manual verification.
