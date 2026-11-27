> **HISTORICAL RECORD - superseded for current status.** Original dated outcomes/instructions below are preserved, not current release authorization. See [current release](RELEASE-STATUS.md). Private reports/footage referenced below are intentionally not distributed and are not installation prerequisites.

# VEIL PROOF G2a Benchmark Diagnosis Report

Date: 2026-11-18
Branch: `qa/nov16-benchmark-diagnostics`
Scope: Gemini Nano / Firebase AI Logic on-device benchmark failure diagnosis

## Verdict

**BLOCKED.**

- Automated test suite: **PASS (52/52)**
- Production build: **PASS**
- Real benchmark attempt: **FAIL — 10/10 attempts failed before scoring**

The failures occurred before response parsing, validation, or scoring. This means the prompt, schema, validator, and scoring code were never reached, and no model-quality conclusion can be drawn. No application-side inference defect was confirmed.

No real inference or 10-run benchmark was executed during this review. No source files were changed.

## Evidence Reviewed

- Task-supplied evidence:
  - 52 automated tests passed.
  - Production build passed.
  - Latest real benchmark: 10/10 attempts failed before scoring.
  - Errors observed: `kErrorUnknown`, `InvalidStateError`, then `AI/api-not-enabled`.
  - Chrome `chrome://on-device-internals` showed: `Device performance class: Loading`.
- Local inference and benchmark files:
  - `scripts/local-benchmark.js`
  - `src/main.js`
  - `src/local-inference.js`
  - `src/graph-benchmark.js`
  - `test/local-benchmark.test.js`
  - `test/local-inference.test.js`
  - `test/firebase-ai.test.js`
  - `docs/qa/QA-2026-11-17.md`
  - Installed Firebase AI SDK declarations and bundled implementation under `node_modules/@firebase/ai`
- Prior QA record:
  - An earlier benchmark reported nine `on_device` source confirmations with validation failures and one `kErrorUnknown`.
  - The current prompt, schema, and inference path are effectively unchanged from that earlier working path.
  - This supports an environmental/Chrome model-readiness change rather than a regression in validation or scoring logic.

## Root Cause

**Most likely root cause: Chrome’s built-in on-device model was not ready or usable at run time.**

Supporting findings:

1. **Failures were pre-scoring.**
   - No model response reached JSON validation.
   - This rules out graph grounding, evidence matching, relationship direction, confidence, and F1 scoring as causes of these 10 failures.

2. **Chrome reported `Device performance class: Loading`.**
   - Chrome had not completed device performance classification when the run was attempted.
   - The recorded host hardware (7.7 GiB visible RAM and 2 GiB integrated adapter memory, per the prior QA record) is below Chrome’s published requirements of 16 GB RAM for the CPU path and more than 4 GB VRAM for the GPU path.
   - This makes Chrome reporting the model unavailable, or failing to create/execute a model session, the most likely explanation.

3. **The errors match Chrome/SDK model-unavailability and model-session failure.**
   - `kErrorUnknown` is a Chrome-side model execution failure.
   - `InvalidStateError` is consistent with an invalid or destroyed Chrome `LanguageModel` session after the model became unusable.
   - `AI/api-not-enabled` is the Firebase AI SDK’s code for a local model that is unavailable in `ONLY_ON_DEVICE` mode. The SDK uses this code when Chrome’s `LanguageModel.availability()` returns `unavailable`, or `initializeDeviceModel()` is called in `ONLY_ON_DEVICE` mode with no usable local model.
   - This is not evidence of cloud fallback or of a validator failure.

4. **The same inference path previously produced nine `on_device` responses.**
   - The benchmark prompt, response schema, validator, and source gate are unchanged from the earlier successful-source run.
   - The latest run failing entirely before scoring is therefore best explained by the Chrome model/device state changing, not by application logic.

## Configuration Checks

### Firebase `ONLY_ON_DEVICE`

- `scripts/local-benchmark.js:427-432` configures the benchmark model with `InferenceMode.ONLY_ON_DEVICE`.
- `src/main.js:327-332` configures the single local integration check with `InferenceMode.ONLY_ON_DEVICE`.
- No cloud fallback mode is configured for the local path.

### Strict on-device source verification

