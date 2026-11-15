import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// During development:
//   React runs on http://localhost:5173 (Vite)
//   The API runs on http://localhost:3000 (Express)
// The proxy forwards every /api request to Express, so the browser sees ONE
// address and the login cookie works without any CORS setup.
export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    proxy: {
      '/api': process.env.API_URL || 'http://localhost:3000'
    },
    // allow importing the contract ABI from ../shared
    fs: { allow: ['..'] }
  },
  build: {
    // viem (the blockchain library) is fairly big; this just silences the size warning
    chunkSizeWarningLimit: 1000
  }
});
