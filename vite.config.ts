import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import vercel from './vercel.json';

// `npm run preview` sends the same security headers as the live site (vercel.json), so anything the
// Content-Security-Policy would block in production is blocked locally too.
const securityHeaders = Object.fromEntries(
  vercel.headers.flatMap((rule) => rule.headers.map(({ key, value }) => [key, value])),
);

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],
  optimizeDeps: {
    exclude: ['lucide-react'],
  },
  preview: {
    headers: securityHeaders,
  },
});
