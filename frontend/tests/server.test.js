const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const { loadEnvFile } = require('../server/config/env');
const { resolveSafeStaticPath } = require('../server/utils/staticFiles');
const { createFrontendServer } = require('../server/server');

test('loadEnvFile loads variables without overwriting existing environment values', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'zemen-env-'));
  const envPath = path.join(tmpDir, '.env');
  fs.writeFileSync(envPath, 'PORT=4000\nCARTO_API_KEY="abc_123"\n# comment\n');

  const targetEnv = { PORT: '3099' };
  loadEnvFile(envPath, targetEnv);

  assert.equal(targetEnv.PORT, '3099');
  assert.equal(targetEnv.CARTO_API_KEY, 'abc_123');
  fs.rmSync(tmpDir, { recursive: true, force: true });
});

test('resolveSafeStaticPath blocks dotfiles, traversal, and internal server files', () => {
  const root = path.resolve(__dirname, '..');

  assert.equal(resolveSafeStaticPath(root, '/.env'), null);
  assert.equal(resolveSafeStaticPath(root, '/.gitignore'), null);
  assert.equal(resolveSafeStaticPath(root, '/../backend/.env'), null);
  assert.equal(resolveSafeStaticPath(root, '/server/server.js'), null);
  assert.equal(resolveSafeStaticPath(root, '/package.json'), null);

  const allowed = resolveSafeStaticPath(root, '/map/app.js');
  assert.equal(allowed, path.join(root, 'map', 'app.js'));
});

test('frontend server blocks .env access and returns map config without exposing CARTO_API_KEY', async () => {
  const prevKey = process.env.CARTO_API_KEY;
  process.env.CARTO_API_KEY = 'unit_test_secret_key';

  const server = createFrontendServer();
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));

  try {
    const address = server.address();
    const baseUrl = `http://127.0.0.1:${address.port}`;

    const envRes = await fetch(`${baseUrl}/.env`);
    assert.equal(envRes.status, 403);

    const cfgRes = await fetch(`${baseUrl}/api/map/config`);
    assert.equal(cfgRes.status, 200);
    const cfgBody = await cfgRes.text();
    assert.ok(!cfgBody.includes('unit_test_secret_key'));
    const cfgJson = JSON.parse(cfgBody);
    assert.equal(cfgJson.tileUrlTemplate, '/api/map/tiles/{z}/{x}/{y}.png');

    const badTileRes = await fetch(`${baseUrl}/api/map/tiles/99/0/0.png`);
    assert.equal(badTileRes.status, 400);

    const indexRes = await fetch(`${baseUrl}/`);
    assert.equal(indexRes.status, 200);
  } finally {
    await new Promise((resolve) => server.close(resolve));
    if (prevKey === undefined) {
      delete process.env.CARTO_API_KEY;
    } else {
      process.env.CARTO_API_KEY = prevKey;
    }
  }
});
