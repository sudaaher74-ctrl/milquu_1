import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Builds src/entry-server.jsx for scripts/prerender-seo.js. Never deployed.
export default defineConfig({
  plugins: [react()],
  publicDir: false,
  ssr: { noExternal: ['react-helmet-async'] },
  build: { ssr: 'src/entry-server.jsx', outDir: 'dist-ssr', emptyOutDir: true },
})
