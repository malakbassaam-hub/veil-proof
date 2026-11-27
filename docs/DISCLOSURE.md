# Pre-Existing Code and Submission-Period Disclosure

Reconciled 2026-11-27; original chronology preserved.

This disclosure is provided for the #BuildHybridAI 2026 submission. It is based on the repository's Git history and dated working reports. File modification times alone are not treated as proof because files may have been copied or restored.

## Submission-period boundary

- Competition: #BuildHybridAI 2026 (Google / Firebase, hosted on Devpost).
- Submission period start used for this disclosure: 2026-11-11 at 1:30 PM Pacific Time, from the project's Master Plan.
- Codex successfully fetched the [official rules](https://firebasehybridaihackathon.devpost.com/rules) and [overview](https://firebasehybridaihackathon.devpost.com/) on 2026-11-20, confirming the period boundary. This supersedes the earlier same-day OpenCode HTTP 403. Eligibility remains a personal confirmation and the rules must be re-checked before submission.

## Pre-existing code and materials

The table distinguishes pre-existing material from early submission-period work using recorded commit timestamps. The November 14 local-inference WIP is explicitly post-opening; it is included for chronology, not classified as pre-period work:

| Area | Evidence | Disclosure |
|---|---|---|
| Vite scaffold and initial page | Commit `e2e6886`, 2026-11-10 20:43 +0300 | `index.html`, initial `src/main.js`, `src/privacy.js`, `src/style.css`, package files, public icons, and initial privacy tests existed before the submission period. |
| Graph feasibility fixture and tests | Commit `455d2ec`, 2026-11-11 18:13 +0300 | `src/graph-benchmark.js` and `test/graph-benchmark.test.js` were pre-existing feasibility work. |
| Cloud graph helper | Commit `8f72aa9`, 2026-11-11 19:26 +0300 | `src/cloud-graph.js` and `test/cloud-graph.test.js` were pre-existing feasibility work. |
| Preflight documentation | `23fc882` and `bf632ff`, Nov 11 at 19:38/19:42 +0300 | These planning updates predate the Nov 12 00:30 +0300 opening. `1e0b52d` on Nov 12 at 16:20 +0300 is a later competition-period documentation update; it must not all be classified as pre-period work. |
| Initial local-inference WIP | Commit `88b0680`, 2026-11-14 18:55 +0300 | `src/firebase-ai.js`, `src/local-inference.js`, and their tests were started after the period opened but before the repair and G2 work. |

The original PRIVATE scaffold includes unused assets: `src/assets/vite.svg`, `src/assets/javascript.svg`, `src/assets/hero.png`, and social/UI symbols in `public/icons.svg`. Preserved privately and excluded from this public tree/history, not claimed as original artwork. The raster's authorship and redistribution license are unverified. The Vite favicon was active before recovery; the UI now uses original `public/veil-proof.svg`. See `THIRD-PARTY-LICENSES.md` before publishing any assets.

## Built or substantially updated during the submission period

The following is the significant competition-period update. Most early work was recovered uncommitted on2026-11-20; checkpoint/validation remain in private recovery reports. A recovery commit does not prove the original creation date of each file:

- Privacy guard with encoded, case, whitespace-split, zero-width, Base64, URL, and hex leak checks.
- Consent router, explicit boolean approval, payload-hash binding, expiry, and revocation.
- Cloud egress boundary with App Check gating, exact-payload transmission, single-use approvals, fresh review/approval for eligible bounded additional attempts, sanitized audit entries, and fail-closed privacy handling. OpenCode's automatic retry loop was replaced during Codex recovery because it violated the current single-egress requirement.
- Evidence-backed graph schema and preparation pipeline with local pseudonymisation and rehydration.
- Deterministic synthetic extractor and graph-accuracy benchmark work.
- G2 journey state machine and production UI card.
- G2 cloud response validation, local rehydration, and sanitized evidence receipt.
- Evidence provenance tags and the sanitized receipt export.
- Document-review local-only redaction card and its stale-payload/consent invalidation tests.
- Browser closeout, G1 verification, App Check repair, with reports retained privately.
- Expanded automated tests covering privacy, consent, egress, retries, graph preparation, evidence provenance, and G2 behavior.

The G1 real-cloud verification and G2a local-benchmark attempts were performed during the competition period. Historical scopes are summarized in [verification](VERIFICATION.md).

## Third-party components and trademarks

- Firebase JavaScript SDK 13.2.0: Apache-2.0.
- `@grpc/grpc-js` 1.14.7: Apache-2.0.
- Vite 8.3.7: MIT.
- Vite is MIT-licensed starter tooling. Do not infer that every preserved image/icon inherits that license; asset provenance is recorded separately.
- No Google or Firebase logo is used in the application UI. "Firebase AI Logic", "Gemini", and related names are used as text to describe the services the app calls. No endorsement or sponsorship is implied.

## License

Project-owned VEIL PROOF contributions are licensed under the Apache License, Version 2.0. See `LICENSE`. The retained Vite scaffold, including `src/counter.js`, remains under its upstream MIT terms; copyright and complete permission text are retained in `THIRD-PARTY-NOTICES.txt`. Dependency licenses are not replaced by the project license.

## What this disclosure does not claim

- It does not claim that every uncommitted file was written entirely from scratch during the competition period.
- Historical genuine on-device results and hosted App Check/cloud200 have scoped [verification](VERIFICATION.md); no exact Nano4/full offline claim.
- It does not replace the official Devpost rules. The submitter must confirm eligibility, registration, platform selection, and the current submission-period boundary.

## Filtered publication preparation (November 20 final closeout)

The private original retains its full history and all five unverified starter graphics. A separate publication review snapshot is prepared with those assets and the private planning DOCX excluded from both tree and history. It is initialized as an independent local repository; original objects, refs and ancestry are not imported. The source commit and this pre-existing-code chronology remain disclosed. A new snapshot root is not a claim that all work was authored at export time. The owner subsequently authorized filtered publication; unidentified third-party rights were not assumed. See [asset exclusions](ASSET-AUDIT.md); original closeout remains private.

## Filtered publication snapshot

This distribution is an isolated filtered snapshot. Original commit IDs above document real chronology; their original objects remain in the private source archive and were not imported here. Five unverified graphics and the private planning DOCX are omitted. The new root commit is preparation metadata, not the date the underlying work was authored. See PUBLICATION-CANDIDATE.md and PUBLICATION-PROVENANCE.json.

## November 27 integration projection

OpenCode's interrupted local-first implementation was recovered and completed by Codex, with accurate engine/fallback provenance and preserved historical evidence. This release projection contains reviewed files over the existing public ancestry; original private commits/WIP/bundles remain preserved privately. No private history was rewritten or imported. Publication date is not claimed as creation date.

## Later competition-period completion

November 21-27 integrated genuine on-device inference, V3, truthful fallback, seven tabs, JSON/PDF and hosted App Check/cloud validation. The master audit changes documentation only; no creation dates or private ancestry are rewritten. Copilot/OpenCode/Codex engineering assistance is disclosed; Git attribution is not independent legal title proof.
