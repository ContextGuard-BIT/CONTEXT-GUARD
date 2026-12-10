import { cwd } from 'node:process'
import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import { developmentApiProxy } from './src/services/apiConfig.js'
import { confirmedAnalysisContract } from './src/services/apiContract.js'

export default defineConfig(({ command, mode, isPreview }) => ({
  plugins: [react()],
  cacheDir: mode === 'admin-preview' || mode === 'results-preview' ? `node_modules/.vite-${mode}` : undefined,
  define: {
    'import.meta.env.CONTEXTGUARD_DEV_SERVER': command === 'serve' && !isPreview,
  },
  server: {
    port: 5173,
    proxy: developmentApiProxy(loadEnv(mode, cwd(), ['VITE_', 'API_PROXY_TARGET']), confirmedAnalysisContract),
  },
}))
