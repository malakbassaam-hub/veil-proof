# C1-C18 compliance audit

Date: 2026-11-20. Authority: `VEIL-PROOF-Master-Plan.docx`, reconciled with the current user restrictions. Codex successfully read the [official rules](https://firebasehybridaihackathon.devpost.com/rules) and [overview](https://firebasehybridaihackathon.devpost.com/) today; the prior same-day 403 is superseded. Personal eligibility is not inferred from those pages.

| ID | Master Plan requirement | Status | Evidence / remaining action |
|---|---|---|---|
| C1 | Firebase AI Logic runtime use | PASS | `src/main.js` imports/calls the SDK; retained November 19 G1 report records 3/3 real 200s and negative control. Not rerun. |
| C2 | Supported hybrid platform | BLOCKED | Chrome app exists; the Web/Nano platform claim needs retained real on-device proof. Deterministic extraction does not satisfy it. |
| C3 | App Check | BLOCKED | Historical localhost G1 is evidenced; hosted provider/access and live G2 header observation remain missing. No bypass added. |
| C4 | Consistent installation/functionality | BLOCKED | Local automated/browser checks pass. Live G2, Nano and any eventual video claims remain unverified. T14 is recorded separately. |
| C5 | Accurate pre-existing-code disclosure | PASS | README and DISCLOSURE preserve the original chronology and distinguish the Nov 12 documentation update. Owner must verify authorship/rights. |
| C6 | Description of Firebase use/features/value | PASS | README names actual SDK calls; DEVPOST-SUBMISSION is an unpublished, evidence-qualified draft. |
| C7 | Public repository and runtime source | BLOCKED | Runtime source and publication plan prepared; no remote or publication authorized. |
| C8 | Detectable open-source license | BLOCKED | Full Apache-2.0 LICENSE and package metadata present locally; public About detection cannot be tested yet. |
| C9 | Public working demo video | NOT TESTED | No video artifact or URL; draft script exists. |
| C10 | Free judging access/instructions | BLOCKED | Local setup documented; hosted access not implemented. Hosting is encouraged in the rules, not an absolute requirement; an alternative judging package still needs verification. |
| C11 | No live secrets/PII in published material | PASS | Configured secret values absent from candidate source and all scanned local Git blobs; generic key findings were synthetic test fixtures. Only .env.example is tracked. Dist contains Firebase public client config, never the debug token. See recovery report for scan limits. |
| C12 | English materials | PASS | English UI, instructions, evidence and submission draft. |
| C13 | Third-party rights/branding | BLOCKED | Dependency inventory/notices retained; original VP favicon replaces template mark. Unused hero.png rights remain unverified and require owner resolution before source publication. |
| C14 | Platform selected on Devpost | BLOCKED | Requires user confirmation; no signed-in form evidence. |
| C15 | Personal eligibility | BLOCKED | Requires user confirmation of all applicable conditions in the rules; no inference from location alone. |
| C16 | Hackathon registration | BLOCKED | Requires user confirmation or direct registration evidence. |
| C17 | Judging criteria/completeness | NOT TESTED | Product-design work progressed; no judging outcome or completeness claim. |
| C18 | Deadline/freeze | NOT TESTED | No freeze/submission yet. Schedule from plan: internal submission Nov 29; official cutoff Nov 30 14:00 PST / Dec 1 01:00 Riyadh. |

Source-derived dates/requirements above are for tracking, not a personal eligibility determination. The owner must re-read the official rules before submitting. No publication, console change, deployment or model call was made in this recovery.
