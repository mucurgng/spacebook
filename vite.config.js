import {defineConfig} from 'vite';
import {isAssetRequest} from './server/routing.js';

export default defineConfig({
  // Replace Vite's catch-all HTML fallback after the proxy and static middleware.
  appType: 'mpa',
  plugins: [{
    name: 'spacebook-routes',
    configureServer(server) {
      return () => server.middlewares.use((req, res, next) => {
        if (!['GET', 'HEAD'].includes(req.method)) return next();
        const {pathname} = new URL(req.url, 'http://localhost');
        let path;
        try {
          path = decodeURIComponent(pathname);
        } catch {
          res.writeHead(400).end();
          return;
        }
        if (!isAssetRequest(path)) req.url = '/index.html';
        next();
      });
    },
  }],
  server: {
    port: 5173,
    strictPort: true,
    proxy: {
      '/api': 'http://127.0.0.1:4173',
    },
  },
});
