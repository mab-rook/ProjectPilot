'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const panel = require('../../docs/js/panel.js');
const wa = require('../src/whatsapp.js');
const { handle } = require('../src/flow.js');
const { JsonStore, MongoStore } = require('../src/store.js');
const { createApp } = require('../src/server.js');
const { makeAiFeedback } = require('../src/ai.js');

const PARA = 'We administered a questionnaire to a sample of 120 students. The classifier reached an accuracy of 84.5% on the test set. Our objectives were three.';

// ---------- panel rules ----------
test('panel: quotes the student number and gives a reason for each question', () => {
  const r = panel.panelQuestions(PARA);
  assert.equal(r.ok, true);
  assert.ok(r.items.length >= 3);
  assert.match(r.items[0].q, /120 students/);
  assert.ok(r.items.every((i) => i.because.length > 5));
});
test('panel: refuses text that is too short', () => {
  assert.equal(panel.panelQuestions('hello').ok, false);
});
test('panel: falls back to general questions when no rule matches', () => {
  const r = panel.panelQuestions('Ife is a town in Osun State and many people live there for work every year now.');
  assert.equal(r.ok, true);
  assert.ok(r.items.length >= 1);
});

// ---------- WhatsApp helpers ----------
const SECRET = 'app-secret';
const sign = (body) => 'sha256=' + crypto.createHmac('sha256', SECRET).update(body).digest('hex');

test('signature: accepts a correct one, rejects wrong, missing and tampered', () => {
  const body = Buffer.from('{"a":1}');
  assert.equal(wa.verifySignature(body, sign(body), SECRET), true);
  assert.equal(wa.verifySignature(body, sign(Buffer.from('{"a":2}')), SECRET), false);
  assert.equal(wa.verifySignature(body, undefined, SECRET), false);
  assert.equal(wa.verifySignature(body, 'sha256=zz', SECRET), false);
  assert.equal(wa.verifySignature(body, sign(body), ''), false);
});
test('buttons body: follows the documented shape and limits', () => {
  const b = wa.toRequestBody('2348000000000', { type: 'buttons', body: 'Pick', buttons: [{ id: 'a', title: 'One' }, { id: 'b', title: 'Two' }] });
  assert.equal(b.to, '+2348000000000');
  assert.equal(b.type, 'interactive');
  assert.equal(b.interactive.type, 'button');
  assert.deepEqual(b.interactive.action.buttons[0], { type: 'reply', reply: { id: 'a', title: 'One' } });
  assert.throws(() => wa.toRequestBody('1', { type: 'buttons', body: 'x', buttons: [1, 2, 3, 4].map((n) => ({ id: 'i' + n, title: 't' + n })) }));
  assert.throws(() => wa.toRequestBody('1', { type: 'buttons', body: 'x', buttons: [{ id: 'a', title: 'x'.repeat(21) }] }));
});
test('text body: follows the documented shape', () => {
  const b = wa.toRequestBody('+234', { type: 'text', body: 'hi' });
  assert.deepEqual(b, { messaging_product: 'whatsapp', recipient_type: 'individual', to: '+234', type: 'text', text: { preview_url: false, body: 'hi' } });
});

const textPayload = (id, from, body) => ({
  object: 'whatsapp_business_account',
  entry: [{ id: '1', changes: [{ field: 'messages', value: { messaging_product: 'whatsapp', metadata: { display_phone_number: '1', phone_number_id: 'PNID' }, contacts: [{ profile: { name: 'A' }, wa_id: from }], messages: [{ from, id, timestamp: '1', type: 'text', text: { body } }] } }] }]
});
const buttonPayload = (id, from, buttonId) => ({
  object: 'whatsapp_business_account',
  entry: [{ id: '1', changes: [{ field: 'messages', value: { messaging_product: 'whatsapp', metadata: { phone_number_id: 'PNID' }, messages: [{ from, id, timestamp: '1', type: 'interactive', interactive: { type: 'button_reply', button_reply: { id: buttonId, title: 'x' } } }] } }] }]
});
const statusPayload = { object: 'whatsapp_business_account', entry: [{ id: '1', changes: [{ field: 'messages', value: { metadata: { phone_number_id: 'PNID' }, statuses: [{ id: 'w', status: 'delivered' }] } }] }] };

