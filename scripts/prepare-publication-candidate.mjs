// Offline filtered export into a NEW local repository. Original Git is read-only.
import fs from 'node:fs'
import path from 'node:path'
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { publicationExclusion, UNVERIFIED_ASSETS, REVIEWED_ASSETS } from './publication-policy.js'

const source = fs.realpathSync(process.cwd())
const destination = path.resolve(process.argv[2] ?? '')
if (!process.argv[2] || fs.existsSync(destination)) throw new Error('An unused destination outside the source repository is required')
const sourcePrefix = source.toLowerCase() + path.sep
if (destination.toLowerCase() === source.toLowerCase() || destination.toLowerCase().startsWith(sourcePrefix)) throw new Error('Candidate must be outside the original repository')
const git = (cwd, ...args) => execFileSync('git', args, { cwd, windowsHide: true, maxBuffer: 128 * 1024 * 1024 })
if (fs.realpathSync(git(source, 'rev-parse', '--show-toplevel').toString().trim()).toLowerCase() !== source.toLowerCase()) throw new Error('Run from the original repository root')
const commit = git(source, 'rev-parse', 'HEAD').toString().trim()
const hash = (bytes) => createHash('sha256').update(bytes).digest('hex')
const envText = fs.existsSync(path.join(source, '.env.local')) ? fs.readFileSync(path.join(source, '.env.local'), 'utf8') : ''
const privateValues = [...envText.matchAll(/^\s*(\w*(?:TOKEN|SECRET|PASSWORD|API_KEY)\w*)\s*=\s*(.*?)\s*$/gm)]
  .map((match) => match[2].replace(/^["']|["']$/g, '')).filter((value) => value.length >= 8)
const paths = git(source, 'ls-tree', '-rz', '--name-only', commit).toString('utf8').split('\0').filter(Boolean)
fs.mkdirSync(destination, { recursive: false })
const copied = []
const excluded = []
for (const file of paths) {
  const reason = publicationExclusion(file)
  if (reason) { excluded.push({ path: file, reason }); continue }
  const bytes = git(source, 'show', `${commit}:${file}`)
  if (privateValues.some((value) => bytes.includes(Buffer.from(value)))) throw new Error(`Configured private value found; export stopped at ${file}`)
  const target = path.join(destination, file)
  fs.mkdirSync(path.dirname(target), { recursive: true })
  fs.writeFileSync(target, bytes)
  copied.push({ path: file, sourceSHA256: hash(bytes) })
}

const notice = `# Filtered publication review snapshot\n\nPrepared offline from original commit \`${commit}\`. This is a NEW repository with no imported original Git objects, parent commits or remotes. The original repository, full history, private backup and pre-existing-code disclosure are retained. A new snapshot root is not a claim that the project was created today.\n\nFive unknown-rights assets and the private planning DOCX are excluded from this tree and its entire history. Asset names in historical reports refer to the preserved original archive, not files shipped here. See docs/PUBLICATION-PROVENANCE.json for the exact filter and source manifest. The original asset-rights blocker is resolved by exclusion for this candidate only.\n\nOwner approval is still required for project/code rights, the disclosed snapshot-history approach, account/repository/visibility and any subsequent publication. No remote, push, deployment, Firebase change or model call was made. Original chronological reports can describe older blockers; this candidate note describes the filtered distribution.\n`
fs.writeFileSync(path.join(destination, 'PUBLICATION-CANDIDATE.md'), notice)
const readmePath = path.join(destination, 'README.md')
fs.writeFileSync(readmePath, '> Publication review snapshot: see [PUBLICATION-CANDIDATE.md](PUBLICATION-CANDIDATE.md). Unknown-rights assets and original Git history are excluded; the private original and accurate chronology remain preserved. Nothing is published.\n\n' + fs.readFileSync(readmePath, 'utf8'))
fs.appendFileSync(path.join(destination, 'docs/DISCLOSURE.md'), '\n## Filtered publication snapshot\n\nThis distribution is an isolated filtered snapshot. Original commit IDs above document real chronology; their original objects remain in the private source archive and were not imported here. Five unverified graphics and the private planning DOCX are omitted. The new root commit is preparation metadata, not the date the underlying work was authored. See PUBLICATION-CANDIDATE.md and PUBLICATION-PROVENANCE.json.\n')
const provenance = {
  schema: 'veil-proof-publication-projection/v1', preparedAt: new Date().toISOString(), sourceCommit: commit,
  strategy: 'Filtered committed snapshot into independent git init; no original object database or ancestry copied',
  sourceHistoryPreserved: true, importedOriginalHistory: false, newNetworkCalls: 0,
  unverifiedAssetsExcluded: UNVERIFIED_ASSETS, reviewedAssetsIncluded: REVIEWED_ASSETS, excluded, copied,
  adaptedDocuments: ['README.md', 'docs/DISCLOSURE.md', 'PUBLICATION-CANDIDATE.md', 'docs/PUBLICATION-PROVENANCE.json'],
  ownerApproval: 'REQUIRED_BEFORE_PUBLICATION',
}
fs.writeFileSync(path.join(destination, 'docs/PUBLICATION-PROVENANCE.json'), JSON.stringify(provenance, null, 2) + '\n')
git(destination, '-c', 'core.hooksPath=NUL', 'init', '-b', 'publication-review')
git(destination, 'add', '--all')
git(destination, '-c', 'core.hooksPath=NUL', '-c', 'commit.gpgsign=false', '-c', 'user.name=VEIL PROOF publication preparation', '-c', 'user.email=publication-prep@users.noreply.local', 'commit', '-m', 'Prepare filtered VEIL PROOF review snapshot; original chronology disclosed')
const candidateCommit = git(destination, 'rev-parse', 'HEAD').toString().trim()
const ancestorCount = Number(git(destination, 'rev-list', '--count', '--all').toString().trim())
if (ancestorCount !== 1 || git(destination, 'rev-list', '--parents', '-1', 'HEAD').toString().trim().split(' ').length !== 1) throw new Error('Candidate unexpectedly inherited history')
if (git(destination, 'remote').toString().trim()) throw new Error('Candidate unexpectedly has a remote')
const blobs = git(destination, 'cat-file', '--batch-all-objects', '--batch-check=%(objectname) %(objecttype)').toString().trim().split(/\r?\n/).map((line) => line.split(' ')).filter(([, type]) => type === 'blob')
const excludedHashes = [...UNVERIFIED_ASSETS, 'docs/VEIL-PROOF-Master-Plan.docx']
  .filter((file) => paths.includes(file))
  .map((file) => hash(git(source, 'show', `${commit}:${file}`)))
for (const [oid] of blobs) {
  const bytes = git(destination, 'cat-file', 'blob', oid)
  if (excludedHashes.includes(hash(bytes))) throw new Error('Excluded asset bytes found in candidate objects')
  if (privateValues.some((value) => bytes.includes(Buffer.from(value)))) throw new Error('Configured private value found in candidate object database')
}
const summary = { destination, sourceCommit: commit, candidateCommit, originalHistoryImported: false, commits: ancestorCount, remotes: 0, copiedFiles: copied.length, excluded, scannedCandidateBlobs: blobs.length, excludedAssetBlobHits: 0, configuredSecretBlobHits: 0, ownerApprovalRequired: true }
fs.writeFileSync(destination + '.preparation.json', JSON.stringify(summary, null, 2) + '\n')
console.log(JSON.stringify(summary, null, 2))
