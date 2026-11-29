const fs = require('node:fs');
const path = require('node:path');

/**
 * Parse a .env file into key-value pairs without overriding existing env vars.
 * @param {string} filePath
 * @param {NodeJS.ProcessEnv} [targetEnv=process.env]
 */
function loadEnvFile(filePath, targetEnv = process.env) {
  if (!fs.existsSync(filePath)) {
    return;
  }

  const content = fs.readFileSync(filePath, 'utf8');
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) {
      continue;
    }

    const eqIndex = line.indexOf('=');
    if (eqIndex <= 0) {
      continue;
    }

    const key = line.slice(0, eqIndex).trim();
    let value = line.slice(eqIndex + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }

    if (targetEnv[key] === undefined) {
      targetEnv[key] = value;
    }
  }
}

/**
 * Load environment variables from frontend/.env and fall back to backend/.env.
 * @param {string} frontendRoot
 */
function loadFrontendEnv(frontendRoot) {
  loadEnvFile(path.join(frontendRoot, '.env'));
  loadEnvFile(path.resolve(frontendRoot, '..', 'backend', '.env'));
}

module.exports = {
  loadEnvFile,
  loadFrontendEnv
};
