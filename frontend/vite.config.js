import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    port: 3000,
    proxy: {
      '/api': {
        target: 'https://clientportalproduction.up.railway.app',
        changeOrigin: true,
      },
      },
    },
    build: {
      outDir: 'dist', // Vercel will serve from this
  },
})
