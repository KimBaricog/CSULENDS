import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  // One stylesheet for every page, so the order of the styles never depends on which page opened first.
  build: { cssCodeSplit: false },
  define: {
    // Shown in Settings > About, and added to problem reports.
    __BUILD_DATE__: JSON.stringify(new Date().toISOString().slice(0, 10)),
  },
})
