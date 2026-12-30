import { readFileSync } from 'node:fs';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import tsconfigPaths from 'vite-tsconfig-paths';

// index.html at the repo root is the published GitHub Pages site.
// index.vite.html is the source entry used by `npm run dev` and `npm run build`.
export default defineConfig({
  plugins: [
    react(),
    tsconfigPaths(),
    {
      name: 'dev-index',
      apply: 'serve',
      transformIndexHtml: {
        order: 'pre',
        handler() {
          return readFileSync(new URL('./index.vite.html', import.meta.url), 'utf8');
        },
      },
    },
  ],
  base: './',
  build: { rollupOptions: { input: 'index.vite.html' } },
});
