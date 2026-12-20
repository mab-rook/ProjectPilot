'use strict';
// The panel-question rules live in docs/js/panel.js so the website demo and the bot share one source.
const panel = require('../../docs/js/panel.js');
// The guides live in docs/js/guides.js for the same reason: the website shows the same text.
const guides = require('../../docs/js/guides.js');

const BTN = {
  topic: { id: 'topic', title: 'Check my topic' },
  defence: { id: 'defence', title: 'Mock defence' },
  notes: { id: 'notes', title: 'Supervisor notes' }
};
const GUIDE_BTNS = guides.SECTIONS.map((g) => ({ id: 'guide_' + g.id, title: g.button }));

const text = (body) => ({ type: 'text', body });
const buttons = (body, list) => ({ type: 'buttons', body, buttons: list });

function menu() {
  return buttons(
    'ProjectPilot here. I help you prepare your final-year project. I do not write it for you.\n\nWhat do you need?\n\n' +
      'Also: type *guide* for chapter, method and data-analysis guides, or *privacy* to see or delete what I keep about you.',
    [BTN.topic, BTN.defence, BTN.notes]
  );
}

const MENU_WORDS = /^(menu|hi|hello|hey|start|help|restart)$/i;
const GUIDE_WORDS = /^(guide|guides|learn)$/i;
const PRIVACY_WORDS = /^(privacy|my data)$/i;
const DELETE_WORDS = /^(delete|delete my data|delete data)$/i;

// Students often type a button's name instead of tapping it ("Mock defense", "data analysis").
// A typed name works the same as the tap. Whole message only, so a pasted paragraph never matches.
const TYPED_BUTTONS = [
  [/^mock\s*defen[cs]e$/i, 'defence'],
  [/^check\s*(my\s*)?topic$/i, 'topic'],
  [/^(supervisor\s*)?notes$/i, 'notes'],
  [/^chapters?\s*guides?$/i, 'guide_chapters'],
  [/^research\s*methods?$/i, 'guide_methods'],
  [/^data\s*analysis$/i, 'guide_analysis']
];
function typedButton(msg) {
  const clean = msg.replace(/[.!?]+$/, '').trim();
  const hit = TYPED_BUTTONS.find(([re]) => re.test(clean));
  return hit ? hit[1] : null;
}

function guideMenu() {
  return buttons('Guides. Each one explains an idea, what a panel may ask, and common mistakes. Pick one:', GUIDE_BTNS);
}

function sectionList(sec) {
  const lines = ['*' + sec.title + '*', sec.intro, ''];
  sec.items.forEach((it, i) => lines.push(`${i + 1}. ${it.title}`));
  lines.push('', 'Send a number to read it. Type *guide* for the other guides, or *menu*.');
  return text(lines.join('\n'));
}

function privacyText(deps) {
  const lines = [
    'What I keep about you:',
    '- your WhatsApp number',
    '- where you are in the menu',
    '- your supervisor notes',
    '- during a mock defence, the paragraph you pasted, until the questions end',
    '',
    'I do not keep your answers or the topics you check. Everything is deleted 12 months after your last message.'
  ];
  if (deps.ai) lines.push('', 'AI feedback is on: the question, your answer and your paragraph are sent to Anthropic\'s API to write feedback.');
  if (deps.privacyUrl) lines.push('', 'Full privacy note: ' + deps.privacyUrl);
  lines.push('', 'To delete everything now, type *delete my data*.');
  return text(lines.join('\n'));
}

function fresh(session) {
  return { ...session, state: 'menu', data: {} };
}

function formatNotes(notes) {
  if (!notes.length) return 'No notes yet.';
  return notes.map((n, i) => `${i + 1}. [${n.done ? 'x' : ' '}] ${n.text}`).join('\n');
}

const NOTES_HELP =
  'Send one of these:\n' +
  'add <comment>   save a supervisor comment\n' +
  'done <number>   tick one off\n' +
  'list            show all\n' +
  'clear           remove the ticked ones\n' +
  'menu            go back';

/**
 * Handle one incoming message.
 * input:   { kind: 'text', text } | { kind: 'button', buttonId } | { kind: 'other' }
 * session: { state, data, notes }
 * deps:    { ai?: async ({question, answer, paragraph}) => string|null, log?, privacyUrl? }
 * returns: { session, replies, deleteData? }  deleteData: true means the caller must erase this student's stored data
 */
