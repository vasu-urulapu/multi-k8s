import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react()],
  server: { port: 3000, host: true, proxy: { '/api': process.env.API_URL ?? 'http://localhost:5000' } },
});
