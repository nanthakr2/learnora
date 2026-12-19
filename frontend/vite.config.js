import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [
    react(),
    {
      name: 'local-portal-hosts',
      configureServer(server) {
        server.middlewares.use((req, res, next) => {
          const hostname = String(req.headers.host || '').split(':')[0].toLowerCase();
          const pathname = String(req.url || '/').split('?')[0];
          if (pathname === '/' && hostname === 'student.localhost') {
            res.statusCode = 302;
            res.setHeader('Location', '/login');
            res.end();
            return;
          }
          if (pathname === '/' && hostname === 'admin.localhost') {
            res.statusCode = 302;
            res.setHeader('Location', '/admin-login');
            res.end();
            return;
          }
          next();
        });
      }
    }
  ],
  server: {
    host: '0.0.0.0',
    port: 5173,
    strictPort: true,
    allowedHosts: ['localhost', '.localhost'],
    proxy: { '/api': { target: 'http://127.0.0.1:5000', changeOrigin: true } }
  }
});
