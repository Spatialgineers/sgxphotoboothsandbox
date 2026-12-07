import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProd = process.env.NODE_ENV === 'production';

// Strict allowlist of official Spatialgineers asset origins & safe prefixes
const ALLOWED_HOSTS = new Map<string, string[]>([
  [
    'summit.spatialgineers.com',
    [
      '/characters/',
      '/models/',
      '/brand/',
      '/holo/',
      '/icons/',
      '/pilot/',
      '/textures/',
      '/previews/',
      '/audio/',
    ],
  ],
  ['cdn.spatialgineers.com', ['/3D%20Branding/', '/3D Branding/', '/Branding/']],
  ['static.wixstatic.com', ['/3d/']],
]);

const assetCache = new Map<string, { buffer: Buffer; contentType: string; ts: number }>();
const CACHE_TTL_MS = 1000 * 60 * 30; // 30 minutes

function validateAssetUrl(rawUrl: string): URL | null {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:') return null;
    const allowedPrefixes = ALLOWED_HOSTS.get(parsed.hostname);
    if (!allowedPrefixes) return null;
    const decodedPath = decodeURIComponent(parsed.pathname);
    if (decodedPath.includes('..')) return null;
    const ok = allowedPrefixes.some(
      (prefix) => parsed.pathname.startsWith(prefix) || decodedPath.startsWith(prefix),
    );
    return ok ? parsed : null;
  } catch {
    return null;
  }
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  // CORS-safe allowlisted proxy for official Spatialgineers 3D GLB & brand assets
  app.get('/api/sgx-asset', async (req, res) => {
    const rawUrl = typeof req.query.url === 'string' ? req.query.url : '';
    const validated = validateAssetUrl(rawUrl);
    if (!validated) {
      res.status(400).json({ error: 'Asset URL is not in the official SGX allowlist.' });
      return;
    }

    const cacheKey = validated.toString();
    const cached = assetCache.get(cacheKey);
    if (cached && Date.now() - cached.ts < CACHE_TTL_MS) {
      res.setHeader('Content-Type', cached.contentType);
      res.setHeader('Cache-Control', 'public, max-age=3600');
      res.setHeader('Access-Control-Allow-Origin', '*');
      res.send(cached.buffer);
      return;
    }

    try {
      const upstream = await fetch(cacheKey, {
        headers: { 'User-Agent': 'SGX-VCommerce/2.0' },
        signal: AbortSignal.timeout(15000),
      });
      if (!upstream.ok) {
        res.status(upstream.status).json({ error: `Upstream returned ${upstream.status}` });
        return;
      }
      const contentType = upstream.headers.get('content-type') || 'application/octet-stream';
      const arrayBuf = await upstream.arrayBuffer();
      const buffer = Buffer.from(arrayBuf);

      if (buffer.byteLength <= 10 * 1024 * 1024) {
        assetCache.set(cacheKey, { buffer, contentType, ts: Date.now() });
      }

      res.setHeader('Content-Type', contentType);
      res.setHeader('Cache-Control', 'public, max-age=3600');
      res.setHeader('Access-Control-Allow-Origin', '*');
      res.send(buffer);
    } catch (err) {
      res.status(502).json({ error: 'Unable to fetch SGX asset.' });
    }
  });

  // Health endpoint
  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', platform: 'SGX V-Commerce' });
  });

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`SGX V-Commerce server listening on http://localhost:${PORT}`);
  });
}

startServer();
