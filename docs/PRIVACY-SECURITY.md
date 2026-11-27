# Privacy, security and evidence limits

This synthetic prototype demonstrates inspectable boundaries. It is not a certified confidential processor, anonymity system or production regulatory-compliance service.

## Safeguards

- Grounded graph validation precedes inference; returned edge must belong to the reviewed graph.
- Original case labels/map stay in memory/local views, excluded from reviewed cloud graph and receipts.
- Exact outgoing string undergoes known identifier/encoding scans; consent is strict boolean, hash-bound, expiring, revocable and single-use.
- App Check gates cloud Send. Navigation/reset/local completion/model failure never grants consent; ONLY_ON_DEVICE and explicit ONLY_IN_CLOUD are separate.
- No automatic cloud fallback/retry; eligible further sends require renewed review/approval. Failed/cancelled sends can have unknown delivery.
- Valid receipt gates sanitized JSON/PDF; original labels/text/map are excluded. Deterministic/MOCK results are not model evidence.
- Production excludes development token injection. Private configuration/proof/recovery is not published.

## Scope

Hash covers reviewed graph text, not the whole SDK/system/schema HTTP envelope. Pseudonymous relationships can remain identifying. Known-pattern scanning misses some free-text secrets/encodings: do not use confidential real data here.

Receipts/hashes are app observations, not independent hardware/cryptographic attestation. SDK fields can be imitated in mocks. Genuine hosted proof separately observed correlated transport/header without retaining secrets. Local negative T7 does not establish hosted enforcement.

Local-only means no model cloud send by this workflow. Hosting assets load over network; explicit App Check contacts providers. CSP/DevTools Offline is narrower than OS isolation. Nano4/full OS-offline inference is unverified.

No intentional app document persistence; originals remain in local views/memory until cleared/closed. Scoped storage found Firebase heartbeat metadata. This is not a guarantee about native memory, browser snapshots, extensions or every storage backend. Print/download creates owner-managed files.

Hosted Enterprise passed in interactive Chrome. Prior headless403 remains; provider scoring/quotas/device state vary. No enforcement/threshold weakening. Public app identifiers/site keys are not authorization; private/debug/OAuth credentials never belong in source/reports.

[Verification](VERIFICATION.md) separates tested, historical and unverified scope. Potential confidentiality applications are not validated deployments.
