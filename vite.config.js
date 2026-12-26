import { defineConfig } from 'vite';

// `base` relativa: dist/ funciona desde cualquier carpeta de un servidor web.
export default defineConfig({
  base: './',
  server: { port: 4997 },
  preview: { port: 4997 },
  build: { target: 'es2022', chunkSizeWarningLimit: 1500 },
});