- `scripts/local-benchmark.js:341-343` accepts only `InferenceSource.ON_DEVICE`.
- `scripts/local-benchmark.js:448-455` refuses to score a run unless Firebase reports the on-device source.
- `src/main.js:342-353` blocks the local result unless Firebase reports `InferenceSource.ON_DEVICE` and the anti-mislabeling guard passes.
- No cloud response can be silently scored or labeled as on-device.

### Chrome availability and model session lifecycle

- `scripts/local-benchmark.js:416-435` checks `globalThis.LanguageModel`, reads `LanguageModel.availability()`, rejects only `unavailable`, obtains the Firebase app/model, and awaits `initializeDeviceModel()` once before the run loop.
- `src/main.js:286-315` performs the same availability preflight for the single local integration check.
- `src/main.js:333-336` awaits `initializeDeviceModel()` after the click and reports download/preparation progress.
- The SDK creates a new Chrome session for each `generateContent()` call and retains the previous session to keep the model loaded. If Chrome crashes or unloads the model mid-run, later sessions can fail with `InvalidStateError` and then availability can become `unavailable`, producing the observed error sequence.

### Privacy, consent, scoring, and security protections

- No privacy or consent code was changed.
- No cloud-egress boundary code was changed.
- No scoring or validation rules were changed.
- No benchmark logic was changed.
- The strict `ONLY_ON_DEVICE` source gate and anti-mislabeling protection remain in place.

## Non-Confirmed Availability Gap

The preflight availability calls use no options:

- `scripts/local-benchmark.js:420`
- `src/main.js:296`

The Firebase SDK checks availability using its own on-device creation options, which by default include English text and image inputs. If the Chrome multimodal model or required flag is absent, the preflight can report readiness while the SDK later reports the local model as unavailable and surfaces `AI/api-not-enabled`.

This is a plausible diagnostic gap, but it is not confirmed as the cause of the preceding `kErrorUnknown` and `InvalidStateError` failures. No change was made because it would be a hardening change rather than an evidence-confirmed fix.

A second possible hardening improvement is to stop a benchmark early when availability changes from `available` to `unavailable`, instead of recording the remaining attempts. This was not implemented.

## Changed Files

**None.**

No source code, tests, configuration, documentation, or benchmark behavior was modified during this diagnostic task. The only file added is this report:

- `docs/opencode-g2a-report.md`

No deployment, commit, push, or real inference was performed.

## Test Results

Commands were run before this report was written:

- `npm test` — **PASS**
  - 52 tests passed
  - 0 failed
  - 0 skipped
- `npm run build` — **PASS**
  - Vite production bundle generated successfully

These checks validate the application logic and bundle only. They do not establish Chrome model readiness or on-device inference success.

The 10-run benchmark was intentionally not rerun.

## Remaining Blockers

1. **Chrome on-device model readiness**
   - `chrome://on-device-internals` reported `Device performance class: Loading`.
   - The model must finish classification, download, and become available before a valid G2a attempt can run.

2. **Hardware requirements**
   - Prior recorded hardware is below Chrome’s documented CPU and GPU thresholds.
   - Meeting Chrome’s published requirements is the most reliable path to a valid run.

3. **G2a acceptance criteria**
   - No authoritative G2a quality/stability acceptance threshold is documented in the repository.
   - Even after a successful run, a PASS decision requires approved numeric criteria.

4. **Per-run evidence**
   - The latest 10 failed attempts did not produce scored extractions.
   - No model-quality metrics can be recovered from pre-scoring failures.

## Next Steps

1. On a Chrome instance/device meeting Chrome’s requirements, wait until `chrome://on-device-internals` no longer shows a `Loading` performance class and the model status is ready.
2. Confirm `LanguageModel.availability()` returns `available` with the same input/output options used by inference before starting the benchmark.
3. Only then run one controlled benchmark attempt, capture per-run source, diagnostics, and metrics, and compare against user-approved G2a criteria.
4. If desired, approve a separate minimal hardening patch to:
   - align preflight availability options with the Firebase SDK’s on-device options, and
   - abort early when the local model becomes unavailable.
5. Do not mark G2a PASS from automated tests or a successful build alone.

Until Chrome’s on-device model is actually available on the test device, G2a remains **BLOCKED**.
