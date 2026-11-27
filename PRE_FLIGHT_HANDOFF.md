> **HISTORICAL RECORD - superseded for current status.** Original dated outcomes/instructions below are preserved, not current release authorization. See [current release](docs/RELEASE-STATUS.md). Private reports/footage referenced below are intentionally not distributed and are not installation prerequisites.

# VEIL PROOF final preflight handoff

**Checkpoint:** `bf632ff` is the prior preflight checkpoint. This update records technical preflight evidence only; it does not start full product development. All work remains in this repository.

## Current readiness

- **App Check: BLOCKED pending private debug-token registration.** The localhost debug opt-in is enabled in ignored `.env.local`; Vite is serving `http://127.0.0.1:5173/`, and the page reports that Firebase config is present. Native Chrome reached the VEIL PROOF page title, but its content area was blank and its controls unavailable. No token was generated or accessed; the prior cloud HTTP 401 remains unresolved.
- **Cloud inference: BLOCKED.** No Gemini request was sent. A single abstract synthetic graph request is implemented, requires explicit approval and successful App Check verification, validates its JSON answer against the exact supplied edge, records latency, and will not retry automatically.
- **Firebase local integration: BLOCKED / NOT RUN.** The Firebase AI Logic call uses `InferenceMode.ONLY_ON_DEVICE` and requires `InferenceSource.ON_DEVICE` plus the expected synthetic relationship; there is no cloud fallback. Native Chrome did not expose the app controls, so no inference call was made. Open `http://localhost:5173/` in Google Chrome and use **Run one local integration check** when the controls are visible.
- **Hackathon requirements: UNVERIFIED.** The official rules page reportedly says detailed rules are not yet available; the single automated fetch in this run returned HTTP 403. Eligibility, Firebase AI Logic/App Check requirements, deliverables, and deadline are not confirmed. No requirements are inferred.
- **Privacy: unit-level PASS.** Existing synthetic email/phone redaction tests remain in place. The new cloud test sends only a fixed abstract graph with synthetic IDs, no identity mapping, and no contact-note fields. A strict consent gate rejects unapproved or altered payloads.
- **Automated tests and build: PASS.** `npm test` passed 14/14; `npm run build` succeeded. `git diff --check` is run after this documentation update.

## App Check setup required for one cloud attempt

For this localhost feasibility test, Firebase's official [AI Logic App Check guide](https://firebase.google.com/docs/ai-logic/app-check) permits the debug provider while keeping Firebase AI Logic App Check enforced; it says app attestation registration is not required for this pre-production debug-only use. The standalone [web debug-provider guide](https://firebase.google.com/docs/app-check/web/debug-provider) warns that debug tokens grant access from unverified devices and must remain private.

1. The ignored `.env.local` already has `VITE_FIREBASE_APPCHECK_DEBUG=true`; Vite is running. The app enables this path only in Vite development on `localhost` or `127.0.0.1`.
2. In Google Chrome at `http://localhost:5173/`, when controls are visible, click **Verify App Check (no Gemini request)**. The Firebase SDK logs the generated debug token to that browser's developer console (open with **Ctrl+Shift+J**). Register it privately in Firebase Console → **Security → App Check → Apps → Manage debug tokens**. Never send or paste the token into chat, source code, or shared logs.
3. Click **Verify App Check** again. The page reports only whether the token was accepted; it never renders or copies the token.
4. Review the displayed graph payload and explicitly check its approval box. Click **Send one approved graph request** once. The request result includes latency and the actual response; App Check, authentication, quota, billing, and model errors are not automatically retried.

Do not add `localhost` to a production reCAPTCHA allowlist. For a deployed app, register the web app with the official [reCAPTCHA Enterprise App Check provider](https://firebase.google.com/docs/app-check/web/recaptcha-enterprise-provider) and use the exact corresponding site key. This may incur assessment charges above the no-cost quota; no billing was enabled or changed.

## Local integration action

Use Google Chrome desktop (not the integrated browser) and open `http://localhost:5173/`. Click **Run one local integration check** once. The one short prompt is: “Synthetic only: Mira Vale founded Example Works.” A PASS requires the SDK to report `ON_DEVICE` and return that exact edge. Native Chrome reached the local page title, but the content area stayed blank and no inference call was made. If controls appear but the check reports unsupported/unavailable or an error, do not claim local inference passed; no cloud fallback occurs.

## Security and dependencies

- No debug token or Firebase web config value was exposed, logged by this agent, or added to Git. `.env.local` remains ignored and untracked.
- App Check enforcement was not disabled or weakened. No production attestation or project setting was changed.
- No billing, cloud resources, deployment, or push was performed.
- `npm audit` reports four high-severity affected package entries, zero critical findings. The chain is `firebase@13.2.0` → `@firebase/firestore@4.19.1` / `@firebase/firestore-compat@0.4.17` → nested `@grpc/grpc-js@1.9.16`; the separate top-level `@grpc/grpc-js@1.14.7` is above the affected range. Two underlying advisories affect `@grpc/grpc-js` before 1.13.6: unauthorized certificates can be treated as authorized in certain `getAuthContext` configurations (GHSA-m9gg-hp2v-232j), and handler error messages can be sent in status messages (GHSA-f596-whhp-79r4). Reachability in this browser app is unconfirmed; these transitive findings do not establish an exploitable browser-app path. npm proposes a breaking downgrade to `firebase@9.14.0`; dependencies were not changed without approval.
- No Chrome security flags were changed. The user-confirmed Chrome Playground success is recorded separately from the unverified in-app Firebase integration.

## Hackathon rules status

Official rules URL: [#BuildHybridAI 2026 rules](https://firebasehybridaihackathon.devpost.com/rules). The user reports that detailed rules are not yet available; a single fetch in this run returned HTTP 403. Legal eligibility, whether Firebase AI Logic is mandatory and under what conditions, App Check expectations, submission deliverables, and deadline/time zone remain UNVERIFIED. Do not infer requirements.

## VeilGraph and approved design direction

- Synthetic benchmark from the previous preflight remains available: seven entities, eight explicit relationships, one co-location decoy; precision/recall and repeated-run stability are unit-tested but model quality remains unmeasured until local inference succeeds.
- Graph pseudonymization and local rehydration remain isolated tested helpers, not an end-to-end cloud graph workflow. No graph library was added.
- Preserve the approved future direction: original dark navy dashboard, light document-comparison panels, electric blue and violet accents, custom translucent V/veil logo, with no copied Google branding.
