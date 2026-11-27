# Architecture and trust boundaries

[Release status](RELEASE-STATUS.md) | [privacy/security](PRIVACY-SECURITY.md)

Static Vite/JavaScript application, served by Firebase Hosting. No document-upload backend, Firestore, Authentication or Remote Config is claimed.

1. **Living Network V3:** separate original20-node/32-edge synthetic fixture, grounded relations, filters/selection/table/zoom/pan/reduced motion/V2 rollback. View changes never authorize inference.
2. **Workbench:** deterministic extraction/validation and local pseudonymization prepare a distinct7-node/8-edge case. Original labels/map stay in page memory/local views. Prepared text/hash bind decisions.
3. **Local analysis:** src/firebase-local.js provides dedicated SDK ONLY_ON_DEVICE service; src/on-device-workflow.js gates readiness, binds prompt/hash and checks source/grounded response. src/local-analysis.js handles eligible unavailable/failure/timeout with deterministic grounded selection. It is not Nano evidence and grants no cloud permission.
4. **Cloud:** src/consent-router.js and src/cloud-boundary.js enforce strict hash-bound, expiring, single-use approval. App Check precedes cloud SDK creation. src/g2-cloud.js passes reviewed text through ONLY_IN_CLOUD; fixed system/schema fields are additional disclosed envelope data. src/g2-journey.js validates and rehydrates locally.
5. **Evidence:** src/evidence.js and src/evidence-report.js sanitize receipts/print reports. Valid receipt gates JSON/PDF; deterministic/SDK/app provenance remains distinct from independent capture.
6. **Pasted text:** src/document-review.js inspects/redacts locally, invalidates consent on edits and blocks document cloud routing.

Tabs preserve the in-memory case. Reset/new case clears decision state; identity toggles/layout changes cannot alter reviewed bytes. App document persistence is not intended; SDK metadata storage may exist.

Primary completion presentation is consistent for equivalent supported local results. Engine/failure details remain in evidence/Engine Room. Availability is not generation/version proof.

Local failure may produce deterministic completion; cancellation/hash/source mismatch does not grant cloud access. No automatic cloud retry: eligible further sends need identical-byte review and fresh approval; sender failure has unknown delivery.

Entry points src/main.js/src/workspace-layout.js compose the workflow. Historical captured-runtime details: [on-device proof](ON-DEVICE-PROOF.md). Retained diagnostic scripts are not necessary for the judging route.
