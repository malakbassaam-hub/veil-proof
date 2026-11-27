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
  for (const file of ['.env.example', '.gitignore', '.firebaserc', 'firebase.json', 'LICENSE', 'NOTICE', 'README.md', 'src/main.js', 'test/privacy.test.js', 'package-lock.json']) {
    assert.equal(publicationExclusion(file), null, file)
  }
})


test('new publication trees exclude private technical reports and captures while keeping public verification instructions',()=>{
 for(const file of ['docs/reports/2026-11-26-private.md','docs/reports/evidence/capture.json','docs/qa/QA.md','docs/NANO-BROKER-RECOVERY-2026-11-24.md','docs/TECHNICAL-RESOLUTION-2026-11-26.md','docs/T7-CAPTURE-AND-INTEGRATION-2026-11-24.md'])assert.equal(publicationExclusion(file),'PRIVATE_TECHNICAL_REPORT',file)
 for(const file of ['docs/VERIFICATION.md','docs/DISCLOSURE.md','src/local-analysis.js','test/local-analysis.test.js'])assert.equal(publicationExclusion(file),null,file)
})
