import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';
import {handleTextbookPdfRequest} from './api/textbook-pdf';

function isBlockedInternalPath(rawUrl: string | undefined): boolean {
  const rawPath = (rawUrl || '').split('?')[0];
  let decoded = rawPath;
  try {
    decoded = decodeURIComponent(rawPath);
  } catch {
    return true;
  }
  const normalized = path.posix.normalize(decoded.replace(/\\+/g, '/'));
  return (
    normalized === '/storage' ||
    normalized.startsWith('/storage/') ||
    normalized === '/api' ||
    normalized.endsWith('/api/textbook-pdf.ts')
  );
}

export default defineConfig(() => {
  const rootDir = import.meta.dirname;
  return {
    base: process.env.VERCEL ? '/' : './',
    plugins: [
      react(),
      tailwindcss(),
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(rootDir, 'dist');
          const srcAssets = path.resolve(rootDir, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
        },
      },
      {
        name: 'serve-eduparent-api-and-export-zip',
        configureServer(server) {
          server.middlewares.use((req, res, next) => {
            const urlPath = (req.url || '').split('?')[0];
            if (isBlockedInternalPath(req.url)) {
              res.statusCode = 403;
              res.setHeader('Content-Type', 'application/json; charset=utf-8');
              res.setHeader('Cache-Control', 'no-store');
              res.end(JSON.stringify({ error: 'FORBIDDEN_DIRECT_STORAGE_ACCESS' }));
              return;
            }
            if (urlPath === '/api/textbook-pdf') {
              void handleTextbookPdfRequest(req, res);
              return;
            }
            if (urlPath !== '/EduParent-latest.zip' && urlPath !== '/EduParent-vercel.zip') {
              next();
              return;
            }
            const zipPath = path.resolve(
              rootDir,
              '.aistudio/artifacts/brain/42a04fb6-b07e-4a69-a928-77fa480ddf45/EduParent-latest.zip',
            );
            if (!fs.existsSync(zipPath)) {
              next();
              return;
            }
            const stat = fs.statSync(zipPath);
            res.statusCode = 200;
            res.setHeader('Content-Type', 'application/zip');
            res.setHeader('Content-Length', String(stat.size));
            res.setHeader('Content-Disposition', 'attachment; filename="EduParent-latest.zip"');
            res.setHeader('Cache-Control', 'no-store');
            fs.createReadStream(zipPath).pipe(res);
          });
        },
        configurePreviewServer(server) {
          server.middlewares.use((req, res, next) => {
            const urlPath = (req.url || '').split('?')[0];
            if (isBlockedInternalPath(req.url)) {
              res.statusCode = 403;
              res.setHeader('Content-Type', 'application/json; charset=utf-8');
              res.setHeader('Cache-Control', 'no-store');
              res.end(JSON.stringify({ error: 'FORBIDDEN_DIRECT_STORAGE_ACCESS' }));
              return;
            }
            if (urlPath === '/api/textbook-pdf') {
              void handleTextbookPdfRequest(req, res);
              return;
            }
            if (urlPath !== '/EduParent-latest.zip' && urlPath !== '/EduParent-vercel.zip') {
              next();
              return;
            }
            const zipPath = path.resolve(
              rootDir,
              '.aistudio/artifacts/brain/42a04fb6-b07e-4a69-a928-77fa480ddf45/EduParent-latest.zip',
            );
            if (!fs.existsSync(zipPath)) {
              next();
              return;
            }
            const stat = fs.statSync(zipPath);
            res.statusCode = 200;
            res.setHeader('Content-Type', 'application/zip');
            res.setHeader('Content-Length', String(stat.size));
            res.setHeader('Content-Disposition', 'attachment; filename="EduParent-latest.zip"');
            res.setHeader('Cache-Control', 'no-store');
            fs.createReadStream(zipPath).pipe(res);
          });
        },
      },
    ],
    // Pre-bundle pre-installed React hook libraries at boot so lazy discovery
    // with HMR disabled cannot split React across mismatched .vite/deps hashes.
    optimizeDeps: {
      include: ['react', 'react-dom', 'react-dom/client', 'lucide-react'],
    },
    resolve: {
      dedupe: ['react', 'react-dom'],
      alias: {
        '@': path.resolve(rootDir, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
      fs: {
        deny: ['.env', '.env.*', '**/storage/**'],
      },
    },
  };
});
