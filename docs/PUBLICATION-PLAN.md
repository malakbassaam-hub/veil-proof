# Publication preparation — approval required

Date: 2026-11-20. No remote, GitHub repository, push, deployment or publication has been created by this recovery. Local additive recovery commits are allowed by the current task and preserve all original history.

Final-closeout update: use the isolated filtered review candidate documented in `reports/2026-11-20-final-closeout.md`, not an unfiltered push of this original repository. The candidate is a new local snapshot with no imported source ancestry/objects; five unverified graphics and the private planning DOCX are omitted. The original history/assets remain private and intact, with chronology preserved in DISCLOSURE. Owner approval is required before choosing an account/name/visibility and publishing this disclosed snapshot. No remote has been created. Keeping original full public history instead would require resolving the excluded artwork rights first.

Candidate source: recovery checkpoint listed in the recovery report. Current branch began as `qa/nov16-benchmark-diagnostics`; original HEAD was `88b068088242ea6187846554ee21be2938e48d1f`. Preserve master/dev/WIP branches and agent snapshot refs privately. Never push `--mirror` or `--all` by default.

Before requesting publication approval:

1. Review `docs/DISCLOSURE.md` and `docs/THIRD-PARTY-LICENSES.md`. Resolve rights for unused hero.png and any unverified starter artwork. Do not erase their history without approval.
2. Review `git status --short` and the explicit candidate commit. The unusual untracked shell-output file is preserved privately and excluded from the candidate. All source/test/document work is checkpointed using an explicit path allowlist, never `git add .`.
3. Run the documented audit and inspect all findings without printing values. `.env.local`, credentials, private browser profiles, raw headers/HARs, backups, node_modules and dist must stay private. Synthetic test keys are intentional fixtures, not credentials.
4. Confirm tests/build and the local-clone reproduction evidence. A public GitHub clone is a separate check after publication.
5. Owner chooses account/organization, repository name, visibility, license ownership, and intended branch. Prepare a concrete URL; do not infer one from local identity.

Only AFTER explicit owner approval, the intended commands are `git remote add origin <approved-credential-free-url>` and `git push -u origin <approved-branch>`. These are proposals, not executed commands. Use a normal authenticated Git credential manager, never tokens in URLs or shell arguments. Re-check the public tree and GitHub's Apache license detection afterward.

Firebase setup/deployment, live G2 transmission, paid services, video upload and Devpost submission require separate authorization. Do not bundle them into Git publication approval. G1's existing 3/3 proof must not be repeated.
