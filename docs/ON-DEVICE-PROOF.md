> Historical genuine proof; exact model/offline limits remain. Do not start new diagnostics as part of this audit.

# Product on-device proof — 2026-11-22

Historical runtime source: `4db76fe67cceed48b2180e5e2e819514cfa83af9`. Subsequently integrated into the public product; this record describes November 22 capture, not a new generation. [Current release](RELEASE-STATUS.md).

## What is proven

The actual workbench completed two independent generations through Firebase 13.2.0 / @firebase/ai 3.0.0 in ONLY_ON_DEVICE mode. Original native `LanguageModel.create()` and `session.prompt()` calls were observed through pass-through wrappers, without substituting outputs. Both SDK responses reported `on_device`; both native output hashes matched the SDK output hashes. Separate model instances, UUIDs, prompt hashes and output hashes are retained.

Both generated `PERSON_001 → FOUNDED → COMPANY_001`, validated against the actual reviewed graph. Local rehydration and the matching graph inspector selection completed. The reviewed graph was 1,709 UTF-8 bytes with SHA-256 `8c92324cabd7e0f0bed2089f915cf725e521fc36a3f6765faf356464a0af5e96`. Prompt hashes are separate because instructions and a per-attempt UUID surround the graph.

Evidence: actual product proof (private historical record; not distributed). Cold/warm application latencies: 75,454 / 16,041 ms. A preceding attempt hit the configured 60-second deadline and was aborted; its failure is retained (private historical record; not distributed). The product limit is now 180 seconds. No failed generation is automatically retried.

The evidence captures all 30 runtime source-file SHA-256 hashes. Its `baseCommit` is the pre-commit ancestor `fbcba68`, not a claim that the implementation already existed there. The tested working source was subsequently committed as `4db76fe`. A fresh clone of that commit independently passed install, 181 unit tests and production build.

## What is not proven

- Successful product runs had page `connect-src 'none'`, a failed connection canary, and zero cloud sender attempts. `navigator.onLine` was true. This establishes page-level isolation, not disconnected OS/browser-component transport.
- Full offline model operation remains pending. Temporary test-tab network emulation is also narrower than disconnecting every OS/browser transport. Do not promote either to all-interface offline proof.
- The observed SDK response keys contain no `modelVersion`; the current integration has no session-bound exact-model identity. `on_device` cannot establish Nano 4. Product receipts therefore say `modelVersion: UNVERIFIED` and `offlineProof: NOT_ESTABLISHED`.
- SDK/native observations and local hashes are app-generated evidence, not cryptographic hardware attestation. Unit mocks and readiness simulations are separately labeled.
- November 22 capture performed no cloud inference. Later hosted G2/App Check200 and local negative T7 are separate [verification](VERIFICATION.md) evidence.

A separate read-only check of persistent storage on the actual successful inference origin found zero localStorage entries and one IndexedDB record containing only Firebase heartbeat metadata. No unexpected or graph-shaped records were found. Storage evidence (private historical record; not distributed). This is not an inspection of the earlier tab's sessionStorage or native model memory; do not claim that the SDK writes no storage.

## Run the product

1. Install with `npm ci` (Windows: `npm.cmd ci`); start `npm run dev`.
2. In existing Chrome with its model already available, click **Analyze synthetic case** and review the graph.
3. Click **Run local analysis**. This clears cloud approval and makes one bounded local attempt; the current product may complete with an explicitly attributed deterministic fallback, which is not genuine inference proof. Cancel is available; unavailable/download-required states never initialize the model.
4. Inspect SDK source, validation, prompt/review hashes and provenance. **Explore this relationship** selects the actual validated edge. Download the sanitized evidence receipt if needed.
5. A new local attempt requires **Start a new journey**. A separate cloud attempt always requires its own exact-byte approval and App Check verification.

Do not enable flags, switch/configure profiles, download models or send cloud requests as part of reproduction without the owner's authorization.

## Verify retained evidence without generation

From the PRIVATE captured workspace only (input is intentionally not distributed):

```powershell
node scripts/verify-product-proof.mjs docs/reports/evidence/2026-11-22-product-on-device-csp.json
```

The verifier requires matching original runtime file bytes, two source/hash-bound SDK and native results, graph selection, validated receipts and zero cloud attempts. A checkout that normalizes line endings may report byte differences; do not conceal them or relabel changed bytes as the captured runtime.

## Reproduce a new real proof, only when locally authorized

```powershell
node scripts/build-product-proof.mjs
node scripts/serve-product-proof.mjs
```

The build adds an observer to the actual app; no generation occurs during build or server startup. The server writes a local `proof-server.json` next to the repository, containing an ephemeral authorization URL. Open that URL in the existing model-ready Chrome profile. It performs availability checks only until the page says **READY FOR DEVTOOLS OFFLINE**.

For the browser-tab experiment, select that tab's DevTools Network **Offline**, keep it selected, and restore **Online** when the banner requests it. This permits local evidence navigation after the test. Stop if readiness requires a download. The harness stops at the first failed attempt and preserves failure metadata; it never silently retries. For genuine all-interface offline proof, an independently evidenced OS/network disconnection needs separate owner authorization. Do not modify system settings automatically.

Page-CSP-only mode is a separate, explicitly limited experiment: set process-local `VEIL_PROOF_PORT=5215` and `VEIL_PROOF_MODE=csp` before starting the server. Neither mode enables cloud fallback. Each authorization URL is single-use, with at most two independent synthetic product attempts. Do not reload a failed model operation as an automatic retry.

Official route semantics: [Firebase local-only configuration](https://firebase.google.com/docs/ai-logic/hybrid/web/configuration-options), [initialization/download behavior](https://firebase.google.com/docs/ai-logic/hybrid/web/get-started), [Chrome Prompt API](https://developer.chrome.com/docs/ai/prompt-api). Runtime evidence, rather than these documents or UI labels, establishes the observed results above.
