const { getMapConfig } = require('../../../backend/config/mapConfig');
const { parseTileCoords, fetchCartoTile, MAX_ZOOM } = require('../../../backend/services/tileService');

const TILE_ROUTE_REGEX = /^\/api\/map\/tiles\/(\d+)\/(\d+)\/(\d+)\.png$/;

/**
 * Send a JSON response with consistent headers.
 */
function sendJson(res, statusCode, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store'
  });
  res.end(body);
}

/**
 * Handle /api/map/config and /api/map/tiles/:z/:x/:y.png requests.
 * Returns true if the request path matched a map API route.
 * @param {import('node:http').IncomingMessage} req
 * @param {import('node:http').ServerResponse} res
 * @param {string} pathname
 * @returns {Promise<boolean>}
 */
async function handleMapRequest(req, res, pathname) {
  if (pathname === '/api/map/config') {
    const { apiKey, style } = getMapConfig();
    if (!apiKey) {
      sendJson(res, 503, { error: 'Map tile service is not configured (missing CARTO_API_KEY)' });
      return true;
    }

    sendJson(res, 200, {
      style,
      maxZoom: MAX_ZOOM,
      tileUrlTemplate: '/api/map/tiles/{z}/{x}/{y}.png'
    });
    return true;
  }

  const tileMatch = pathname.match(TILE_ROUTE_REGEX);
  if (!tileMatch) {
    return false;
  }

  const coords = parseTileCoords(tileMatch[1], tileMatch[2], tileMatch[3]);
  if (!coords) {
    sendJson(res, 400, { error: 'Invalid tile coordinates' });
    return true;
  }

  const config = getMapConfig();
  if (!config.apiKey) {
    sendJson(res, 503, { error: 'Map tile service is not configured (missing CARTO_API_KEY)' });
    return true;
  }

  try {
    const tile = await fetchCartoTile(coords, config);
    res.writeHead(200, {
      'Content-Type': tile.contentType,
      'Cache-Control': 'public, max-age=86400'
    });
    res.end(tile.buffer);
  } catch {
    sendJson(res, 502, { error: 'Failed to load map tile' });
  }
  return true;
}

module.exports = {
  handleMapRequest
};
