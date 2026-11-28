import { defineConfig } from 'vite';

// 相对 base：既能部署在子域名根路径，也能部署在任何子目录下
export default defineConfig({
  base: './',
  build: {
    outDir: 'dist',
    assetsDir: 'static',
    sourcemap: false,
    target: 'es2022',
  },
  server: {
    port: 5173,
    open: false,
  },
  preview: {
    port: 4173,
  },
});