test('parseIncoming: reads text and button taps, ignores status updates', () => {
  assert.deepEqual(wa.parseIncoming(textPayload('m1', '234', 'hello')), [{ id: 'm1', from: '234', phoneNumberId: 'PNID', kind: 'text', text: 'hello' }]);
  assert.deepEqual(wa.parseIncoming(buttonPayload('m2', '234', 'defence')), [{ id: 'm2', from: '234', phoneNumberId: 'PNID', kind: 'button', buttonId: 'defence' }]);
  assert.deepEqual(wa.parseIncoming(statusPayload), []);
  assert.deepEqual(wa.parseIncoming({ object: 'page' }), []);
});

// ---------- conversation flow ----------
test('flow: menu has three buttons within limits', async () => {
  const { replies } = await handle({}, { kind: 'text', text: 'hi' });
  assert.equal(replies[0].type, 'buttons');
  assert.equal(replies[0].buttons.length, 3);
  wa.toRequestBody('1', replies[0]); // throws if it breaks a documented limit
});
test('flow: full mock defence, rules only', async () => {
  let r = await handle({}, { kind: 'button', buttonId: 'defence' });
  assert.equal(r.session.state, 'defence_wait_text');
  r = await handle(r.session, { kind: 'text', text: 'too short' });
  assert.equal(r.session.state, 'defence_wait_text');
  r = await handle(r.session, { kind: 'text', text: PARA, });
  assert.equal(r.session.state, 'defence_q');
  const total = r.session.data.items.length;
  assert.match(r.replies[0].body, /Question 1 of/);
  for (let i = 0; i < total; i++) {
    r = await handle(r.session, { kind: 'text', text: 'I chose it because it was available, and 120 was what the department could give me.' });
    assert.match(r.replies[0].body, /rules, not AI/);
  }
  assert.equal(r.session.state, 'menu');
  assert.equal(r.replies.at(-1).type, 'buttons');
});
test('flow: AI feedback is used when available and falls back when it fails', async () => {
  let s = (await handle({}, { kind: 'button', buttonId: 'defence' })).session;
  s = (await handle(s, { kind: 'text', text: PARA })).session;
  let r = await handle(s, { kind: 'text', text: 'Because it was simple.' }, { ai: async () => 'AI SAYS HELLO' });
  assert.match(r.replies[0].body, /AI SAYS HELLO/);
  const logs = [];
  r = await handle(s, { kind: 'text', text: 'Because it was simple.' }, { ai: async () => { throw new Error('boom'); }, log: (m) => logs.push(m) });
  assert.match(r.replies[0].body, /rules, not AI/);
  assert.equal(logs.length, 1);
});
test('flow: topic check', async () => {
  let r = await handle({}, { kind: 'button', buttonId: 'topic' });
  r = await handle(r.session, { kind: 'text', text: 'Cars' });
  assert.match(r.replies[0].body, /fix in that topic/);
  r = await handle(r.session, { kind: 'text', text: 'Prediction of student dropout among 300-level students of one department' });
  assert.match(r.replies[0].body, /reads clearly/);
});
test('flow: supervisor notes add, done, list, clear', async () => {
  let r = await handle({}, { kind: 'button', buttonId: 'notes' });
  r = await handle(r.session, { kind: 'text', text: 'add Rewrite chapter 2 intro' });
  r = await handle(r.session, { kind: 'text', text: 'add Fix reference list' });
  r = await handle(r.session, { kind: 'text', text: 'done 1' });
  assert.match(r.replies[0].body, /1\. \[x\] Rewrite/);
  assert.match(r.replies[0].body, /2\. \[ \] Fix/);
  r = await handle(r.session, { kind: 'text', text: 'done 9' });
  assert.match(r.replies[0].body, /no note 9/);
  r = await handle(r.session, { kind: 'text', text: 'clear' });
  assert.equal(r.session.notes.length, 1);
  r = await handle(r.session, { kind: 'text', text: 'menu' });
  assert.equal(r.session.state, 'menu');
  assert.equal(r.session.notes.length, 1, 'notes survive going back to the menu');
});

