'use strict';
// Runs the real bot flow on an example paragraph and prints the conversation as JSON.
// The landing page's "sample chat" is this output, pasted in as static HTML.
// Run:  node tools/make-transcript.js
const { handle } = require('../bot/src/flow.js');

const PARAGRAPH =
  'We collected data with a questionnaire from a sample of 120 final-year students. ' +
  'The Naive Bayes classifier reached an accuracy of 84.5% on the test set. ' +
  'Our objectives were to measure attendance and predict grades.';
const ANSWER = 'I chose 120 because that was the number of students in the department who agreed to take part.';

(async () => {
  const chat = [];
  let session = {};
  const user = (t) => chat.push({ from: 'user', text: t });
  const bot = (replies) => replies.forEach((r) => chat.push({ from: 'bot', text: r.body, buttons: r.buttons ? r.buttons.map((b) => b.title) : undefined }));

  user('hi');
  let r = await handle(session, { kind: 'text', text: 'hi' }); session = r.session; bot(r.replies);
  user('[taps] Mock defence');
  r = await handle(session, { kind: 'button', buttonId: 'defence' }); session = r.session; bot(r.replies);
  user(PARAGRAPH);
  r = await handle(session, { kind: 'text', text: PARAGRAPH }); session = r.session; bot(r.replies);
  user(ANSWER);
  r = await handle(session, { kind: 'text', text: ANSWER }); session = r.session; bot(r.replies);
  console.log(JSON.stringify(chat, null, 2));
})();
