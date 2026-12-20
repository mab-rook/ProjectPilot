'use strict';

function load(env = process.env) {
  return {
    port: Number(env.PORT || 3000),
    verifyToken: env.VERIFY_TOKEN || '',
    appSecret: env.APP_SECRET || '',
    accessToken: env.ACCESS_TOKEN || '',
    phoneNumberId: env.PHONE_NUMBER_ID || '',
    graphVersion: env.GRAPH_API_VERSION || 'v26.0',
    dataFile: env.DATA_FILE || './data/store.json',
    aiFeedback: String(env.AI_FEEDBACK || 'off').toLowerCase() === 'on',
    anthropicKey: env.ANTHROPIC_API_KEY || '',
    aiModel: env.AI_MODEL || 'claude-sonnet-5-5',
    allowUnsigned: String(env.ALLOW_UNSIGNED || 'false').toLowerCase() === 'true'
  };
}

module.exports = { load };
