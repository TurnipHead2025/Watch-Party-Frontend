// Standalone app dev server settings (port 5175): forwards /api and /ghost to WPAserver.

import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5175,
    proxy: {
      // Playback goes through WPAserver, which uses your AIUI sign-in to pick the profile.
      '/api': {
        target: 'http://localhost:5001',
        rewrite: (path) => path.replace(/^\/api/, '/watch-party-api'),
      },
      '/ghost': {
        target: 'http://localhost:5001',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/ghost/, ''),
      },
    },
  },
})
