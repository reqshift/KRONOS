import { buildApp } from './app.js';
import { config } from './config.js';

const host = process.env.HOST || '127.0.0.1'; // loopback only; the frontend proxies /api

buildApp().listen(config.port, host, () => {
  console.log(`KRONOS API on http://${host}:${config.port}/api${config.mockSso ? ' (MOCK_SSO on)' : ''}`);
});
