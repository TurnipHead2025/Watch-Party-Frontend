// AIUI dev server settings (port 5174): forwards backend requests to WPAserver on port 5001.

import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/ to use on mobile with chatGPT API
export default defineConfig({
  plugins: [react()],
  test: { environment: "jsdom" },
  server: {
    port: 5174,
    proxy: {
      '/auth': 'http://localhost:5001',
      '/history': 'http://localhost:5001',
      '/chat': 'http://localhost:5001',
      '/speak': 'http://localhost:5001',
      // WPAserver checks sign-in and forwards to Spring as the signed-in profile.
      '/watch-party-api': 'http://localhost:5001',
    }
  }
});
