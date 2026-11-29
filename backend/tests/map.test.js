const test = require('node:test');
const assert = require('node:assert/strict');

const { getMapConfig } = require('../config/mapConfig');
const { parseTileCoords, buildCartoTileUrl } = require('../services/tileService');

test('getMapConfig uses defaults and validates style allowlist', () => {
  const defaultCfg = getMapConfig({ CARTO_API_KEY: 'test_key' });
  assert.deepEqual(defaultCfg, { apiKey: 'test_key', style: 'dark_all' });

  const voyagerCfg = getMapConfig({ CARTO_API_KEY: 'test_key', CARTO_BASEMAP_STYLE: 'voyager' });
  assert.deepEqual(voyagerCfg, { apiKey: 'test_key', style: 'voyager' });

  const invalidCfg = getMapConfig({ CARTO_API_KEY: 'test_key', CARTO_BASEMAP_STYLE: '../evil' });
  assert.deepEqual(invalidCfg, { apiKey: 'test_key', style: 'dark_all' });
});

test('parseTileCoords accepts valid XYZ bounds and rejects invalid values', () => {
  assert.deepEqual(parseTileCoords('6', '38', '30'), { z: 6, x: 38, y: 30 });
  assert.equal(parseTileCoords('-1', '0', '0'), null);
  assert.equal(parseTileCoords('20', '0', '0'), null);
  assert.equal(parseTileCoords('2', '4', '0'), null);
  assert.equal(parseTileCoords('2', '0', '4'), null);
  assert.equal(parseTileCoords('6', '1.5', '2'), null);
  assert.equal(parseTileCoords('abc', '0', '0'), null);
});

test('buildCartoTileUrl builds style-specific URLs and requires apiKey', () => {
  assert.equal(
    buildCartoTileUrl({ z: 6, x: 38, y: 30 }, 'dark_all', 'secret_key'),
    'https://basemaps.cartocdn.com/dark_all/6/38/30.png?key=secret_key'
  );
  assert.equal(
    buildCartoTileUrl({ z: 15, x: 16046, y: 12355 }, 'voyager', 'secret_key'),
    'https://basemaps.cartocdn.com/rastertiles/voyager/15/16046/12355.png?key=secret_key'
  );
  assert.throws(() => buildCartoTileUrl({ z: 0, x: 0, y: 0 }, 'dark_all', ''), /CARTO_API_KEY/);
});
