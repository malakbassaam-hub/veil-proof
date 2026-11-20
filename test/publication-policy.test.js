import assert from 'node:assert/strict'
import test from 'node:test'
import { publicationExclusion, REVIEWED_ASSETS, UNVERIFIED_ASSETS } from '../scripts/publication-policy.js'

test('publication policy fails closed for unverified and newly introduced artwork', () => {
  for (const file of [...UNVERIFIED_ASSETS, 'public/new-image.png', 'public/new-logo.svg', 'docs/new-font.woff2']) {
    assert.ok(publicationExclusion(file), file)
  }
  for (const file of REVIEWED_ASSETS) assert.equal(publicationExclusion(file), null)
})

test('publication export refuses private/generated paths and traversal while retaining source and license', () => {
  for (const file of ['.env.local', '.env', '.npmrc', 'dist/index.html', '.git/config', '../private.txt', 'docs/~$report.md', 'docs/VEIL-PROOF-Master-Plan.docx']) {
    assert.ok(publicationExclusion(file), file)
  }
  for (const file of ['.env.example', '.gitignore', 'LICENSE', 'README.md', 'src/main.js', 'test/privacy.test.js', 'package-lock.json']) {
    assert.equal(publicationExclusion(file), null, file)
  }
})
