// Read-only credential and license inventory. Never prints matched values.
import fs from 'node:fs'
import path from 'node:path'
import { execFileSync } from 'node:child_process'
const root = process.cwd()
const git = (...args) => execFileSync('git', args, { cwd: root, maxBuffer: 128 * 1024 * 1024, windowsHide: true })
const env = Object.fromEntries((fs.existsSync('.env.local') ? fs.readFileSync('.env.local', 'utf8') : '').split(/\r?\n/).map((line) => line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/)).filter(Boolean).map((m) => [m[1], m[2].replace(/^["']|["']$/g, '')]))
const secrets = Object.entries(env).filter(([key, value]) => /TOKEN|SECRET|PASSWORD|API_KEY/.test(key) && value.length >= 8)
const patterns = {
  firebaseKey: /AIza[0-9A-Za-z_-]{20,}/,
  privateKey: /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/,
  serviceAccount: /"type"\s*:\s*"service_account"/,
  githubToken: /\b(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{20,}\b|github_pat_[A-Za-z0-9_]{20,}/,
  awsKey: /\bAKIA[0-9A-Z]{16}\b/,
  slackToken: /\bxox[baprs]-[A-Za-z0-9-]{10,}\b/,
  openAiKey: /\bsk-(?:proj-)?[A-Za-z0-9_-]{20,}\b/,
}
const tracked = git('ls-files', '-z').toString('utf8').split('\0').filter(Boolean)
const untracked = git('ls-files', '--others', '--exclude-standard', '-z').toString('utf8').split('\0').filter(Boolean)
function walk(dir, skip = new Set()) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    if (skip.has(entry.name) || entry.isSymbolicLink()) return []
    const file = path.join(dir, entry.name)
    return entry.isDirectory() ? walk(file, skip) : [file]
  })
}
const files = walk(root, new Set(['.git', 'node_modules', 'backups']))
const knownHits = (buffer) => secrets.filter(([, value]) => buffer.includes(Buffer.from(value))).map(([key]) => key)
const genericHits = (buffer) => Object.entries(patterns).filter(([, pattern]) => pattern.test(buffer.toString('utf8'))).map(([key]) => key)
const fileFindings = files.flatMap((file) => {
  const relative = path.relative(root, file).replaceAll('\\', '/')
  const bytes = fs.readFileSync(file)
  const known = knownHits(bytes)
  const generic = genericHits(bytes)
  return known.length || generic.length ? [{ path: relative, scope: tracked.includes(relative) ? 'tracked' : untracked.includes(relative) ? 'untracked' : 'ignored', known, generic }] : []
})
const objects = git('cat-file', '--batch-all-objects', '--batch-check=%(objectname) %(objecttype)').toString('utf8').trim().split(/\r?\n/).map((line) => line.split(' ')).filter(([, kind]) => kind === 'blob')
const historyFindings = []
for (const [oid] of objects) {
  const bytes = git('cat-file', 'blob', oid)
  const known = knownHits(bytes)
  const generic = genericHits(bytes)
  if (known.length || generic.length) historyFindings.push({ oid, known, generic })
}
const lock = JSON.parse(fs.readFileSync('package-lock.json', 'utf8'))
const packages = Object.entries(lock.packages).filter(([location]) => location).map(([location, entry]) => {
  const manifestPath = path.join(root, location, 'package.json')
  const manifest = fs.existsSync(manifestPath) ? JSON.parse(fs.readFileSync(manifestPath, 'utf8')) : {}
  const dir = path.join(root, location)
  const licenseFiles = fs.existsSync(dir) ? fs.readdirSync(dir).filter((name) => /^(LICENSE|LICENCE|COPYING|NOTICE)(\.|$)/i.test(name)) : []
  return { path: location, name: manifest.name ?? location.split('node_modules/').at(-1), version: entry.version, license: manifest.license ?? entry.license ?? 'UNVERIFIED', dev: entry.dev === true, installed: fs.existsSync(manifestPath), licenseFiles }
})
const report = {
  date: new Date().toISOString(), head: git('rev-parse', 'HEAD').toString().trim(),
  tracked: tracked.length, untracked: untracked.length, scannedWorkingFiles: files.length, scannedHistoryBlobs: objects.length,
  trackedEnvFiles: tracked.filter((file) => /(^|\/)\.env/.test(file)),
  configuredSecretNames: secrets.map(([key]) => key),
  findings: fileFindings, historyFindings,
  licenseCounts: packages.reduce((out, p) => { const key = typeof p.license === 'string' ? p.license : JSON.stringify(p.license); out[key] = (out[key] ?? 0) + 1; return out }, {}),
  packages,
  limits: 'Exact configured values and common credential patterns, including all local Git blobs. Not a mathematical guarantee. Ignored backups are preserved privately and excluded from the publication candidate; node_modules is inventoried for licenses. Firebase web config in dist is public client configuration, not a Gemini server key. No matched value is emitted.',
}
if (process.env.AUDIT_REPORT) fs.writeFileSync(process.env.AUDIT_REPORT, JSON.stringify(report, null, 2) + '\n')
console.log(JSON.stringify({ ...report, packages: `${packages.length} lockfile entries inventoried; details in AUDIT_REPORT` }, null, 2))
