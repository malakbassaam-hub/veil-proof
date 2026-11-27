import path from 'node:path'

export const UNVERIFIED_ASSETS = Object.freeze([
  'src/assets/hero.png', 'src/assets/vite.svg', 'src/assets/javascript.svg',
  'public/favicon.svg', 'public/icons.svg',
])
export const REVIEWED_ASSETS = Object.freeze([
  'public/veil-proof.svg',
  'docs/screenshots/2026-11-20-sprint-2-desktop.png',
  'docs/screenshots/2026-11-20-sprint-2-mobile.png',
  'docs/screenshots/2026-11-20-sprint-2-workbench-mobile.png',
])

export function publicationExclusion(file) {
  if (file.startsWith('/') || file.includes('\\') || file.split('/').includes('..')) return 'UNSAFE_PATH'
  if (file.split('/').some((part) => ['.git', 'node_modules', 'dist', 'backups'].includes(part) || part.startsWith('~$'))) return 'PRIVATE_OR_GENERATED'
  if (['docs/reports/', 'docs/qa/', 'docs/NANO-BROKER-RECOVERY-', 'docs/TECHNICAL-BLOCKERS-', 'docs/TECHNICAL-RESOLUTION-', 'docs/T7-CAPTURE-'].some(prefix => file.startsWith(prefix))) return 'PRIVATE_TECHNICAL_REPORT'
  if (UNVERIFIED_ASSETS.includes(file)) return 'UNVERIFIED_ASSET_RIGHTS'
  if (file === 'docs/VEIL-PROOF-Master-Plan.docx') return 'PRIVATE_PLANNING_DOCUMENT'
  if (['.env.example', '.gitignore', '.firebaserc', 'LICENSE', 'NOTICE'].includes(file)) return null
  if (path.posix.basename(file).startsWith('.env') || path.posix.basename(file) === '.npmrc') return 'PRIVATE_CONFIGURATION'
  if (REVIEWED_ASSETS.includes(file)) return null
  if (['.js', '.mjs', '.css', '.html', '.md', '.txt', '.json'].includes(path.posix.extname(file))) return null
  return 'NOT_IN_REVIEWED_PUBLICATION_ALLOWLIST'
}
