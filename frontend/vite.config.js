import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    host: process.env.KRONOS_HOST || '127.0.0.1',
    strictPort: true,
    // The browser talks to the API through this proxy, so no CORS setup is needed.
    proxy: { '/api': { target: 'http://127.0.0.1:3000' } },
  },
});