// ---------- the webhook end to end ----------
function boot(extra = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pp-'));
  const sent = [];
  const cfg = { verifyToken: 'vt', appSecret: SECRET, allowUnsigned: false, ...extra };
  const store = new JsonStore(path.join(dir, 's.json'));
  const app = createApp({ cfg, store, send: async (to, reply, pn) => { sent.push({ to, reply, pn }); }, ai: null, log: () => {} });
  const server = app.listen(0);
  const base = 'http://127.0.0.1:' + server.address().port;
  return { app, server, base, sent, store, dir };
}
const post = (base, payload, headers = {}) => {
  const raw = JSON.stringify(payload);
  return fetch(base + '/webhook', { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: raw }).then((r) => ({ r, raw }));
};

test('webhook: verification handshake', async () => {
  const t = boot();
  try {
    let r = await fetch(t.base + '/webhook?hub.mode=subscribe&hub.challenge=1158201444&hub.verify_token=vt');
    assert.equal(r.status, 200);
    assert.equal(await r.text(), '1158201444');
    r = await fetch(t.base + '/webhook?hub.mode=subscribe&hub.challenge=1&hub.verify_token=wrong');
    assert.equal(r.status, 403);
  } finally { t.server.close(); }
});
test('webhook: unsigned and wrongly signed posts get 401 and nothing is sent', async () => {
  const t = boot();
  try {
    let { r } = await post(t.base, textPayload('m1', '234', 'hi'));
    assert.equal(r.status, 401);
    ({ r } = await post(t.base, textPayload('m1', '234', 'hi'), { 'x-hub-signature-256': 'sha256=' + '0'.repeat(64) }));
    assert.equal(r.status, 401);
    await t.app.idle();
    assert.equal(t.sent.length, 0);
  } finally { t.server.close(); }
});
test('webhook: signed text message gets the menu, to the right number and phone id', async () => {
  const t = boot();
  try {
    const raw = JSON.stringify(textPayload('m1', '2348012345678', 'hi'));
    const r = await fetch(t.base + '/webhook', { method: 'POST', headers: { 'content-type': 'application/json', 'x-hub-signature-256': sign(Buffer.from(raw)) }, body: raw });
    assert.equal(r.status, 200);
    await t.app.idle();
    assert.equal(t.sent.length, 1);
    assert.equal(t.sent[0].to, '2348012345678');
    assert.equal(t.sent[0].pn, 'PNID');
    assert.equal(t.sent[0].reply.type, 'buttons');
  } finally { t.server.close(); }
});
test('webhook: a retried delivery with the same message id is answered once', async () => {
  const t = boot();
  try {
    const raw = JSON.stringify(textPayload('dup1', '234', 'hi'));
    const h = { 'content-type': 'application/json', 'x-hub-signature-256': sign(Buffer.from(raw)) };
    await fetch(t.base + '/webhook', { method: 'POST', headers: h, body: raw });
    await fetch(t.base + '/webhook', { method: 'POST', headers: h, body: raw });
    await t.app.idle();
    assert.equal(t.sent.length, 1);
  } finally { t.server.close(); }
});
test('webhook: a button tap moves the saved session, and it survives a restart', async () => {
  const t = boot();
  try {
    const send = async (payload) => {
      const raw = JSON.stringify(payload);
      await fetch(t.base + '/webhook', { method: 'POST', headers: { 'content-type': 'application/json', 'x-hub-signature-256': sign(Buffer.from(raw)) }, body: raw });
      await t.app.idle();
    };
    await send(buttonPayload('b1', '234', 'notes'));
    await send(textPayload('t1', '234', 'add Fix chapter 3'));
    const again = new JsonStore(path.join(t.dir, 's.json'));
    assert.equal((await again.getSession('234')).notes[0].text, 'Fix chapter 3');
    assert.equal((await again.getSession('234')).state, 'notes');
  } finally { t.server.close(); }
});
test('webhook: a status-only payload sends nothing', async () => {
  const t = boot();
  try {
    const raw = JSON.stringify(statusPayload);
    const r = await fetch(t.base + '/webhook', { method: 'POST', headers: { 'content-type': 'application/json', 'x-hub-signature-256': sign(Buffer.from(raw)) }, body: raw });
    assert.equal(r.status, 200);
    await t.app.idle();
    assert.equal(t.sent.length, 0);
  } finally { t.server.close(); }
});

