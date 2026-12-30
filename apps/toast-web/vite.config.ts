import { fileURLToPath, URL } from 'node:url';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  server: {
    port: 5173,
    proxy: { '/api': 'http://localhost:3000' },
  },
  test: {
    environment: 'jsdom',
    globals: true,
    include: ['test/**/*.test.{ts,tsx}'],
    env: {
      VITE_AZURE_TENANT_ID: '00000000-0000-4000-8000-000000000001',
      VITE_AZURE_CLIENT_ID: '00000000-0000-4000-8000-000000000002',
    },
    setupFiles: ['./test/setup.ts'],
  },
});
