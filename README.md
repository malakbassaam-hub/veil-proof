# VEIL PROOF — The Trust Layer for Hybrid AI

**Privacy you can see. Control you can prove.**

**[Read the Technical Overview & Evaluation Guide (PDF)](docs/VEIL-PROOF-Technical-Overview.pdf)** — architecture, privacy boundaries, verified evidence and evaluation steps.

**[Open the live application](https://veil-proof.web.app)** | [Three-minute judging guide](docs/JUDGING-DEMO.md) | [Verified release status](docs/RELEASE-STATUS.md)

Sensitive work contains more than a question: identities, relationships and context that a cloud model may not need. VEIL PROOF makes that boundary visible. Analyze locally, explore grounded relationships, review exactly what would leave, and decide before the cloud is allowed to see it.

VEIL PROOF integrates on-device Gemini Nano through Firebase AI Logic, alongside cloud-based Gemini and a resilient local fallback engine. **The fallback is deterministic; it is not Gemini inference.** Local failure never grants permission to send data to cloud. Genuine historical on-device generations are documented separately from hosted cloud evidence; exact Nano 4 attribution and full OS-offline inference remain unverified.

## A visible boundary between insight and disclosure

The app turns an approved fictional case into an evidence-backed relationship graph. Original labels remain in local views; the reviewed cloud graph contains pseudonymous IDs. The user sees its exact JSON text and SHA-256 hash, then either keeps the case local or explicitly authorizes one Firebase AI Logic request. A returned edge must belong to the reviewed graph before local rehydration restores familiar labels.

This brings visual analysis, human authorization and inspectable workflow evidence together. Relationships come from reviewed synthetic statements, rather than being invented for visual effect. Evidence records how a result was produced, not just a success badge.

## Explore the seven-tab experience

| Area | Purpose and next step |
|---|---|
| Overview | Understand the privacy problem; choose the visual showcase or practical case. |
| Living Network | Explore 20 fictional entities and 32 validated directed relations. Filter, inspect sources, zoom/pan and pause flow; continue to Workbench. |
| Workbench | Analyze the separate seven-node/eight-edge case; inspect identities and prepare a pseudonymized graph. Continue to Privacy Decision. |
| Privacy Decision | Review exact text/hash; keep local only, run bounded local analysis, or explicitly authorize cloud after App Check verification. |
| Evidence & Reports | Inspect provenance/receipt; download sanitized JSON or print/save PDF. Continue to Verification. |
| Verification | Understand the scope and limits of the observations. Continue to Engine Room. |
| Engine Room | Inspect runtime foundations and optional verification controls; return without losing the case. |

Manual navigation remains available. The Living Network showcase is isolated from the consent-bound Workbench case; exploring it never approves a request. Keyboard interaction, reduced motion, responsive layouts and V2 rollback are retained.

## Local-first, controlled cloud

1. **Ground locally.** Deterministic extraction/validation establish supported relationships from the synthetic source.
2. **Choose a local engine.** An already-ready Chrome model can select an edge through Firebase AI Logic ONLY_ON_DEVICE. On unavailable/failure/timeout, an eligible deterministic selection completes locally with distinct provenance. Neither outcome authorizes cloud.
3. **Protect identities.** Original labels and the rehydration map stay out of the outgoing graph.
4. **Review and consent.** Explicit approval binds to the exact text's SHA-256 hash; changes invalidate approval. App Check must be verified before cloud Send is enabled.
5. **Send once, validate, rehydrate.** ONLY_IN_CLOUD sends approved text, validates the returned edge and rehydrates locally. No silent cloud fallback or automatic retry.
6. **Inspect evidence.** A valid privacy decision and corresponding receipt unlock sanitized JSON/PDF. Empty states cannot generate reports.

A separate pasted-document card performs local inspection/redaction; its cloud route is deliberately blocked. This is not unrestricted document ingestion or a certified confidentiality service.

## Verified release

Deployed application source: [3d18b75](https://github.com/malakbassaam-hub/veil-proof/commit/3d18b75129ba3d7b0be76cb6fb1c2bd147eeaad2). Later documentation-only commits describe that runtime and do not imply redeployment.

| Evidence | Verified scope |
|---|---|
| Hosted App Check | November 27: genuine Enterprise exchange HTTP200/token acquisition in normal interactive Chrome; token hidden. |
| Hosted Firebase AI Logic | One authorized synthetic POST200; correlated request/response, observed App Check header, exact reviewed text, validated answer, local rehydration and sanitized receipt. |
| Hosted journey |17 targeted checks for navigation, state, consent/report gates and mobile fit;8 served files matched the release manifest. |
| Final affected behavior |17 unit tests,21 explicitly MOCK browser checks and production build passed. Mock engine checks do not establish model success. |
| Retained baseline |264 unit/66 production-browser/45 additional MOCK checks passed before the final two-file correction; not all rerun on final commit. |
| Historical Nano |Two product ONLY_ON_DEVICE generations, matched SDK/native output hashes, grounded validation and rehydration; distinct from two earlier diagnostic successes. |

[Test scope](docs/VERIFICATION.md) and [sanitized hosted proof](docs/evidence/2026-11-27-hosted-acceptance.json) separate live, local and simulated evidence. Receipts are app-generated records, **not independent cryptographic attestations**. Particle animation is not inference evidence.

## Architecture and stack

Static Vite/JavaScript, Firebase JavaScript SDK 13.2.0/AI Logic, Chrome Prompt API through the SDK, App Check/reCAPTCHA Enterprise, Web Crypto SHA-256, original SVG/CSS graphs and Node tests. Firebase Hosting serves the app. Verified cloud model: gemini-3.5-flash-lite.

Separate local and cloud SDK services preserve consent boundaries. [Architecture](docs/ARCHITECTURE.md) and [privacy/security](docs/PRIVACY-SECURITY.md) explain data flow, provenance and limitations. Firestore, Authentication and Remote Config are not claimed.

## Try it or reproduce it

The [live app](https://veil-proof.web.app) requires no sign-in for the deterministic judging route. Follow [the three-minute guide](docs/JUDGING-DEMO.md) without model generation, attestation or credentials.

Local requirements: Node 22.12+ (24 LTS recommended), npm, and current desktop Chrome for browser checks. Recorded environment: Node 24.22.1/npm 11.19.1.

```powershell
git clone https://github.com/malakbassaam-hub/veil-proof.git
cd veil-proof
npm ci
npm run dev
```

Open the displayed URL. Deterministic analysis needs no environment file. On restrictive Windows PowerShell policies, use npm.cmd.

Optional Firebase configuration:

```powershell
Copy-Item .env.example .env.local
# Populate your authorized web app configuration privately.
# Never commit .env.local or debug tokens.
```

A default configuration-free build does not reproduce hosted cloud configuration. Local debug attestation is development-only; production uses the matching registered Enterprise provider/site key/domain. See [deployment/reproduction](docs/DEPLOYMENT-PREREQUISITES.md). Local-model readiness depends on Chrome/device; no model downloads automatically.

```powershell
npm test
npm run build
npm run preview -- --host 127.0.0.1 --port 4173 --strictPort
# Another terminal, with Chrome installed:
npm run test:browser -- http://127.0.0.1:4173
git diff --check
```

Browser smoke uses a temporary profile, blocks external page requests and makes no live inference/attestation calls. Set CHROME_PATH if needed. [On-device proof](docs/ON-DEVICE-PROOF.md) has separate generation prerequisites and approval boundaries.

## Security principles and limitations

- Original case labels/map stay in memory and explicit local views, not the reviewed cloud graph/exported receipts.
- Known-identifier/encoding scanning is defense in depth, not proof of anonymity. Graph structure and unknown free-text secrets can remain identifying.
- The consent hash covers reviewed graph text, not the complete HTTP envelope. Fixed system instructions/schema/SDK fields are additional and disclosed.
- Every cloud transmission requires explicit payload-bound approval. Eligible further attempts require renewed review/approval; delivery after a sender failure may be unknown.
- Explicit App Check verification contacts its providers. Local-only workflow is not proof of all-browser or OS isolation.
- Normal interactive Chrome attestation passed. Earlier headless403 remains a historical failure; browser scoring can vary. Enforcement was not weakened.
- Exact Nano4 identity, full OS-offline inference and stable availability across devices remain unverified. No full competition-eligibility claim.
- Manual screen-reader/physical-phone testing, privacy certification and production impact validation are outside verified scope.

## Potential applications

Cybersecurity investigations, legal confidentiality, enterprise governance, healthcare research, government research and financial analysis are potential audiences. These are possible uses of the boundary pattern, **not validated production deployments** or regulatory certifications. Demonstrations use synthetic fixtures only.

## Submission, provenance and rights

[Devpost draft](docs/DEVPOST-SUBMISSION.md), [compliance matrix](docs/COMPLIANCE-MATRIX.md), [checklist](docs/SUBMISSION-CHECKLIST.md) and [documentation index](docs/INDEX.md) separate engineering from remaining owner tasks: video, eligibility/registration and final submission.

[DISCLOSURE](docs/DISCLOSURE.md) preserves pre-existing chronology and substantial competition-period work. The filtered distribution excluded five unknown-rights starter graphics and the private Master Plan. Original private history/backups were preserved; public ancestry was retained without force-push or sensitive private imports.

Project contributions: [Apache-2.0](LICENSE). Upstream terms remain: [NOTICE](NOTICE), [third-party notices](docs/THIRD-PARTY-NOTICES.txt), [license inventory](docs/THIRD-PARTY-LICENSES.md), [rights review](docs/RIGHTS-REVIEW.md). No Google/Firebase endorsement implied.

**We don't just decide where AI thinks. We decide what AI is allowed to know.**
