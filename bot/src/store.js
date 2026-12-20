'use strict';
const fs = require('node:fs');
const path = require('node:path');

/*
 * Two stores with the same async interface:
 *   getSession(waId)      -> session ({ state, data, notes })
 *   setSession(waId, s)   -> saves it, with updatedAt
 *   deleteSession(waId)   -> removes everything kept about that student
 *   claimMessage(msgId)   -> true the first time a message id is seen, false on a repeat delivery
 *
 * MongoStore is for real use. JsonStore is for local runs and tests.
 * Both drop a student's data after RETENTION_DAYS without a message (see docs/privacy.html).
 */

const DAY = 24 * 60 * 60 * 1000;
const RETENTION_DAYS = 365;
const SEEN_DAYS = 7;          // Meta retries for hours at most; a week is plenty.
const MAX_SEEN_JSON = 500;

const emptySession = () => ({ state: 'menu', data: {}, notes: [] });
const strip = (doc) => ({ state: doc.state, data: doc.data || {}, notes: doc.notes || [] });

class JsonStore {
  constructor(file, { now = () => Date.now() } = {}) {
    this.file = file;
    this.now = now;
    this.data = { sessions: {}, seen: [] };
    try {
      this.data = JSON.parse(fs.readFileSync(file, 'utf8'));
    } catch (e) {
      if (e.code !== 'ENOENT') throw e;
    }
    this.data.sessions = this.data.sessions || {};
    this.data.seen = this.data.seen || [];
    this._prune();
  }

  async getSession(id) {
    const s = this.data.sessions[id];
    if (!s || this._expired(s)) return emptySession();
    return strip(s);
  }

  async setSession(id, session) {
    this.data.sessions[id] = { ...strip(session), updatedAt: new Date(this.now()).toISOString() };
    this._save();
  }

  async deleteSession(id) {
    delete this.data.sessions[id];
    this._save();
  }

  async claimMessage(messageId) {
    if (this.data.seen.includes(messageId)) return false;
    this.data.seen.push(messageId);
    if (this.data.seen.length > MAX_SEEN_JSON) this.data.seen.splice(0, this.data.seen.length - MAX_SEEN_JSON);
    this._save();
    return true;
  }

  async close() {}

  _expired(s) {
    return s.updatedAt && this.now() - Date.parse(s.updatedAt) > RETENTION_DAYS * DAY;
  }

  _prune() {
    for (const [id, s] of Object.entries(this.data.sessions)) if (this._expired(s)) delete this.data.sessions[id];
  }

  _save() {
    fs.mkdirSync(path.dirname(this.file), { recursive: true });
    const tmp = this.file + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(this.data));
    fs.renameSync(tmp, this.file);
  }
}

/**
 * MongoDB store. `db` is a connected Db from the official `mongodb` driver
 * (or anything with the same collection methods, which is how the tests run it).
 * Collections:
 *   sessions: { _id: waId, state, data, notes, updatedAt }  TTL index on updatedAt
 *   seen:     { _id: messageId, at }                         TTL index on at
 */
class MongoStore {
  constructor(db, { client = null, now = () => Date.now() } = {}) {
    this.client = client;
    this.now = now;
    this.sessions = db.collection('sessions');
    this.seen = db.collection('seen');
  }

  async init() {
    await this.sessions.createIndex({ updatedAt: 1 }, { expireAfterSeconds: RETENTION_DAYS * 86400 });
    await this.seen.createIndex({ at: 1 }, { expireAfterSeconds: SEEN_DAYS * 86400 });
    return this;
  }

  async getSession(id) {
    const doc = await this.sessions.findOne({ _id: id });
    return doc ? strip(doc) : emptySession();
  }

  async setSession(id, session) {
    const s = strip(session);
    await this.sessions.updateOne(
      { _id: id },
      { $set: { state: s.state, data: s.data, notes: s.notes, updatedAt: new Date(this.now()) } },
      { upsert: true }
    );
  }

  async deleteSession(id) {
    await this.sessions.deleteOne({ _id: id });
  }

  // insertOne on a unique _id is atomic, so two deliveries racing each other cannot both win.
  async claimMessage(messageId) {
    try {
      await this.seen.insertOne({ _id: messageId, at: new Date(this.now()) });
      return true;
    } catch (e) {
      if (e && e.code === 11000) return false; // duplicate key: already handled
      throw e;
    }
  }

  async close() {
    if (this.client) await this.client.close();
  }
}

/** Pick the store from config: MongoDB when MONGODB_URI is set, otherwise the JSON file. */
async function createStore(cfg) {
  if (cfg.mongoUri) {
    const { MongoClient } = require('mongodb');
    const client = new MongoClient(cfg.mongoUri);
    await client.connect();
    return new MongoStore(client.db(cfg.mongoDb), { client }).init();
  }
  return new JsonStore(cfg.dataFile);
}

module.exports = { JsonStore, MongoStore, createStore, RETENTION_DAYS, SEEN_DAYS };
