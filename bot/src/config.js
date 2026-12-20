'use strict';

function load(env = process.env) {
  return {
    port: Number(env.PORT || 3000),
    verifyToken: env.VERIFY_TOKEN || '',
    appSecret: env.APP_SECRET || '',
    accessToken: env.ACCESS_TOKEN || '',
    phoneNumberId: env.PHONE_NUMBER_ID || '',
    graphVersion: env.GRAPH_API_VERSION || 'v26.0',
    mongoUri: env.MONGODB_URI || '',
    mongoDb: env.MONGODB_DB || 'projectpilot',
    dataFile: env.DATA_FILE || './data/store.json',
    privacyUrl: env.PRIVACY_URL || 'https://mab-rook.github.io/ProjectPilot/privacy.html',
    aiFeedback: String(env.AI_FEEDBACK || 'off').toLowerCase() === 'on',
    anthropicKey: env.ANTHROPIC_API_KEY || '',
    aiModel: env.AI_MODEL || 'claude-sonnet-5-5',
    allowUnsigned: String(env.ALLOW_UNSIGNED || 'false').toLowerCase() === 'true'
  };
}

/** Read bot/.env into process.env if it exists. Hosts such as Render set real env vars instead. */
function loadEnvFile(file = '.env') {
  try {
    process.loadEnvFile(file);
  } catch (e) {
    if (e.code !== 'ENOENT') throw e;
  }
}

module.exports = { load, loadEnvFile };