async function handle(session, input, deps = {}) {
  let s = { state: 'menu', data: {}, notes: [], ...session };
  s.notes = s.notes || [];

  if (input.kind === 'other') {
    return { session: s, replies: [text('I can only read text and button taps for now. Type menu to start.')] };
  }

  // Button taps from the menu
  if (input.kind === 'button') {
    if (input.buttonId === 'topic') {
      s = { ...s, state: 'topic_wait', data: {} };
      return { session: s, replies: [text('Send your topic in one sentence. Example: "Prediction of student dropout among 300-level students of one department".')] };
    }
    if (input.buttonId === 'defence') {
      s = { ...s, state: 'defence_wait_text', data: {} };
      return { session: s, replies: [text('Paste one paragraph from your project, a few sentences long. I will ask what a panel could ask about it, using your own words.')] };
    }
    if (input.buttonId === 'notes') {
      s = { ...s, state: 'notes', data: {} };
      return { session: s, replies: [text('Your supervisor notes:\n' + formatNotes(s.notes) + '\n\n' + NOTES_HELP)] };
    }
    const sec = String(input.buttonId || '').startsWith('guide_') && guides.section(input.buttonId.slice(6));
    if (sec) {
      s = { ...s, state: 'guide_section', data: { section: sec.id } };
      return { session: s, replies: [sectionList(sec)] };
    }
    return { session: fresh(s), replies: [menu()] };
  }

  const msg = (input.text || '').trim();
  if (!msg) return { session: s, replies: [menu()] };
  if (MENU_WORDS.test(msg)) return { session: fresh(s), replies: [menu()] };
  if (GUIDE_WORDS.test(msg)) return { session: { ...s, state: 'guide_menu', data: {} }, replies: [guideMenu()] };
  if (PRIVACY_WORDS.test(msg)) return { session: fresh(s), replies: [privacyText(deps)] };
  if (DELETE_WORDS.test(msg)) {
    s = { ...s, state: 'delete_confirm', data: {} };
    return { session: s, replies: [text('This deletes your supervisor notes and everything else I keep about you. It cannot be undone.\n\nType *yes* to delete, or *menu* to keep it.')] };
  }

  const typed = s.state !== 'delete_confirm' && typedButton(msg);
  if (typed) return handle(s, { kind: 'button', buttonId: typed }, deps);

  switch (s.state) {
    case 'delete_confirm': {
      if (/^yes$/i.test(msg)) {
        return {
          session: { state: 'menu', data: {}, notes: [] },
          deleteData: true,
          replies: [text('Done. I have deleted everything I kept about you. If you message me again, I will start fresh.')]
        };
      }
      s = fresh(s);
      return { session: s, replies: [text('Nothing was deleted.'), menu()] };
    }

    case 'guide_menu':
      return { session: s, replies: [guideMenu()] };

    case 'guide_section': {
      const sec = guides.section(s.data.section);
      const n = /^\d+$/.test(msg) ? Number(msg) : 0;
      if (!sec) return { session: fresh(s), replies: [menu()] };
      if (n < 1 || n > sec.items.length) return { session: s, replies: [text(`Send a number from 1 to ${sec.items.length}, *guide* for the other guides, or *menu*.`)] };
      return { session: s, replies: [text(guides.toWhatsApp(sec.items[n - 1]) + `\n\nSend another number from 1 to ${sec.items.length}, *guide*, or *menu*.`)] };
    }

    case 'topic_wait': {
      const r = panel.checkTopic(msg);
      const lines = [];
      if (r.flags.length) {
        lines.push('A few things to fix in that topic:');
        r.flags.forEach((f, i) => lines.push(`${i + 1}. ${f}`));
      } else {
        lines.push('On the basics this topic reads clearly: it has an action, a group or place, and is not overloaded.');
      }
      lines.push('', 'Either way, answer these two before you commit:');
      r.questions.forEach((q, i) => lines.push(`${i + 1}. ${q}`));
      lines.push('', 'Send another topic to check, or type menu.');
      return { session: s, replies: [text(lines.join('\n'))] };
    }

    case 'defence_wait_text': {
      const r = panel.panelQuestions(msg, { max: 4 });
      if (!r.ok) return { session: s, replies: [text(r.error)] };
      s = { ...s, state: 'defence_q', data: { paragraph: msg, items: r.items, idx: 0, answered: 0 } };
      return { session: s, replies: [text(`I found ${r.items.length} questions. Answer each one the way you would in the room.\n\n${askText(s.data)}`)] };
    }

    case 'defence_q': {
      const d = s.data;
      const item = d.items[d.idx];
      const check = panel.checkAnswer(msg);
      const replies = [];
      let feedback = 'Quick check (rules, not AI):\n- ' + check.notes.join('\n- ');
      if (deps.ai) {
        try {
          const ai = await deps.ai({ question: item.q, answer: msg, paragraph: d.paragraph });
          if (ai) feedback = ai + '\n\nQuick check (rules):\n- ' + check.notes.join('\n- ');
        } catch (e) {
          if (deps.log) deps.log('ai feedback failed: ' + e.message);
        }
      }
      replies.push(text(feedback));
      const next = d.idx + 1;
      if (next < d.items.length) {
        s = { ...s, data: { ...d, idx: next, answered: d.answered + 1 } };
        replies.push(text(askText(s.data)));
      } else {
        s = { ...s, state: 'menu', data: {} };
        replies.push(text(`That was all ${d.items.length} questions. Run it again with a different paragraph, or type menu.`));
        replies.push(menu());
      }
      return { session: s, replies };
    }

    case 'notes': {
      const [cmdRaw, ...rest] = msg.split(/\s+/);
      const cmd = cmdRaw.toLowerCase();
      const arg = rest.join(' ').trim();
      if (cmd === 'add' && arg) {
        s = { ...s, notes: [...s.notes, { text: arg, done: false }] };
        return { session: s, replies: [text('Saved.\n' + formatNotes(s.notes))] };
      }
      if (cmd === 'done' && /^\d+$/.test(arg)) {
        const i = Number(arg) - 1;
        if (i < 0 || i >= s.notes.length) return { session: s, replies: [text('There is no note ' + arg + '.\n' + formatNotes(s.notes))] };
        const notes = s.notes.map((n, j) => (j === i ? { ...n, done: true } : n));
        s = { ...s, notes };
        return { session: s, replies: [text(formatNotes(notes))] };
      }
      if (cmd === 'list') return { session: s, replies: [text(formatNotes(s.notes))] };
      if (cmd === 'clear') {
        s = { ...s, notes: s.notes.filter((n) => !n.done) };
        return { session: s, replies: [text('Cleared the ticked ones.\n' + formatNotes(s.notes))] };
      }
      return { session: s, replies: [text(NOTES_HELP)] };
    }

    default:
      return { session: s, replies: [menu()] };
  }
}

function askText(d) {
  const item = d.items[d.idx];
  return `Question ${d.idx + 1} of ${d.items.length}\n${item.q}\n\n(Why this question: ${item.because})`;
}

module.exports = { handle, menu, BTN };
