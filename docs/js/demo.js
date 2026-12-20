/* Demo on the landing page. Runs entirely in the browser: nothing typed here is sent anywhere. */
(function () {
  'use strict';
  var P = window.PanelQuestions;
  var input = document.getElementById('para');
  var list = document.getElementById('qlist');
  var err = document.getElementById('err');
  var go = document.getElementById('ask');
  var reset = document.getElementById('reset-example');
  if (!P || !input || !list) return;

  var EXAMPLE = input.value;

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }

  // Put the student's own sentence on screen with a highlighter over it.
  function quoteNode(quote) {
    var p = el('p', 'quote');
    p.appendChild(document.createTextNode('From your text: '));
    var m = el('mark', null, quote);
    p.appendChild(m);
    return p;
  }

  var n = 0;
  function renderItem(item) {
    n += 1;
    var li = el('li', 'qitem');
    li.appendChild(el('p', 'q', item.q));
    if (item.quote) li.appendChild(quoteNode(item.quote));
    li.appendChild(el('p', 'why', 'Why this question: ' + item.because));

    var d = el('details');
    d.appendChild(el('summary', null, 'Try answering it'));
    var ta = el('textarea', 'form-control');
    var id = 'ans' + n;
    ta.id = id;
    ta.setAttribute('aria-label', 'Your answer to: ' + item.q);
    ta.placeholder = 'Type the answer you would give in the room.';
    var btn = el('button', 'btn btn-sm btn-outline-primary mt-2', 'Check my answer');
    btn.type = 'button';
    var out = el('ul', 'check-out');
    out.setAttribute('aria-live', 'polite');
    btn.addEventListener('click', function () {
      var r = P.checkAnswer(ta.value);
      out.textContent = '';
      r.notes.forEach(function (t) { out.appendChild(el('li', null, t)); });
      var tag = el('li', 'mono', 'Rule-based check of length, reason and number. Not AI.');
      tag.style.fontSize = '.75rem'; tag.style.listStyle = 'none'; tag.style.marginLeft = '-1.1rem';
      out.appendChild(tag);
    });
    d.appendChild(ta); d.appendChild(btn); d.appendChild(out);
    li.appendChild(d);
    return li;
  }

  function run() {
    var r = P.panelQuestions(input.value, { max: 5 });
    list.textContent = '';
    n = 0;
    err.textContent = '';
    if (!r.ok) { err.textContent = r.error; return; }
    r.items.forEach(function (it) { list.appendChild(renderItem(it)); });
  }

  go.addEventListener('click', run);
  reset.addEventListener('click', function () { input.value = EXAMPLE; run(); });
  run(); // the page opens with the example already answered
})();
