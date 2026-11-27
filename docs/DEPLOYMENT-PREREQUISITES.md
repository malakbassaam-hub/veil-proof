# Deployment and live verification prerequisites

Prepared only. No hosting, Console/provider change, credentials, model request or deployment is authorized by this document. The default source demo works without configuration. Stop before accessing external credentials or changing security setup; obtain owner approval for those operations.

## Local judging build

Node.js 24.22.1/npm 11.19.1 are the recorded environment. npm ci; npm test; npm run build. Serve dist over loopback HTTP for local review or an owner-approved HTTPS host later. Do not use file://. This is a static Vite build: serve the existing root paths for /assets and /veil-proof.svg. No server-side upload/API component is added. Do not expose .env, source maps containing private configuration, reports, browser profiles, bundles or proof captures in a hosting root. Only the reviewed dist is a future deployable artifact, not the repository root.

## Existing browser G2 / App Check setup

The optional browser route requires VITE_FIREBASE_API_KEY, VITE_FIREBASE_PROJECT_ID and VITE_FIREBASE_APP_ID for the existing Firebase web app. Do not create credentials or copy values into tracked files/reports. Firebase client configuration identifies the app; it does not replace App Check, consent or service authorization.

Local debug requires an already registered private APPCHECK_DEBUG_TOKEN, localhost/127.0.0.1 and Vite development mode. The code enables debugging only with import.meta.env.DEV, a local origin and VITE_FIREBASE_APPCHECK_DEBUG=true or an existing token. vite.config.js injects the token only during serve. A production npm preview plus an environment debug token does not activate this path. Never add localhost to a production reCAPTCHA Enterprise allowed-domain list or commit a debug token. Token verification itself is external traffic and requires owner authorization under the sprint limits.

Hosted G2 requires a separately approved trusted HTTPS judging origin, matching Firebase project/web app, VITE_FIREBASE_APP_CHECK_RECAPTCHA_ENTERPRISE_SITE_KEY at build time, and that origin/key/provider already registered appropriately. The current Console enforcement/provider state is UNKNOWN; no local key proves neither presence nor absence. Confirm existing service/model access and no billing/configuration prompts before any separately approved call. Initialize App Check before getAI and verify App Check before explicit exact-byte cloud approval.

Current code uses Firebase AI Logic GoogleAIBackend, gemini-3.5-flash-lite and ONLY_IN_CLOUD for the explicit cloud route; the optional Nano route stays ONLY_ON_DEVICE with no silent fallback/download/retry. Do not alter these to make a demo pass. Approvals bind only the reviewed user text; the SDK sends a separately disclosed fixed system instruction/schema. Additional sends require renewed review/approval. Cancellation does not prove server cancellation or zero cost.

A future browser G2 capture needs the exact 1,709-byte SHA-256 review, unchecked initial consent, one consumed approval/one POST, independent correlation, decoded reviewed-text hash distinct from SDK envelope hash, response validation/local rehydration and sanitized receipt. Strict T7 additionally needs observed present-to-absent header removal after successful interception, explicit sanitized App Check rejection text/status and no candidates; intent-only or a local UI rejection is insufficient. Retained Node HTTP 200 and 401/401 do not close these browser/hosted/strict-removal gates. No live driver or standing request authorization is included here.

## Remaining proof gates

Stable Nano repeatability, full independently witnessed OS-offline inference and exact model-version attribution remain unresolved. Latest approved attempt failed inside native prompt after successful availability/create; cleanup abort followed the error. No new diagnostic is justified without a clear new signal and fresh bounded approval. No flags, model installation, firewall/network changes or cloud fallback are prerequisites for the deterministic judging route.


## November 27 owner authorization and current scope

The current owner authorizes a safe release to existing GitHub malakbassaam-hub/veil-proof and existing Firebase project veil-proof on Spark after security/release gates pass. Inspect its authenticated Hosting site; if absent, configure Hosting only in that project, without billing or a new project. This supersedes older approval-pending wording for those bounded operations. Do not deploy until remaining critical requirements are resolved. Hosted App Check requires the correct registered provider/site key/domain; no debug token may enter production output. Publish only the reviewed dist, never the private source root. No new Nano diagnostics or model installation.

Authenticated read-only CLI inspection on November27 confirmed existing default Hosting site veil-proof at https://veil-proof.web.app in the same project. No site/project creation was needed. Local firebase.json points only at reviewed dist; .firebaserc selects the existing project. No deployment occurred. Production web app/Enterprise site-key configuration is still absent from this sanitized checkout; a public default build cannot claim hosted cloud verification.
