import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    host: process.env.KRONOS_HOST || '127.0.0.1',
    strictPort: true,
    // The browser talks to the API through this proxy, so no CORS setup is needed.
    // xfwd appends the real client address to X-Forwarded-For: the API (trust proxy = loopback)
    // rate-limits logins by that address, so a client cannot spoof its own header.
    proxy: { '/api': { target: process.env.KRONOS_API || 'http://127.0.0.1:3000', xfwd: true } },
  },
});
