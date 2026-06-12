import { defineConfig } from 'vite';

export default defineConfig({
  // relative base so the build works at the github.io subpath AND at crafted.cc
  base: './',
  server: {
    port: process.env.PORT ? Number(process.env.PORT) : 5173,
    strictPort: false
  }
});
