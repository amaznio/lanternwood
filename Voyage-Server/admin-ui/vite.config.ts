import path from 'node:path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// The Java server serves only files named like [a-z]+.(html|js|css) out of its jar (AdminServer.handle), so the build
// has fixed names (no hashes, one chunk) and goes straight into the server's resources, where Maven packs it.
export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: { alias: { '@': path.resolve(__dirname, 'src') } },
  css: { postcss: {} },   // Tailwind runs as a Vite plugin; and no postcss.config.js from a folder above this one is looked for
  server: { port: 5173, proxy: { '/api': process.env.ADMIN_API || 'http://localhost:8585' } },
  build: {
    outDir: '../src/main/resources/admin',
    emptyOutDir: true,
    cssCodeSplit: false,
    rollupOptions: {
      output: {
        inlineDynamicImports: true,
        entryFileNames: 'main.js',
        assetFileNames: (a) => (a.names?.some((n) => n.endsWith('.css')) ? 'admin.css' : '[name][extname]'),
      },
    },
  },
});
