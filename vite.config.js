import { defineConfig } from 'vite';

export default defineConfig({
  // Relative base so the build can be hosted from any sub-path (CDN, GitHub Pages, etc.)
  base: './',
  server: {
    host: true,
    open: true,
  },
  build: {
    target: 'esnext',
    assetsInlineLimit: 0, // keep large textures as separate files for caching
  },
});
