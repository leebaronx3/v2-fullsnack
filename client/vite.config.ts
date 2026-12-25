import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

const api = process.env.API_PROXY || 'http://localhost:3100';
const proxy = { '/api': api, '/public': api };

// The @shared types are only ever imported as types, so Vite never has to resolve them.
export default defineConfig({
  plugins: [react()],
  // three.js is about 570 kB. It is loaded on its own, only on pages that show a 3D bag.
  build: { chunkSizeWarningLimit: 600 },
  server: { port: 3000, proxy },
  preview: { port: 3000, proxy },
});
