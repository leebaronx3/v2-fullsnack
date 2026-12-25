import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

const api = process.env.API_PROXY || 'http://localhost:3100'

export default defineConfig({
  plugins: [react()],
  server: { port: 3000, proxy: { '/api': api, '/public': api } },
  preview: { port: 3000, proxy: { '/api': api, '/public': api } }
})
