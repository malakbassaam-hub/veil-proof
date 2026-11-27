# Deployment and reproduction

**Already live:** https://veil-proof.web.app, existing Firebase project/site veil-proof, owner-confirmed no-billing Spark plan. Hosted Enterprise token200 and one G2 request200 passed November 27. [Release record](RELEASE-STATUS.md). Documentation-only updates do not require redeployment.

## Local product

Node 22.12+ (24 LTS recommended); npm ci; npm run build; npm run preview -- --host 127.0.0.1 --port 4173 --strictPort. Use http://127.0.0.1:4173, not file://. Deterministic journey needs no environment file.

## Authorized hosted cloud setup

Supply matching VITE_FIREBASE_API_KEY, VITE_FIREBASE_PROJECT_ID, VITE_FIREBASE_APP_ID and VITE_FIREBASE_APP_CHECK_RECAPTCHA_ENTERPRISE_SITE_KEY at build time. Optional auth domain is documented in [root environment example](../.env.example). No production configuration file/debug token is distributed. Public identifiers do not replace consent, App Check or service authorization.

Enterprise SCORE provider/key must match the web app/project and allow the HTTPS domain. Existing production was verified for veil-proof.web.app; the previously approved allowed-domain additions were veil-proof.web.app and veil-proof.firebaseapp.com. API/model availability, Spark quota and account permissions are external prerequisites. Never enable billing, create credentials or change enforcement to make tests pass.

App Check initializes before getAI. Explicit verification contacts providers; token values remain hidden. Use normal interactive Chrome: earlier headless403 did not reproduce in this mode, but private scoring cause is unproven. Never spoof identity or lower security thresholds.

Local debug requires Vite development mode/loopback, authorized privately registered debug token and VITE_FIREBASE_APPCHECK_DEBUG=true. Token injection is serve-only; npm preview is not debug attestation. Never commit tokens or add localhost to production domains.

## Safe publication

Deploy only reviewed dist, not repository root/.env/private reports/bundles/profiles/traces. Existing build emits license/notice texts. The checkout includes firebase.json and .firebaserc for the existing site/project. The current release used an external audited deployment config pointing to the reviewed production artifacts. Neither file authenticates the CLI; an authorized Firebase account is required. Do not create another project or enable billing.

Preserve public history with normal fast-forward push. Runtime updates require build/security review/affected browser checks and served hashes; documentation-only commits do not. No automatic deployment pipeline is claimed.

Cloud uses ONLY_IN_CLOUD/gemini-3.5-flash-lite; local ONLY_ON_DEVICE cannot silently fall back. Approved1709-byte text is inside an additional fixed SDK/system/schema envelope. Each further send needs new approval; cancellation cannot prove server cancellation or zero delivery.

Strict T7 needs observed post-interception header absence, correlated actual service rejection and no generated candidates. November 26 localhost removal401 is retained; hosted negative NOT TESTED. A local UI rejection/old unbound capture is insufficient.

No model request, download, flags, account/billing/security change is authorized by this guide. Nano4/full OS-offline remain unverified independently of product publication.
