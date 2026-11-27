> Feature verification record: original captured screenshots are private/not distributed. Current published status is in [RELEASE-STATUS](RELEASE-STATUS.md); historical no-publication statements below describe the feature sprint only.

# Living Network V3

This local feature starts from safe commit `7d60ef6`. In the workbench, select **Explore Living Network V3** or open `#network-v3`. The explorer contains an authored fictional case with **20 entities (12 people, 8 organizations) and 32 directed relationships**. It is separate from the original seven-node, consent-bound G2 fixture.

Every relationship has an exact source sentence and must pass the existing schema validator plus an explicit claim-support allowlist. Reversed, invented and co-occurrence-only relations are rejected. The original graph validator, pseudonymizer, privacy guard, consent, cloud, Gemini Nano and receipt code remain unchanged. The only main-entry changes import and mount the view; original handlers are preserved.

V3 uses a shadow root to keep its styles, identifiers and graph separate from the workbench. It adds a two-ring SVG layout, native particles following actual directed paths, entity/evidence filters, neighbor dimming, synchronized source inspection, an accessible complete edge table, zoom/pan, node dragging and touch panning. All view state lives in memory. Source labels are fictional and shown locally; particle movement represents graph direction, not transmitted data or model activity.

**Pause flow** stops particles. Reduced motion disables them automatically; offscreen/hidden views pause work. Arrow keys traverse visible nodes; Alt + arrows reposition the focused node, Enter/Space select and Escape clears. The source panel uses the Light Document palette inside the Dark Shell. All controls have accessible names and the graph appears in Chrome's native accessibility tree.

**V2 rollback** renders the same 20/32 case with the original V2 renderer. Switching back to V3 recreates one scene and disposes old observers/animations. The existing workbench itself still uses its unchanged V2 graph, so model-answer inspection and exact-byte consent keep their original data contract.

No dependencies or lockfile were changed; existing dependencies were copied locally. No cloud/model requests, model downloads, deployment or publication are part of this feature. Retained P0 SDK/native generation proof is historical; UI tests do not upgrade Nano version, offline inference, live G2 or hosted App Check claims.

## Local verification

```powershell
npm.cmd --offline test
npm.cmd --offline run build
node scripts/v3-browser.mjs http://127.0.0.1:5380
node scripts/v3-preservation-audit.mjs
```

The new V3 baseline is captured explicitly with `--record`, reviewed as a new reference, then compared on a separate run. Existing V2 baselines are never replaced. Screenshots and test evidence are under `docs/screenshots/2026-11-22/living-v3` and `docs/reports/evidence/2026-11-22-v3-*`. The cinematic screenshot freezes actual SVG motion at a fixed frame after entrance animations settle. Tests include negative readiness simulations only; none present mock inference as real.

Accessibility verification covers keyboard operation, native Chrome accessibility-tree exposure, names, reduced motion, responsive layout and six sampled text contrast pairs. It is not a complete WCAG certification, manual screen-reader evaluation or physical-phone test.