// ---------- send + AI request shapes (fake fetch) ----------
test('sender: posts to the Graph API messages URL with a bearer token', async () => {
  let seen;
  const send = wa.makeSender({ graphVersion: 'v26.0', phoneNumberId: 'ENVID', accessToken: 'TOK' }, async (url, init) => { seen = { url, init }; return { ok: true, json: async () => ({}) }; });
  await send('234', { type: 'text', body: 'hi' }, 'PNID');
  assert.equal(seen.url, 'https://graph.facebook.com/v26.0/PNID/messages');
  assert.equal(seen.init.headers.Authorization, 'Bearer TOK');
});
test('ai: sends the documented Messages API request and reads content[].text', async () => {
  let seen;
  const ai = makeAiFeedback({ aiFeedback: true, anthropicKey: 'K', aiModel: 'm' }, async (url, init) => { seen = { url, init }; return { ok: true, json: async () => ({ content: [{ type: 'text', text: 'Fine.' }] }) }; });
  const out = await ai({ question: 'q', answer: 'a', paragraph: 'p' });
  assert.equal(out, 'Fine.');
  assert.equal(seen.url, 'https://api.anthropic.com/v1/messages');
  assert.equal(seen.init.headers['x-api-key'], 'K');
  assert.equal(seen.init.headers['anthropic-version'], '2023-06-01');
  const body = JSON.parse(seen.init.body);
  assert.ok(body.max_tokens > 0 && body.model === 'm' && Array.isArray(body.messages) && typeof body.system === 'string');
  assert.equal(makeAiFeedback({ aiFeedback: false, anthropicKey: 'K' }), null);
});

// ---------- guides ----------
const guides = require('../../docs/js/guides.js');

test('guides: every section fits a reply button and every entry is complete', () => {
  assert.ok(guides.SECTIONS.length >= 1 && guides.SECTIONS.length <= wa.LIMITS.buttons);
  for (const sec of guides.SECTIONS) {
    assert.ok(sec.button.length <= wa.LIMITS.buttonTitle, sec.button);
    for (const it of sec.items) {
      assert.ok(it.title && it.what && it.asks.length && it.mistakes.length, it.id);
      assert.ok(guides.toWhatsApp(it).length < 4096, it.id + ' is too long for one WhatsApp text');
    }
  }
});
test('flow: guide menu, pick a section, read an entry, bad number', async () => {
  let r = await handle({}, { kind: 'text', text: 'guide' });
  assert.equal(r.replies[0].type, 'buttons');
  wa.toRequestBody('1', r.replies[0]);
  r = await handle(r.session, { kind: 'button', buttonId: 'guide_analysis' });
  assert.equal(r.session.state, 'guide_section');
  assert.match(r.replies[0].body, /1\. Descriptive statistics/);
  r = await handle(r.session, { kind: 'text', text: '6' });
  assert.match(r.replies[0].body, /\*Evaluating a machine learning model\*/);
  assert.match(r.replies[0].body, /What a panel may ask/);
  r = await handle(r.session, { kind: 'text', text: '99' });
  assert.match(r.replies[0].body, /Send a number from 1 to 6/);
  r = await handle(r.session, { kind: 'text', text: 'menu' });
  assert.equal(r.session.state, 'menu');
});
test('flow: menu text stays within the reply-buttons body limit', async () => {
  const { replies } = await handle({}, { kind: 'text', text: 'hi' });
  assert.ok(replies[0].body.length <= wa.LIMITS.body);
  assert.match(replies[0].body, /privacy/);
});

