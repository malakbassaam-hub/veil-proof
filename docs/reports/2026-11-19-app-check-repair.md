# VEIL PROOF — App Check HTTP 403 Repair

**Date:** 2026-11-19
**Repository:** `C:\Users\user\veil-proof`
**Branch:** `qa/nov16-benchmark-diagnostics`
**Scope:** Complete the interrupted Firebase App Check 403 repair and verify a real token exchange.
**Report path:** `docs/reports/2026-11-19-app-check-repair.md`

## Executive Verdict

**PASS for the local development App Check repair.** A real browser reached the Firebase App Check debug-token exchange endpoint and received **HTTP 200** for a **POST** request. The page reported `Verified; token hidden`, the cloud status stayed `NOT RUN`, and no Gemini/generative request was observed. The previous failure was a real **HTTP 403** on `exchangeDebugToken` because the locally generated debug token was not registered for this web app.

No App Check enforcement setting was disabled or changed. No token was deleted. Nothing was deployed or pushed. No Gemini request was sent. No secret appears in source, Git, terminal output preserved here, or this report.

## Project and Web App Identified

| Item | VERIFIED value |
| --- | --- |
| Firebase project | `veil-proof` |
| Project number | `626311653544` |
| Web app display name | `veil-proof-web` |
| Web app ID | `1:626311653544:web:2aff699dd2afd8b48afa9d` |
| App Check exchange endpoint | `https://content-firebaseappcheck.googleapis.com/v1/projects/veil-proof/apps/1:626311653544:web:2aff699dd2afd8b48afa9d:exchangeDebugToken` |

The web app ID matches `VITE_FIREBASE_APP_ID` in the local environment (suffix `8afa9d`). Firebase CLI authentication succeeded before this segment of the repair; `firebase login:list` reported an authorized account, and `firebase projects:list` returned `projects/veil-proof` in `ACTIVE` state with project number `626311653544`.

## Root Cause

**VERIFIED:** Before the repair, the browser attempted `POST ...:exchangeDebugToken` and received **HTTP 403**. The SDK consequently reported `appCheck/fetch-status-error` and the UI showed `BLOCKED`. The debug token being exchanged was the browser-generated, origin-scoped token, which had not been registered for this web app. This is the expected cause of a 403 at the debug-token exchange endpoint.

The earlier diagnosis file `docs/reports/2026-11-18-app-check-403-diagnosis.md` was present but empty (0 bytes). It contained no evidence to reuse.

## Debug Token Lifecycle

- The authenticated Firebase CLI listed two pre-existing registered debug tokens for this web app. They were **not deleted or modified**.
- Those existing token entries were not reused because the CLI listing exposes token-derived resource identifiers in terminal output, which conflicts with the no-exposure requirement.
- A **new development debug token** was generated as a UUID and registered with official Firebase CLI tooling under display name `veil-proof-local-2026-11-19` for the correct web app, using `--no-save-local`.
- The token value was written only to the gitignored local environment file. It was never printed into this report, source code, Git, or a committed file.
- `firebase appcheck:debugtokens:list` confirmed exactly one registration with the new display name. `~/.config/configstore/firebase-appcheck.json` does not exist, confirming `--no-save-local` behavior.

**VERIFIED:** `.env.local` is ignored by Git (`.gitignore:17`). The token is configured under a non-`VITE_` key so the Vite client environment does not expose it.

## Code and Configuration Changes

Only App Check configuration and verification behavior were changed.

### `src/main.js`

- Reads a pinned debug token from a dedicated build-time constant, not from `VITE_*` client env.
- Uses the pinned token when present, otherwise keeps the prior boolean debug behavior.
- `initializeConfiguredAppCheck()` sets `globalThis.FIREBASE_APPCHECK_DEBUG_TOKEN` to the pinned token or `true` as before.
- The **Verify App Check** action now calls `getToken(appCheck, true)` so verification forces a real exchange instead of accepting a cached token.

### `vite.config.js` (new)

- Loads `APPCHECK_DEBUG_TOKEN` only when Vite runs in `serve` (development) mode.
- Defines `__APPCHECK_DEBUG_TOKEN__` as an empty string for production builds.
- This prevents the development debug token from being embedded in `dist/` when `npm run build` is executed with `.env.local` present.

**VERIFIED security check:** after `npm run build` with the token configured locally:

- token occurrences in `dist/`: **0**
- token occurrences in `src/`, `test/`, `docs/`, `scripts/`: **0**
- token occurrences in root project files other than `.env.local`: **0**

### `.env.example`

- Documents `APPCHECK_DEBUG_TOKEN` with no value and explains that it has no `VITE_` prefix on purpose.

### `.env.local` (not committed)

- Holds the registered token privately. Existing Firebase web config values were preserved.
- No token value is reproduced in this report.

## Real Verification Evidence

Verification used a fresh headless Chrome profile (no cached App Check token) against the running Vite development server at `http://localhost:5173`, then clicked the real **Verify App Check (no Gemini request)** button through the Chrome DevTools Protocol.

### Before the fix

| Observation | Result |
| --- | --- |
| Exchange preflight | `OPTIONS` → 200 |
| Exchange request | `POST` → **403** |
| UI App Check state | `Blocked` |
| Error | `appCheck/fetch-status-error ... HTTP status: 403` |
| Gemini requests | none |

### After the fix

| Observation | Result |
| --- | --- |
| Exchange preflight | `OPTIONS` → 200 |
| Exchange request | `POST` → **200** |
| UI App Check state | `Verified; token hidden` |
| UI result | `PASS — Firebase App Check accepted a token... No Gemini request was sent.` |
| Cloud summary | `NOT RUN` |
| Generative/Gemini requests | **0** |

The `POST 200` is the actual token exchange; the `OPTIONS 200` is the CORS preflight. This is a real backend exchange, not a mocked unit test.

### Focused checks after the code changes

| Command | Result |
| --- | --- |
| `npm test` | **92 passed, 0 failed** |
| `npm run build` | **exit 0**, Vite 8.3.7, production bundle generated |
| Production bundle scan for token | **0 matches** |
| Source/docs/scripts scan for token | **0 matches** |
| App Check debug-token list check | **1 registration** with `veil-proof-local-2026-11-19` |

Unit tests are supporting evidence only. The PASS claim rests on the real browser exchange above.

## Safety Compliance

- App Check enforcement was **not** disabled, weakened, or changed.
- No existing debug token was deleted or modified.
- No deployment, hosting release, or Git push was performed.
- No Gemini or Firebase AI Logic model request was sent.
- No unrelated feature was modified.
- The pinned token is not present in source, Git-visible files, `dist/`, this report, or preserved terminal output.

## Remaining Blockers

1. **Hosted/judging App Check provider is still not configured.** The repair uses a development debug token, which is appropriate for localhost but not for a public judging URL. `VITE_FIREBASE_APP_CHECK_RECAPTCHA_ENTERPRISE_SITE_KEY` is currently empty. A registered reCAPTCHA Enterprise web provider and site key are still required for the hosted demo.
2. **Real cloud Gemini success is still unproven.** Per instruction, no Gemini request was sent. App Check now produces a valid token, but a real `generateContent` 200 and repeatability evidence remain outstanding.
3. **App Check enforcement state was not inspected or altered.** The repair proves token issuance/exchange. It does not independently prove backend enforcement; this was deliberately left unchanged.

## Next Action

With explicit approval and no safety-setting changes: run the existing consent-gated single cloud request through the now-working App Check path and record the real HTTP status, response headers, and model output. Separately, provision the reCAPTCHA Enterprise provider/site key for the hosted origin before any judging build.
