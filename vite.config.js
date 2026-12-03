import { defineConfig } from 'vite';

// GitHub Pages serves the project at /<repo-name>/
export default defineConfig({
  base: '/Echoes-of-the-Ancients/',
  build: {
    outDir: 'dist',
    assetsInlineLimit: 0,
    chunkSizeWarningLimit: 1000,
  },
});
