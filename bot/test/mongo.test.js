'use strict';
// Runs MongoStore against a real MongoDB server. Skipped unless MONGO_TEST_URI is set, for example:
//   MONGO_TEST_URI=mongodb://127.0.0.1:27017 npm test
const test = require('node:test');
const assert = require('node:assert/strict');
const { MongoClient } = require('mongodb');
const { MongoStore } = require('../src/store.js');

const uri = process.env.MONGO_TEST_URI;

test('mongo (real server): sessions, delete, duplicate message ids, TTL indexes', { skip: !uri && 'MONGO_TEST_URI not set' }, async () => {
  const client = new MongoClient(uri);
  await client.connect();
  const db = client.db('projectpilot_test_' + Date.now());
  try {
    const st = await new MongoStore(db).init();
    await st.setSession('234', { state: 'notes', data: {}, notes: [{ text: 'Fix chapter 3', done: false }] });
    assert.equal((await st.getSession('234')).notes[0].text, 'Fix chapter 3');
    await st.deleteSession('234');
    assert.deepEqual(await st.getSession('234'), { state: 'menu', data: {}, notes: [] });
    assert.equal(await st.claimMessage('wamid.1'), true);
    assert.equal(await st.claimMessage('wamid.1'), false);
    const [a, b] = await Promise.all([st.claimMessage('wamid.2'), st.claimMessage('wamid.2')]);
    assert.equal(a !== b, true, 'exactly one of two racing deliveries wins');
    const idx = await db.collection('sessions').indexes();
    assert.ok(idx.some((i) => i.key.updatedAt === 1 && i.expireAfterSeconds === 365 * 86400));
  } finally {
    await db.dropDatabase();
    await client.close();
  }
});
