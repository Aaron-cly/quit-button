import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:8787',
        changeOrigin: true,
      },
      '/ws': {
        target: 'ws://127.0.0.1:8787',
        ws: true,
      },
      '/sitemap.xml': {
        target: 'http://127.0.0.1:8787',
        changeOrigin: true,
      },
      '^/(?:en|EN|zh-tw|zh-TW|zh-hk|zh-HK)/(?:pulse|about|templates)(?:/.*)?$': {
        target: 'http://127.0.0.1:8787',
        changeOrigin: true,
        autoRewrite: true,
      },
      '^/(?:pulse|about|templates)(?:/.*)?$': {
        target: 'http://127.0.0.1:8787',
        changeOrigin: true,
        autoRewrite: true,
      },
    },
  },
});
