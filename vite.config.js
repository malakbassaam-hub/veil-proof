import { defineConfig, loadEnv } from 'vite'

export default defineConfig(({ command, mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const debugToken = command === 'serve' ? String(env.APPCHECK_DEBUG_TOKEN || '') : ''

  return {
    define: {
      __APPCHECK_DEBUG_TOKEN__: JSON.stringify(debugToken),
    },
  }
})
