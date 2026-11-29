const { getMapConfig } = require('../config/mapConfig');
const { parseTileCoords, fetchCartoTile, MAX_ZOOM } = require('../services/tileService');

/**
 * Return non-sensitive map configuration for the frontend.
 */
function getMapClientConfig(req, res) {
  const { apiKey, style } = getMapConfig();
  if (!apiKey) {
    return res.status(503).json({ error: 'Map tile service is not configured (missing CARTO_API_KEY)' });
  }

  return res.json({
    style,
    maxZoom: MAX_ZOOM,
    tileUrlTemplate: '/api/map/tiles/{z}/{x}/{y}.png'
  });
}

/**
 * Proxy a single CARTO map tile using the server-side API key.
 */
async function getMapTile(req, res) {
  try {
    const coords = parseTileCoords(req.params.z, req.params.x, req.params.y);
    if (!coords) {
      return res.status(400).json({ error: 'Invalid tile coordinates' });
    }

    const config = getMapConfig();
    if (!config.apiKey) {
      return res.status(503).json({ error: 'Map tile service is not configured (missing CARTO_API_KEY)' });
    }

    const tile = await fetchCartoTile(coords, config);
    res.set('Content-Type', tile.contentType);
    res.set('Cache-Control', 'public, max-age=86400');
    return res.send(tile.buffer);
  } catch (error) {
    return res.status(502).json({ error: 'Failed to load map tile' });
  }
}

module.exports = {
  getMapClientConfig,
  getMapTile
};
