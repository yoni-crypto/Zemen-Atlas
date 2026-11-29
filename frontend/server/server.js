const http = require('node:http');
const fs = require('node:fs');
const fsp = require('node:fs/promises');
const path = require('node:path');
const zlib = require('node:zlib');

const { loadFrontendEnv } = require('./config/env');
const { resolveSafeStaticPath, getFileMetadata } = require('./utils/staticFiles');
const { handleMapRequest } = require('./controllers/mapProxyController');

const FRONTEND_ROOT = path.resolve(__dirname, '..');
loadFrontendEnv(FRONTEND_ROOT);

const DEFAULT_PORT = Number(process.env.PORT) || 3000;

/**
 * Apply baseline HTTP security headers to every response.
 */
function setSecurityHeaders(res) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
}

/**
 * Serve static files from the frontend directory with optional gzip compression.
 */
async function serveStaticFile(req, res, pathname) {
  let targetPath = resolveSafeStaticPath(FRONTEND_ROOT, pathname);
  if (!targetPath) {
    res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Forbidden');
    return;
  }

  try {
    let stats = await fsp.stat(targetPath);
    if (stats.isDirectory()) {
      targetPath = path.join(targetPath, 'index.html');
      stats = await fsp.stat(targetPath);
    }

    const { contentType, compressible } = getFileMetadata(targetPath);
    const acceptEncoding = req.headers['accept-encoding'] || '';
    const useGzip = compressible && /\bgzip\b/i.test(acceptEncoding);

    const headers = {
      'Content-Type': contentType,
      'Cache-Control': 'no-cache'
    };

    if (useGzip) {
      headers['Content-Encoding'] = 'gzip';
      headers['Vary'] = 'Accept-Encoding';
      res.writeHead(200, headers);
      fs.createReadStream(targetPath).pipe(zlib.createGzip()).pipe(res);
      return;
    }

    headers['Content-Length'] = stats.size;
    res.writeHead(200, headers);
    fs.createReadStream(targetPath).pipe(res);
  } catch (error) {
    if (error && error.code === 'ENOENT') {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Not Found');
      return;
    }
    res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Internal Server Error');
  }
}

/**
 * Create the frontend HTTP server instance.
 */
function createFrontendServer() {
  return http.createServer(async (req, res) => {
    setSecurityHeaders(res);

    if (req.method !== 'GET' && req.method !== 'HEAD') {
      res.writeHead(405, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Method Not Allowed');
      return;
    }

    try {
      const requestUrl = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
      const handled = await handleMapRequest(req, res, requestUrl.pathname);
      if (handled) {
        return;
      }

      await serveStaticFile(req, res, requestUrl.pathname);
    } catch {
      if (!res.headersSent) {
        res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
      }
      res.end('Internal Server Error');
    }
  });
}

if (require.main === module) {
  const server = createFrontendServer();
  server.listen(DEFAULT_PORT, () => {
    console.log(`Frontend server running at http://localhost:${DEFAULT_PORT}`);
  });
}

module.exports = {
  createFrontendServer
};
