const path = require('node:path');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.webp': 'image/webp'
};

const COMPRESSIBLE_EXTENSIONS = new Set(['.html', '.css', '.js', '.json', '.svg']);
const BLOCKED_SEGMENTS = new Set(['server', 'tests', 'node_modules', 'package.json', 'package-lock.json']);

/**
 * Resolve a URL pathname safely inside the public frontend root.
 * Blocks dotfiles (.env, .gitignore) and internal server/test directories.
 * @param {string} frontendRoot
 * @param {string} requestPathname
 * @returns {string | null}
 */
function resolveSafeStaticPath(frontendRoot, requestPathname) {
  let decodedPath;
  try {
    decodedPath = decodeURIComponent(requestPathname);
  } catch {
    return null;
  }

  const normalized = path.posix.normalize(decodedPath);
  if (normalized.includes('..')) {
    return null;
  }

  const segments = normalized.split('/').filter(Boolean);
  for (const segment of segments) {
    if (segment.startsWith('.') || BLOCKED_SEGMENTS.has(segment)) {
      return null;
    }
  }

  const relativePath = segments.join(path.sep);
  const resolvedRoot = path.resolve(frontendRoot);
  const fullPath = path.resolve(resolvedRoot, relativePath);

  if (fullPath !== resolvedRoot && !fullPath.startsWith(resolvedRoot + path.sep)) {
    return null;
  }

  return fullPath;
}

/**
 * Return MIME type and compressibility metadata for a file path.
 * @param {string} filePath
 */
function getFileMetadata(filePath) {
  const ext = path.extname(filePath).toLowerCase();
  return {
    contentType: MIME_TYPES[ext] || 'application/octet-stream',
    compressible: COMPRESSIBLE_EXTENSIONS.has(ext),
    isStaticAsset: ext !== '.html'
  };
}

module.exports = {
  MIME_TYPES,
  resolveSafeStaticPath,
  getFileMetadata
};
