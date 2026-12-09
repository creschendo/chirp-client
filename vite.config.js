import { fileURLToPath, URL } from 'node:url';
import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// Port 5173 must match CLIENT_ORIGIN in chirp-service's .env, or CORS blocks the requests.
// '@' is src/, so imports read '@/components/ui/button' from anywhere (shadcn/ui's convention; see jsconfig.json).
export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  server: { port: 5173, strictPort: true },
  // Vitest (npm test): components render in jsdom; MSW (src/test/server.js) answers the API requests at the fetch level.
  // A fixed API URL so tests don't depend on a local .env.
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.js'],
    env: { VITE_API_URL: 'http://api.test' },
    restoreMocks: true,
  },
});
