import { defineConfig, loadEnv } from 'vite'
import { readFileSync } from 'node:fs'

export default defineConfig(({ command, mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const debugToken = command === 'serve' ? String(env.APPCHECK_DEBUG_TOKEN || '') : ''

  return {
    plugins: [{
      name: 'retain-distribution-notices',
      apply: 'build',
      generateBundle() {
        for (const [source, fileName] of [['LICENSE', 'LICENSE.txt'], ['NOTICE', 'NOTICE.txt'], ['docs/THIRD-PARTY-NOTICES.txt', 'THIRD-PARTY-NOTICES.txt']]) {
          this.emitFile({ type: 'asset', fileName, source: readFileSync(new URL(source, import.meta.url), 'utf8') })
        }
      },
    }],
    define: {
      __APPCHECK_DEBUG_TOKEN__: JSON.stringify(debugToken),
    },
  }
})
