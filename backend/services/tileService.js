const https = require('node:https');

const MAX_ZOOM = 19;
const UPSTREAM_TIMEOUT_MS = 15000;
const MAX_CACHE_ENTRIES = 256;

const cartoAgent = new https.Agent({
  keepAlive: true,
  maxSockets: 6
});

const tileCache = new Map();

/**
 * Parse and validate XYZ slippy-map tile coordinates.
 * @param {string|number} zRaw
 * @param {string|number} xRaw
 * @param {string|number} yRaw
 * @returns {{ z: number, x: number, y: number } | null}
 */
function parseTileCoords(zRaw, xRaw, yRaw) {
  const z = Number(zRaw);
  const x = Number(xRaw);
  const y = Number(yRaw);

  if (!Number.isInteger(z) || !Number.isInteger(x) || !Number.isInteger(y)) {
    return null;
  }
  if (z < 0 || z > MAX_ZOOM) {
    return null;
  }

  const maxCoord = Math.pow(2, z);
  if (x < 0 || x >= maxCoord || y < 0 || y >= maxCoord) {
    return null;
  }

  return { z, x, y };
}

/**
 * Build the upstream CARTO raster tile URL without exposing the key to callers.
 * @param {{ z: number, x: number, y: number }} coords
 * @param {string} style
 * @param {string} apiKey
 * @returns {string}
 */
function buildCartoTileUrl(coords, style, apiKey) {
  if (!apiKey) {
    throw new Error('CARTO_API_KEY is not configured');
  }

  const pathPrefix = style === 'voyager' ? 'rastertiles/voyager' : style;
  return `https://basemaps.cartocdn.com/${pathPrefix}/${coords.z}/${coords.x}/${coords.y}.png?key=${encodeURIComponent(apiKey)}`;
}

/**
 * Perform a single HTTPS GET over IPv4 keep-alive sockets to avoid dual-stack stalls.
 * @param {string} url
 * @returns {Promise<{ status: number, contentType: string, buffer: Buffer }>}
 */
function requestTileOnce(url) {
  return new Promise((resolve, reject) => {
    const req = https.get(
      url,
      {
        agent: cartoAgent,
        family: 4,
        timeout: UPSTREAM_TIMEOUT_MS
      },
      (res) => {
        const chunks = [];
        res.on('data', (chunk) => chunks.push(chunk));
        res.on('end', () => {
          const buffer = Buffer.concat(chunks);
          if (res.statusCode < 200 || res.statusCode >= 300) {
            const err = new Error(`Upstream tile request failed with status ${res.statusCode}`);
            err.statusCode = res.statusCode;
            reject(err);
            return;
          }
          resolve({
            status: res.statusCode,
            contentType: res.headers['content-type'] || 'image/png',
            buffer
          });
        });
      }
    );

    req.on('timeout', () => {
      req.destroy(new Error('Upstream tile request timed out'));
    });

    req.on('error', reject);
  });
}

function cacheTile(cacheKey, tile) {
  if (tileCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = tileCache.keys().next().value;
    tileCache.delete(oldestKey);
  }
  tileCache.set(cacheKey, tile);
}

/**
 * Fetch a raster tile PNG buffer from CARTO with in-memory caching and one retry.
 * @param {{ z: number, x: number, y: number }} coords
 * @param {{ style: string, apiKey: string }} config
 * @returns {Promise<{ status: number, contentType: string, buffer: Buffer }>}
 */
async function fetchCartoTile(coords, config) {
  const cacheKey = `${config.style}:${coords.z}/${coords.x}/${coords.y}`;
  const cached = tileCache.get(cacheKey);
  if (cached) {
    return cached;
  }

  const url = buildCartoTileUrl(coords, config.style, config.apiKey);

  let lastError;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const tile = await requestTileOnce(url);
      cacheTile(cacheKey, tile);
      return tile;
    } catch (error) {
      lastError = error;
      if (error && (error.statusCode === 401 || error.statusCode === 403 || error.statusCode === 404)) {
        break;
      }
    }
  }

  throw lastError;
}

module.exports = {
  MAX_ZOOM,
  parseTileCoords,
  buildCartoTileUrl,
  fetchCartoTile
};
