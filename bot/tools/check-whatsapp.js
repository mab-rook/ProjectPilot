'use strict';
/*
 * Checks the WhatsApp setup before you send a real message.
 *   npm run check:whatsapp                         checks .env and your Meta token + phone number ID
 *   npm run check:whatsapp -- https://YOUR-HOST    also runs Meta's webhook handshake against your server
 * It only reads. It sends no WhatsApp message.
 */
const path = require('node:path');
const { load, loadEnvFile } = require('../src/config');

loadEnvFile(path.join(__dirname, '..', '.env'));
const cfg = load();
const publicUrl = (process.argv[2] || '').replace(/\/+$/, '');

let failed = 0;
const ok = (m) => console.log('  OK    ' + m);
const bad = (m) => { failed++; console.log('  FIX   ' + m); };
const note = (m) => console.log('  NOTE  ' + m);

(async () => {
  console.log('\n1. Settings in .env');
  for (const [key, val] of [['VERIFY_TOKEN', cfg.verifyToken], ['APP_SECRET', cfg.appSecret], ['ACCESS_TOKEN', cfg.accessToken], ['PHONE_NUMBER_ID', cfg.phoneNumberId]]) {
    if (val) ok(key + ' is set'); else bad(key + ' is empty');
  }
  if (cfg.verifyToken === 'choose-a-long-random-string') bad('VERIFY_TOKEN is still the example value. Pick your own long random string.');
  if (cfg.allowUnsigned) bad('ALLOW_UNSIGNED=true. Set it to false on a public server.');
  if (cfg.mongoUri) ok('MONGODB_URI is set (storage: MongoDB)');
  else note('MONGODB_URI is empty, so the bot will use a JSON file. On Render and most hosts that file is wiped on every restart.');

  console.log('\n2. Meta Graph API: token and phone number');
  if (cfg.accessToken && cfg.phoneNumberId) {
    try {
      const url = `https://graph.facebook.com/${cfg.graphVersion}/${cfg.phoneNumberId}?fields=display_phone_number,verified_name`;
      const res = await fetch(url, { headers: { Authorization: 'Bearer ' + cfg.accessToken } });
      const body = await res.json().catch(() => ({}));
      if (res.ok) ok(`Token works for ${body.display_phone_number || 'the number'}${body.verified_name ? ' (' + body.verified_name + ')' : ''}`);
      else bad(`Meta answered ${res.status}: ${(body.error && body.error.message) || 'no detail'}. A test token from API Setup expires after about a day; make a new one or use a system user token.`);
    } catch (e) {
      bad('Could not reach graph.facebook.com: ' + e.message);
    }
  } else {
    note('Skipped: needs ACCESS_TOKEN and PHONE_NUMBER_ID.');
  }

  console.log('\n3. Your webhook');
  if (!publicUrl) {
    note('Skipped. Pass your public address to test it, e.g. npm run check:whatsapp -- https://your-bot.onrender.com');
  } else if (!publicUrl.startsWith('https://')) {
    bad('Meta needs an https:// address. Got: ' + publicUrl);
  } else {
    try {
      const health = await fetch(publicUrl + '/health');
      if (health.ok) ok('/health answers'); else bad('/health answered ' + health.status);
      const challenge = String(Math.floor(Math.random() * 1e9));
      const q = new URLSearchParams({ 'hub.mode': 'subscribe', 'hub.verify_token': cfg.verifyToken, 'hub.challenge': challenge });
      const res = await fetch(publicUrl + '/webhook?' + q);
      const text = await res.text();
      if (res.status === 200 && text === challenge) ok('Webhook handshake works. Use ' + publicUrl + '/webhook as the Callback URL in Meta.');
      else bad(`Handshake failed (${res.status}). Is VERIFY_TOKEN on the server the same as in this .env?`);
    } catch (e) {
      bad('Could not reach ' + publicUrl + ': ' + e.message + ' (a free Render service can take about a minute to wake up; try again)');
    }
  }

  console.log(failed ? `\n${failed} thing(s) to fix.\n` : '\nAll checks passed. Next: send "hi" to the business number from your own phone.\n');
  process.exitCode = failed ? 1 : 0; // not process.exit(): on Windows that can abort while fetch sockets are closing
})();
