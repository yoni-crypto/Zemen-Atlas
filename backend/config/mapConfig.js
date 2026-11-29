const ALLOWED_STYLES = new Set(['dark_all', 'light_all', 'voyager']);

/**
 * Resolve validated map tile configuration from environment variables.
 * @param {NodeJS.ProcessEnv} [env=process.env]
 * @returns {{ apiKey: string, style: string }}
 */
function getMapConfig(env = process.env) {
  const apiKey = (env.CARTO_API_KEY || '').trim();
  const requestedStyle = (env.CARTO_BASEMAP_STYLE || 'dark_all').trim();
  const style = ALLOWED_STYLES.has(requestedStyle) ? requestedStyle : 'dark_all';

  return { apiKey, style };
}

module.exports = {
  ALLOWED_STYLES,
  getMapConfig
};
