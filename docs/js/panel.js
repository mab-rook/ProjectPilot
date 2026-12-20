/*
 * ProjectPilot panel questions.
 *
 * This is plain rule-based code. It does NOT use AI.
 * It looks for words in the student's own text (sample size, test names,
 * model names, "questionnaire" and so on) and picks questions a defence
 * panel could ask about those words. Every question comes with the reason
 * it was picked, so the student can see why it was asked.
 *
 * The same file runs in the browser (landing page demo) and in Node (WhatsApp bot).
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.PanelQuestions = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var MIN_CHARS = 40;

  // Each rule: a pattern to find, the question to ask, and why it was asked.
  // `q` and `because` may use {n} (a number found next to the match) and {quote}.
  var RULES = [
    {
      id: 'sample',
      re: /\b(sample (size )?of|respondents?|participants?|n\s*=\s*\d+|\d+\s+(students|respondents|participants|people))\b/i,
      numbers: [/\d[\d,]*\s+(?:students|respondents|participants|people)/i, /sample (?:size )?of\s*\d[\d,]*/i, /n\s*=\s*\d[\d,]*/i],
      q: function (n) {
        return n
          ? 'You wrote "' + n + '". How did you decide on that number, and what would change if it were half?'
          : 'How did you decide on your sample size, and what would change if it were smaller?';
      },
      because: 'You mention a sample or respondents.'
    },
    {
      id: 'sampling',
      re: /\b(random|purposive|convenience|stratified|snowball|simple random|sampling (technique|method))\b/i,
      q: function () { return 'Why that sampling method and not another? What kind of bias does it leave in?'; },
      because: 'You name a sampling method.'
    },
    {
      id: 'questionnaire',
      re: /\b(questionnaire|survey|likert|interview guide)\b/i,
      q: function () { return 'Who checked your questionnaire before you used it, and how do you know it measures what you meant?'; },
      because: 'You used a questionnaire or survey.'
    },
    {
      id: 'reliability',
      re: /\b(cronbach|reliab\w+|validity|valid)\b/i,
      q: function () { return 'What reliability or validity result did you get, and what does that number tell a reader in plain words?'; },
      because: 'You mention reliability or validity.'
    },
    {
      id: 'stat-test',
      re: /\b(regression|correlation|t-?test|chi-?square|anova|spss|p\s*[<=>]\s*0?\.\d+|p-?value|significan\w+|mean score|standard deviation)\b/i,
      q: function () { return 'Why did you pick that statistical test? What does it assume about your data, and did your data meet that?'; },
      because: 'You use a statistical test or result.'
    },
    {
      id: 'hypothesis',
      re: /\b(hypothes[ie]s|null hypothesis|alternative hypothesis)\b/i,
      q: function () { return 'State your null hypothesis. What result would have made you reject it?'; },
      because: 'You mention a hypothesis.'
    },
    {
      id: 'model',
      re: /\b(na[iï]ve bayes|svm|support vector|random forest|neural network|decision tree|logistic regression|k-?means|classifier|machine learning|deep learning|model)\b/i,
      q: function () { return 'Why this model and not a simpler or a different one? What did you compare it with?'; },
      because: 'You use a model or classifier.'
    },
    {
      id: 'accuracy',
      re: /\b(accuracy|precision|recall|f1|f-?score|confusion matrix)\b/i,
      numbers: [/\d{1,3}(?:\.\d+)?\s*%/],
      q: function (n) {
        return n
          ? 'You report "' + n + '". What does that number hide, and how did you split your data for training and testing?'
          : 'What does your accuracy figure hide, and how did you split your data for training and testing?';
      },
      because: 'You report a performance figure.'
    },
    {
      id: 'dataset',
      re: /\b(dataset|data set|collected from|data source|scraped|corpus|records?)\b/i,
      q: function () { return 'Where exactly did your data come from, and could another student repeat your collection and get the same data?'; },
      because: 'You describe where your data came from.'
    },
    {
      id: 'system',
      re: /\b(system|application|app|website|database|mysql|mongodb|node|python|java|php|react|android|api|framework|prototype)\b/i,
      q: function () { return 'Why this tool set and not another? What did you test, and what happens when part of it fails?'; },
      because: 'You describe a system you built.'
    },
    {
      id: 'objectives',
      re: /\b(objectives?|aims?|purpose of (the|this) (study|project))\b/i,
      q: function () { return 'Take each objective in turn. Show me the page in your results that answers it.'; },
      because: 'You state objectives.'
    },
    {
      id: 'literature',
      re: /\b(literature|previous (studies|work|research)|et al|gap in|related work)\b/i,
      q: function () { return 'What gap did you find in earlier work, and which source shows that gap?'; },
      because: 'You refer to earlier studies.'
    },
    {
      id: 'findings',
      re: /\b(findings?|results? (show|shows|indicate|revealed)|concluded?|conclusion|recommend\w*)\b/i,
      q: function () { return 'Which of your findings are you most sure of, and which would you want to check again?'; },
      because: 'You state findings or a conclusion.'
    },
    {
      id: 'limits',
      re: /\b(limitations?|delimitations?|scope of|only (covers|includes))\b/i,
      q: function () { return 'What is the biggest limit of your study, and how would it change your result if it were removed?'; },
      because: 'You state limits or scope.'
    },
    {
      id: 'ethics',
      re: /\b(consent|ethic\w*|confidential\w*|anonym\w*)\b/i,
      q: function () { return 'How did you protect the people in your data, and what did you tell them before they took part?'; },
      because: 'You mention consent or ethics.'
    }
  ];

  // Always available, used to fill up to the limit.
  var FALLBACKS = [
    { q: 'In two sentences, what does your project add that was not there before?', because: 'A panel nearly always asks for the contribution.' },
    { q: 'If you started again tomorrow, what is the first thing you would change?', because: 'A panel often asks what you would do differently.' },
    { q: 'Who would use your result, and what would they do differently because of it?', because: 'A panel often asks who benefits.' }
  ];

  function sentences(text) {
    return String(text).replace(/\s+/g, ' ').trim().split(/(?<=[.!?])\s+/);
  }

  function firstSentenceWith(text, re) {
    var list = sentences(text);
    for (var i = 0; i < list.length; i++) if (re.test(list[i])) return list[i];
    return '';
  }

  function trim(s, n) {
    s = s.trim();
    return s.length > n ? s.slice(0, n - 1).trimEnd() + '…' : s;
  }

  // First number pattern that matches, kept in the student's own words (for example "120 students" or "84%").
  function findNumber(rule, text) {
    if (!rule.numbers) return '';
    for (var i = 0; i < rule.numbers.length; i++) {
      var m = String(text).match(rule.numbers[i]);
      if (m) return trim(m[0].replace(/\s+/g, ' '), 40);
    }
    return '';
  }

  /**
   * @param {string} text  a paragraph from the student's project
   * @param {{max?: number}} [opts]
   * @returns {{ok: boolean, error?: string, items: Array<{q: string, because: string, quote: string}>}}
   */
  function panelQuestions(text, opts) {
    var max = (opts && opts.max) || 5;
    var t = String(text || '').replace(/\s+/g, ' ').trim();
    if (t.length < MIN_CHARS) {
      return { ok: false, error: 'Paste at least two sentences from your project so the questions can come from your own words.', items: [] };
    }
    var items = [];
    for (var i = 0; i < RULES.length && items.length < max; i++) {
      var rule = RULES[i];
      if (!rule.re.test(t)) continue;
      var n = findNumber(rule, t);
      items.push({
        q: rule.q(n),
        because: rule.because,
        quote: trim(firstSentenceWith(t, rule.re), 160)
      });
    }
    for (var j = 0; j < FALLBACKS.length && items.length < max; j++) {
      items.push({ q: FALLBACKS[j].q, because: FALLBACKS[j].because, quote: '' });
    }
    return { ok: true, items: items };
  }

  /**
   * A rough check of a spoken or typed answer. Rules only, no AI.
   * It looks at length and whether the answer gives a reason or a number.
   */
  function checkAnswer(answer) {
    var a = String(answer || '').trim();
    var words = a ? a.split(/\s+/).length : 0;
    var notes = [];
    if (words < 12) notes.push('Short. A panel usually wants a reason, not only a name. Aim for two or three sentences.');
    if (!/\b(because|since|so that|therefore|which is why|due to)\b/i.test(a)) notes.push('No reason given. Try "I chose X because ...".');
    if (!/\d/.test(a)) notes.push('No number or example. A figure from your own work makes the answer harder to challenge.');
    if (!notes.length) notes.push('This has a reason, some length and a number. Say it aloud once and keep it under a minute.');
    return { words: words, notes: notes };
  }

  /**
   * A rough check of a topic sentence. Rules only, no AI.
   */
  function checkTopic(topic) {
    var t = String(topic || '').replace(/\s+/g, ' ').trim();
    var flags = [];
    if (t.length < 25) flags.push('Too short to judge. Write it as one full sentence.');
    if (!/\b(effect|impact|influence|relationship|prediction|predict|detect\w*|classif\w*|design|develop\w*|implement\w*|analys\w+|evaluat\w+|assess\w*|compar\w+|factors?)\b/i.test(t))
      flags.push('No clear action word (for example: effect of, design of, prediction of, analysis of). Say what you will do or measure.');
    if (!/\b(in|at|among|of|for|using)\b\s+\S+/i.test(t) || !/\b(students?|patients?|farmers?|users?|customers?|staff|schools?|hospitals?|university|state|nigeria|lagos|ogbomoso|market|firms?|banks?|data)\b/i.test(t))
      flags.push('No clear group or place. Say who or where (for example: among 400-level students of one department).');
    if ((t.match(/\band\b/gi) || []).length >= 3) flags.push('Three or more "and" in one topic. This may be too wide for one project.');
    var questions = [
      'Where will your data come from, and do you already have access to it?',
      'How many weeks do you have, and can this be finished in that time?'
    ];
    return { flags: flags, questions: questions };
  }

  return { panelQuestions: panelQuestions, checkAnswer: checkAnswer, checkTopic: checkTopic, MIN_CHARS: MIN_CHARS };
});
