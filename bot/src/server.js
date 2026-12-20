'use strict';
const express = require('express');
const { load } = require('./config');
const { Store } = require('./store');
const { verifySignature, makeSender, parseIncoming } = require('./whatsapp');
const { makeAiFeedback } = require('./ai');
const { handle } = require('./flow');

function createApp({ cfg, store, send, ai, log = console.log }) {
  const app = express();

  // Keep the raw bytes: the signature is computed over them, not over re-serialised JSON.
  app.use(express.json({ verify: (req, _res, buf) => { req.rawBody = buf; } }));

  app.get('/health', (_req, res) => res.json({ ok: true }));

  // Meta checks the callback URL once: reply 200 with hub.challenge when the verify token matches.
  app.get('/webhook', (req, res) => {
    const mode = req.query['hub.mode'];
    const token = req.query['hub.verify_token'];
    const challenge = req.query['hub.challenge'];
    if (mode === 'subscribe' && cfg.verifyToken && token === cfg.verifyToken) return res.status(200).send(String(challenge));
    return res.sendStatus(403);
  });

  // A queue so two messages from the same student never race on the saved session.
  let chain = Promise.resolve();

  app.post('/webhook', (req, res) => {
    const signed = verifySignature(req.rawBody, req.get('x-hub-signature-256'), cfg.appSecret);
    if (!signed && !cfg.allowUnsigned) return res.sendStatus(401);

    // Acknowledge first. Meta retries a POST that is not answered with 200.
    res.sendStatus(200);

    const messages = parseIncoming(req.body);
    for (const m of messages) {
      chain = chain.then(() => processOne(m)).catch((e) => log('error: ' + e.message));
    }
  });

  async function processOne(m) {
    if (store.alreadySeen(m.id)) return;
    store.markSeen(m.id);
    const session = store.getSession(m.from);
    const { session: next, replies } = await handle(session, m, { ai, log });
    store.setSession(m.from, next);
    for (const r of replies) await send(m.from, r, m.phoneNumberId);
  }

  app.idle = () => chain; // lets tests wait for processing to finish
  return app;
}

if (require.main === module) {
  const cfg = load();
  const problems = [];
  if (!cfg.verifyToken) problems.push('VERIFY_TOKEN is empty');
  if (!cfg.appSecret && !cfg.allowUnsigned) problems.push('APP_SECRET is empty (set it, or ALLOW_UNSIGNED=true for local tests only)');
  if (!cfg.accessToken) problems.push('ACCESS_TOKEN is empty');
  if (!cfg.phoneNumberId) problems.push('PHONE_NUMBER_ID is empty');
  if (problems.length) {
    console.error('Cannot start:\n- ' + problems.join('\n- '));
    process.exit(1);
  }
  const store = new Store(cfg.dataFile);
  const app = createApp({ cfg, store, send: makeSender(cfg), ai: makeAiFeedback(cfg) });
  app.listen(cfg.port, () => console.log('ProjectPilot bot listening on ' + cfg.port));
}

module.exports = { createApp };