// ---------- privacy and delete ----------
test('flow: privacy note lists what is kept and links the full note', async () => {
  let r = await handle({}, { kind: 'text', text: 'privacy' }, { privacyUrl: 'https://example.test/p' });
  assert.match(r.replies[0].body, /supervisor notes/);
  assert.match(r.replies[0].body, /https:\/\/example\.test\/p/);
  assert.doesNotMatch(r.replies[0].body, /Anthropic/);
  r = await handle({}, { kind: 'text', text: 'privacy' }, { ai: async () => 'x' });
  assert.match(r.replies[0].body, /Anthropic/, 'says so when AI feedback is on');
});
test('flow: delete asks first, yes deletes, anything else keeps the data', async () => {
  const start = { state: 'menu', data: {}, notes: [{ text: 'keep me', done: false }] };
  let r = await handle(start, { kind: 'text', text: 'delete my data' });
  assert.equal(r.session.state, 'delete_confirm');
  assert.ok(!r.deleteData);
  const keep = await handle(r.session, { kind: 'text', text: 'no' });
  assert.ok(!keep.deleteData);
  assert.equal(keep.session.notes.length, 1);
  r = await handle(r.session, { kind: 'text', text: 'YES' });
  assert.equal(r.deleteData, true);
  assert.equal(r.session.notes.length, 0);
});

// ---------- stores ----------
test('json store: delete removes a student, and old sessions expire after the retention period', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pp-'));
  const file = path.join(dir, 's.json');
  let now = Date.parse('2026-01-01T00:00:00Z');
  const st = new JsonStore(file, { now: () => now });
  await st.setSession('a', { state: 'notes', data: {}, notes: [{ text: 'n', done: false }] });
  await st.setSession('b', { state: 'menu', data: {}, notes: [] });
  await st.deleteSession('b');
  assert.equal(JSON.parse(fs.readFileSync(file, 'utf8')).sessions.b, undefined);
  assert.equal((await st.getSession('a')).notes.length, 1);
  now += 366 * 24 * 3600 * 1000;
  assert.deepEqual(await st.getSession('a'), { state: 'menu', data: {}, notes: [] });
  const reopened = new JsonStore(file, { now: () => now });
  assert.equal(reopened.data.sessions.a, undefined, 'pruned on start');
});
test('json store: claimMessage is true once per id', async () => {
  const st = new JsonStore(path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'pp-')), 's.json'));
  assert.equal(await st.claimMessage('x'), true);
  assert.equal(await st.claimMessage('x'), false);
});

