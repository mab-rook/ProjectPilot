'use strict';
const fs = require('node:fs');
const path = require('node:path');

const MAX_SEEN = 500;

// A small JSON file store. Fine for a prototype with a few hundred students.
// Move to MongoDB when real usage starts.
class Store {
  constructor(file) {
    this.file = file;
    this.data = { sessions: {}, seen: [] };
    try {
      this.data = JSON.parse(fs.readFileSync(file, 'utf8'));
    } catch (e) {
      if (e.code !== 'ENOENT') throw e;
    }
  }

  getSession(id) {
    return this.data.sessions[id] || { state: 'menu', data: {}, notes: [] };
  }

  setSession(id, session) {
    this.data.sessions[id] = session;
    this._save();
  }

  // Meta retries a POST that is not acknowledged, so the same message can arrive twice.
  alreadySeen(messageId) {
    return this.data.seen.includes(messageId);
  }

  markSeen(messageId) {
    this.data.seen.push(messageId);
    if (this.data.seen.length > MAX_SEEN) this.data.seen.splice(0, this.data.seen.length - MAX_SEEN);
    this._save();
  }

  _save() {
    fs.mkdirSync(path.dirname(this.file), { recursive: true });
    const tmp = this.file + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(this.data));
    fs.renameSync(tmp, this.file);
  }
}

module.exports = { Store };
