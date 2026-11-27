> Historical asset provenance, reconciled November 27. Private originals remain private; [current release](RELEASE-STATUS.md) is published.

# Asset audit and filtered distribution

Date: 2026-11-20. Scope: every tracked image/vector/document asset plus original production output. No external license lookup or network call was made; absent rights evidence is treated conservatively.

| Asset | Observed references / build | Rights and distribution decision |
|---|---|---|
| src/assets/hero.png | 13057 bytes, 326 × 356. No runtime/test/CSS reference or build output; documentation mentions only. | Rights unknown; exclude from candidate tree and every candidate Git object. Original and initial private backup hashes match. |
| src/assets/vite.svg | Unused source asset, not emitted | No retained asset-specific permission; exclude. |
| src/assets/javascript.svg | Unused source asset, not emitted | No retained asset-specific permission; exclude. |
| public/favicon.svg | No active runtime reference, but Vite copies it to original dist | Rights unverified; exclude from candidate source/public output/history. |
| public/icons.svg | No active runtime reference, but Vite copies it to original dist | Rights unverified; exclude from candidate source/public output/history. |
| public/veil-proof.svg | Referenced by index.html and workspace brand; generated original VP geometry in recovery | Project Apache-2.0 artwork, include; owner confirms project distribution rights. |
| docs/screenshots/2026-11-20-sprint-2-{desktop,mobile,workbench-mobile}.png | Three original captures of the project UI; no external photos/logos | Project documentation captures, include under project license; owner confirms rights to underlying project. |
| docs/VEIL-PROOF-Master-Plan.docx | Private planning text; no embedded media/objects | Conservatively exclude from publication snapshot; preserved in original and backup. Not needed by install/tests/build. |

No tracked fonts, audio or video were found. Inline graph SVG is original application code; no third-party graph or icon package was introduced. Firebase/Gemini names are descriptive UI text, not logos. Dependency licenses and retained texts are separately inventoried in THIRD-PARTY-LICENSES.md / THIRD-PARTY-NOTICES.txt.

The five unverified originals remain byte-identical to `C:\Users\user\AppData\Local\Temp\veil-proof-recovery-20261120-155913`; the hero SHA-256 is `881ffbcaafc212e49addad08846a5b82761355fa20624253af3477ba33262c5c`. Machine inventory retained privately, not distributed. No original file/history is removed or rewritten.

The publication export copies only committed, allowed files into a new directory and uses git init, never clone/filter-repo/rebase. It has no source ancestry, old refs, remotes, reflogs or imported object database. It retains accurate pre-existing-code disclosure and the original source commit in a provenance manifest; a new root commit does not claim new authorship. The original complete history remains private and preserved. Unknown future artwork fails the allowlist.

The original repository and original dist remain unsuitable for unfiltered publication. Owner subsequently authorized the reviewed filtered publication; public distribution uses sanitized ancestry. Choosing the original full history instead requires resolving excluded-asset rights first.

## November 21 isolated assets

The new hero document/boundary motif is original inline SVG/CSS, not a stock image or copied mark. All PNGs under docs/screenshots/2026-11-21 and the demo/assets UI recordings/decoded frames were captured from this application using synthetic fixtures only. They are original project documentation/footage under the project license. System fonts are rendered, not redistributed as font files. No music, external photo/logo or model weights are bundled. Existing source/dependency notices remain intact; no new package is added. Later reviewed publication superseded this isolated-stage restriction; unreviewed media remains excluded.

## Living Network V2 - November 21

The network's person/organization icons, node halos, camera/routing code and typography are original project SVG/CSS/JavaScript, covered by the existing project license. No asset, font file, package or license dependency was added. New living-v2 screenshot folders and living-network-v2 WebM/decoded PNGs are real captures of this project's synthetic interface. Preserved earlier takes are labeled by folder, not represented as newer runtime proof. No music, external logo/photo, private plan or model weights are bundled.
