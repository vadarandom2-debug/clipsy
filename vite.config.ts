import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { resolve } from 'node:path'

export default defineConfig({
  // relative paths so the site works under any sub-path (GitHub Pages serves it at /clipsy/)
  base: './',
  plugins: [
    react(),
    {
      // match Vercel's cleanUrls in dev: /editor -> /editor.html
      name: 'clean-urls',
      configureServer(server) {
        server.middlewares.use((req, _res, next) => {
          if (req.url === '/editor' || req.url?.startsWith('/editor?')) req.url = req.url.replace('/editor', '/editor.html');
          next();
        });
      },
    },
  ],
  build: {
    rollupOptions: {
      input: { main: resolve(import.meta.dirname, 'index.html'), editor: resolve(import.meta.dirname, 'editor.html') },
    },
  },
})
