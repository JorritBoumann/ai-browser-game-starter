import { defineConfig } from 'vite';

export default defineConfig({
  // Relative URLs only. The build then works from any folder, on any host and
  // inside an iframe, which is how every game portal serves a game.
  base: './',
  server: { host: '127.0.0.1', port: 5173, strictPort: true },
  preview: { host: '127.0.0.1', port: 4173, strictPort: true },
  build: {
    target: 'es2022',
    sourcemap: true,
    chunkSizeWarningLimit: 1200,
  },
});
