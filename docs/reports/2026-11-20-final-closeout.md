# VEIL PROOF — November 20 final closeout

Date: 2026-11-20, Asia/Riyadh. Original repository: `C:\Users\user\veil-proof`. Starting HEAD: `94d81667f9465181a398013f3ab1de62a0fc9293`.

No remote creation, push, publication, deployment, Firebase change, live Gemini request, paid service or original-history rewrite occurred. All investigation is offline. Existing G2/G3 runtime files remain unchanged.

## PASS

- Hero and the four other unverified starter graphics remain in the original repository and existing private backup. All five backup hashes match. Hero is 13057 bytes, 326 × 356; SHA-256 `881ffbcaafc212e49addad08846a5b82761355fa20624253af3477ba33262c5c`.
- Hero has no runtime/test/CSS import/reference and is not emitted by the current build. References in documentation and the new exclusion policy describe the file, not runtime use.
- Full asset inventory is in `docs/ASSET-AUDIT.md` and `evidence/2026-11-20-closeout-assets.json`. The original VP SVG and three project UI screenshots are retained as project assets. No fonts/audio/video are tracked. The private Master Plan DOCX contains no embedded media but is conservatively omitted from the public snapshot.
- Root LICENSE is complete Apache-2.0 and byte-identical to the installed @opentelemetry/api Apache license text. An initial comparison with grpc differed only in its appendix placeholder-bracket style; no root license repair was needed. Env example has blank values; .env.local remains ignored/private. Existing dependency inventory/notices remain in place; no dependency/lockfile changes.
- Relevant offline analysis/policy tests: **7/7 PASS**. Full regression suite: **145/145 PASS**, zero failures/skips. Production build: **PASS**, Vite 8.3.7, 39 modules. Runtime source, public assets and package/lock files remain unchanged from 94d8166. Prior 32/32 browser evidence is historical and was not replayed as a new integration result.

## FAIL — capture quality and unfiltered distribution

1. The original build copies `public/favicon.svg` and `public/icons.svg` into dist even though the app does not reference them. Their individual redistribution rights are unverified. The original repository/build must not be published unfiltered.
2. The historical negative-control capture does not retain a response correlated to its intercepted POST. Its pass/fail calculation chose the first matching-URL response and projected away the IDs needed for retrospective verification. This is a capture-quality failure, not evidence that the service accepted an unauthorized POST.

## T7 offline findings

Inspected the actual retained `g1-negative-control.mjs`, `g1-negative-control-live.json`, positive harness/positive run artifacts, original report and private backup. No old live harness was executed.

- At capture lines 129–139, `Network.responseReceived` accepts matching URLs whenever pausedNetworkIds is still empty, or when an ID matches. It does not bind request method first.
- At lines 237–240, responses[0] supplies the status and therefore negativeControlPassed. An earlier matching-URL response can win over a later POST response.
- The saved intercepted projection retains method/url/header-removed boolean, but drops Fetch requestId and networkId. The saved response projection drops requestId and body. The retained artifact therefore cannot prove that its `200 text/html` belongs to the intercepted header-stripped POST.
- The UI contains SDK error text `[401 ] Firebase App Check token is invalid.` This is SDK/UI-observed rejection evidence, distinct from an independently retained correlated network response.
- Offline simulated event replay reproduces the faulty selection (earlier 200, later bound 401). This proves the collector flaw; it does **not** identify the historical 200 as OPTIONS/preflight. Preflight/unrelated response identity remains a hypothesis.
- The November 19 report claims a dry-run reproduction, but no independently correlated raw dry-run event artifact was found in the retained artifact set. That claim remains REPORTED, not newly verified.
- Positive runs 2/3 use a different harness that matches response IDs against recorded POST requests before projection, records JSON response bodies/schema/grounded edges, and reports 200. Historical 3/3 positive evidence is retained and was not repeated.

**T7 remains BLOCKED** for strict transport-level negative-control proof. The original November 19 report now has a dated correction at its top, preserving its historical narrative while superseding unsupported complete-enforcement claims. Active README/VERIFICATION distinguish unbound transport metadata from SDK/UI observations. Forensic hashes and safe fields: `evidence/2026-11-20-g1-offline-forensics.json`. Pure analysis code/tests cannot make a real-integration PASS.

## Publication candidate strategy

The isolated candidate uses a filtered committed snapshot and a new local `git init`, not clone, filter-repo, reset or rebase. No original object database, refs, reflogs or ancestors are imported. All original files/history remain private and intact; accurate pre-existing-code disclosure and source commit provenance are retained. A fresh root is not represented as new authorship.

Excluded from candidate tree and every candidate history object:

- src/assets/hero.png
- src/assets/vite.svg
- src/assets/javascript.svg
- public/favicon.svg
- public/icons.svg
- docs/VEIL-PROOF-Master-Plan.docx (private planning document, conservative scope exclusion)

Private env/config, generated builds/dependencies/backups, office lock files and unrelated untracked artifacts are never copied. Only the reviewed VP SVG and three project screenshots are allowed file assets; unknown future graphics fail closed. Standard dependency licenses and source notices are retained. The exporter scans all new Git blobs for configured private values and excluded asset bytes and verifies a parentless initial history and zero remotes.

Preparation command: `node scripts/prepare-publication-candidate.mjs <unused-outside-directory>`. This is a local export tool with no network/SDK imports. It refuses an existing destination or one inside the original repository. Candidate-specific README/disclosure/provenance explain the filtered distribution and original chronology.

Candidate location, final commit, object/asset scan and offline install/test/build results are recorded in the final appendix after preparation. Until those actual checks finish, no candidate readiness PASS is assumed.

## BLOCKED / exact owner decisions

- Approve the concrete filtered snapshot for publication, confirm authority to license/distribute project code/artwork, and accept its accurately disclosed independent root history. Keeping the full original public history instead requires obtaining rights for excluded artwork; the original history will not be rewritten automatically.
- Choose and approve GitHub account/organization, repository name, visibility, target branch and credential-free remote URL. Remote creation and push require explicit approval; none has happened.
- T7 correlated negative transport proof cannot be recovered from summary fields that dropped IDs/body. Owner may supply an existing raw trace, or separately authorize a controlled diagnostic later. No positive G1 replay is needed or authorized.
- Live G2, retained current Nano/offline/internals proof, hosted App Check, deployment, video and Devpost registration/eligibility remain separate unverified/owner-action items. Submission is not ready.

## Preserved work and tested commits

The unrelated untracked shell-output artifact and newly observed Office lock file are left untouched and excluded from the candidate. The initial private backup remains at `C:\Users\user\AppData\Local\Temp\veil-proof-recovery-20261120-155913`; asset verification is added there without overwriting its original manifest.

Tested runtime baseline: 94d8166 (identical G2/G3 source). The additive closeout source checkpoint and isolated publication candidate hashes follow in the final appendix. No original branch/ref is reset or rewritten.