// A stand-in for a mongodb Db, enough to check MongoStore's logic. A real-server run is in mongo.test.js.
function fakeDb() {
  const cols = {};
  const col = (name) => (cols[name] = cols[name] || {
    docs: new Map(), indexes: [],
    async createIndex(keys, opts) { this.indexes.push({ keys, opts }); },
    async findOne(q) { return this.docs.get(q._id) || null; },
    async updateOne(q, u, o) { const d = this.docs.get(q._id); if (!d && !o.upsert) return; this.docs.set(q._id, { ...(d || { _id: q._id }), ...u.$set }); },
    async deleteOne(q) { this.docs.delete(q._id); },
    async insertOne(doc) { if (this.docs.has(doc._id)) { const e = new Error('dup'); e.code = 11000; throw e; } this.docs.set(doc._id, doc); }
  });
  return { collection: col, cols };
}
test('mongo store: same behaviour as the JSON store, with TTL indexes', async () => {
  const db = fakeDb();
  const st = await new MongoStore(db).init();
  assert.deepEqual(db.cols.sessions.indexes[0], { keys: { updatedAt: 1 }, opts: { expireAfterSeconds: 365 * 86400 } });
  assert.deepEqual(db.cols.seen.indexes[0], { keys: { at: 1 }, opts: { expireAfterSeconds: 7 * 86400 } });
  assert.deepEqual(await st.getSession('a'), { state: 'menu', data: {}, notes: [] });
  await st.setSession('a', { state: 'notes', data: {}, notes: [{ text: 'n', done: false }], extra: 'dropped' });
  assert.deepEqual(await st.getSession('a'), { state: 'notes', data: {}, notes: [{ text: 'n', done: false }] });
  assert.ok(db.cols.sessions.docs.get('a').updatedAt instanceof Date);
  await st.deleteSession('a');
  assert.equal(db.cols.sessions.docs.has('a'), false);
  assert.equal(await st.claimMessage('m'), true);
  assert.equal(await st.claimMessage('m'), false);
});

test('webhook: "delete my data" then "yes" erases the stored session', async () => {
  const t = boot();
  try {
    const send = async (payload) => {
      const raw = JSON.stringify(payload);
      await fetch(t.base + '/webhook', { method: 'POST', headers: { 'content-type': 'application/json', 'x-hub-signature-256': sign(Buffer.from(raw)) }, body: raw });
      await t.app.idle();
    };
    await send(buttonPayload('d1', '234', 'notes'));
    await send(textPayload('d2', '234', 'add Something private'));
    assert.ok(t.store.data.sessions['234']);
    await send(textPayload('d3', '234', 'delete my data'));
    await send(textPayload('d4', '234', 'yes'));
    assert.equal(t.store.data.sessions['234'], undefined);
    const onDisk = JSON.parse(fs.readFileSync(path.join(t.dir, 's.json'), 'utf8'));
    assert.equal(onDisk.sessions['234'], undefined);
    assert.match(t.sent.at(-1).reply.body, /deleted everything/);
  } finally { t.server.close(); }
});

// ---------- typed button names ----------
test('flow: typing a button name works like tapping it, from any state (the "Mock defense" bug)', async () => {
  // The exact case from the real chat: in the guides menu, the student typed "Mock defense".
  let r = await handle({}, { kind: 'text', text: 'guide' });
  assert.equal(r.session.state, 'guide_menu');
  r = await handle(r.session, { kind: 'text', text: 'Mock defense' });
  assert.equal(r.session.state, 'defence_wait_text');
  assert.match(r.replies[0].body, /Paste one paragraph/);

  for (const [typed, state] of [['mock defence', 'defence_wait_text'], ['Check my topic', 'topic_wait'], ['supervisor notes', 'notes'], ['Notes.', 'notes'], ['Data analysis', 'guide_section'], ['research methods', 'guide_section'], ['Chapter guide', 'guide_section']]) {
    const x = await handle({ state: 'guide_menu', data: {}, notes: [] }, { kind: 'text', text: typed });
    assert.equal(x.session.state, state, typed);
  }
});
test('flow: typed names do not hijack a pasted paragraph, a topic, or the delete confirmation', async () => {
  let r = await handle({}, { kind: 'button', buttonId: 'defence' });
  r = await handle(r.session, { kind: 'text', text: 'We used data analysis on a sample of 120 students with a questionnaire, and the accuracy was 84.5%.' });
  assert.equal(r.session.state, 'defence_q');
  r = await handle({}, { kind: 'button', buttonId: 'topic' });
  r = await handle(r.session, { kind: 'text', text: 'Data analysis of student dropout in one department' });
  assert.equal(r.session.state, 'topic_wait');
  r = await handle({ state: 'delete_confirm', data: {}, notes: [{ text: 'keep', done: false }] }, { kind: 'text', text: 'notes' });
  assert.ok(!r.deleteData);
  assert.match(r.replies[0].body, /Nothing was deleted/);
});
