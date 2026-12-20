'use strict';
const crypto = require('node:crypto');

// Limits from Meta's "Interactive reply buttons messages" page.
const LIMITS = { buttons: 3, buttonTitle: 20, buttonId: 256, body: 1024 };

/**
 * Check X-Hub-Signature-256: HMAC-SHA256 of the raw POST body, keyed with the app secret,
 * compared with the header value after the "sha256=" prefix.
 */
function verifySignature(rawBody, header, appSecret) {
  if (!rawBody || !header || !appSecret) return false;
  if (!header.startsWith('sha256=')) return false;
  const given = Buffer.from(header.slice('sha256='.length), 'hex');
  const expected = crypto.createHmac('sha256', appSecret).update(rawBody).digest();
  return given.length === expected.length && crypto.timingSafeEqual(given, expected);
}

function textBody(to, body) {
  return {
    messaging_product: 'whatsapp',
    recipient_type: 'individual',
    to,
    type: 'text',
    text: { preview_url: false, body }
  };
}

function buttonsBody(to, body, buttons) {
  if (buttons.length < 1 || buttons.length > LIMITS.buttons) throw new Error('A reply-buttons message takes 1 to 3 buttons');
  if (body.length > LIMITS.body) throw new Error('Reply-buttons body is over ' + LIMITS.body + ' characters');
  const seen = new Set();
  for (const b of buttons) {
    if (b.title.length > LIMITS.buttonTitle) throw new Error('Button title over ' + LIMITS.buttonTitle + ' characters: ' + b.title);
    if (b.id.length > LIMITS.buttonId) throw new Error('Button id too long');
    if (seen.has(b.title)) throw new Error('Button titles must be unique');
    seen.add(b.title);
  }
  return {
    messaging_product: 'whatsapp',
    recipient_type: 'individual',
    to,
    type: 'interactive',
    interactive: {
      type: 'button',
      body: { text: body },
      action: { buttons: buttons.map((b) => ({ type: 'reply', reply: { id: b.id, title: b.title } })) }
    }
  };
}

/** Build the request body for one reply from the flow. */
function toRequestBody(to, reply) {
  // Meta recommends the phone number with a plus sign and country code.
  const dest = String(to).startsWith('+') ? String(to) : '+' + to;
  if (reply.type === 'buttons') return buttonsBody(dest, reply.body, reply.buttons);
  return textBody(dest, reply.body);
}

/** Send through the Graph API Messages endpoint. `fetchImpl` is injectable for tests. */
function makeSender(cfg, fetchImpl = fetch) {
  return async function send(to, reply, phoneNumberId) {
    const id = phoneNumberId || cfg.phoneNumberId;
    const url = `https://graph.facebook.com/${cfg.graphVersion}/${id}/messages`;
    const res = await fetchImpl(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + cfg.accessToken },
      body: JSON.stringify(toRequestBody(to, reply))
    });
    if (!res.ok) {
      const detail = await res.text().catch(() => '');
      throw new Error('WhatsApp send failed (' + res.status + '): ' + detail.slice(0, 300));
    }
    return res.json().catch(() => ({}));
  };
}

/**
 * Pull incoming user messages out of a webhook payload:
 * entry[].changes[].value.messages[]. Status updates (value.statuses) are ignored.
 * Shapes from Meta's "messages webhook reference": a text message has type "text" and text.body;
 * a reply-button tap has type "interactive" and interactive.button_reply.{id,title}.
 */
function parseIncoming(payload) {
  const out = [];
  if (!payload || payload.object !== 'whatsapp_business_account') return out;
  for (const entry of payload.entry || []) {
    for (const change of entry.changes || []) {
      const value = change.value || {};
      const phoneNumberId = value.metadata && value.metadata.phone_number_id;
      for (const m of value.messages || []) {
        const base = { id: m.id, from: m.from, phoneNumberId };
        if (m.type === 'text' && m.text) out.push({ ...base, kind: 'text', text: m.text.body || '' });
        else if (m.type === 'interactive' && m.interactive && m.interactive.type === 'button_reply')
          out.push({ ...base, kind: 'button', buttonId: m.interactive.button_reply.id });
        else out.push({ ...base, kind: 'other' });
      }
    }
  }
  return out;
}

module.exports = { verifySignature, toRequestBody, makeSender, parseIncoming, LIMITS };
