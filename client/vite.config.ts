import path from 'node:path';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

const api = process.env.API_PROXY || 'http://localhost:3100';
const proxy = { '/api': api, '/public': api };

export default defineConfig({
  // The live demo sits in a folder of a github.io address, not at its root.
  base: process.env.BASE_PATH || '/',
  plugins: [react()],
  resolve: { alias: { '@shared': path.join(import.meta.dirname, '../shared') } },
  // three.js is about 570 kB. It is loaded on its own, only on pages that show a 3D bag.
  build: { chunkSizeWarningLimit: 600 },
  server: { port: 3000, proxy },
  preview: { port: 3000, proxy },
});
