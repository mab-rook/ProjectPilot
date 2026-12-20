'use strict';

/**
 * Optional AI feedback on one mock-defence answer.
 *
 * Request shape follows Anthropic's Messages API page: POST https://api.anthropic.com/v1/messages
 * with headers x-api-key, anthropic-version: 2023-06-01 and content-type: application/json,
 * and a body with model, max_tokens, system and messages. The reply text is in content[].text.
 *
 * STATUS: written from the docs and unit-tested with a fake fetch only.
 * It has not been run against the live API yet.
 */
const SYSTEM =
  'You help a Nigerian university student prepare for the defence of their final-year project. ' +
  'You are given one question a panel could ask and the student\'s answer. ' +
  'Reply in plain English, in at most 70 words: one thing that works, then one thing missing. ' +
  'Do not write a better answer for the student. Do not invent facts about their project.';

function makeAiFeedback(cfg, fetchImpl = fetch) {
  if (!cfg.aiFeedback || !cfg.anthropicKey) return null;
  return async function aiFeedback({ question, answer, paragraph }) {
    const res = await fetchImpl('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'x-api-key': cfg.anthropicKey,
        'anthropic-version': '2023-06-01',
        'content-type': 'application/json'
      },
      body: JSON.stringify({
        model: cfg.aiModel,
        max_tokens: 250,
        system: SYSTEM,
        messages: [
          {
            role: 'user',
            content:
              'Paragraph from the project:\n' + paragraph +
              '\n\nPanel question:\n' + question +
              '\n\nStudent answer:\n' + answer
          }
        ]
      })
    });
    if (!res.ok) throw new Error('AI request failed (' + res.status + ')');
    const json = await res.json();
    const text = (json.content || []).filter((b) => b.type === 'text').map((b) => b.text).join('\n').trim();
    return text || null;
  };
}

module.exports = { makeAiFeedback, SYSTEM };
