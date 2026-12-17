/*
 * multipage.js: form-multipage.html. ?step=1|2|3|done
 * Arriving at a step carries the previous step's answers in the query string;
 * they are merged into sessionStorage so the summary covers every page.
 */
(function () {
  if (window.PAGE_DISABLED) return;
  var KEY = 'tp-multipage-form';
  var $ = function (id) { return document.getElementById(id); };
  var qs = new URLSearchParams(location.search);
  var step = qs.get('step') || '1';
  if (!/^(1|2|3|done)$/.test(step)) step = '1';

  var saved = {};
  try { saved = JSON.parse(sessionStorage.getItem(KEY) || '{}'); } catch (e) {}
  qs.forEach(function (v, k) {
    if (/^(step|accountId|env)$/.test(k)) return;
    saved[k] = v;
  });
  try { sessionStorage.setItem(KEY, JSON.stringify(saved)); } catch (e) {}

  var n = step === 'done' ? 4 : +step;
  $('mp-title').textContent = step === 'done' ? 'done' : 'step ' + step + ' of 3';
  document.title = document.title.replace(/Multi-page form.*/, 'Multi-page form · ' + $('mp-title').textContent);
  document.querySelectorAll('.steps span').forEach(function (s, i) { s.classList.toggle('done', i < n); });
  $('mp-saved').textContent = JSON.stringify(saved, null, 2);

  if (step === 'done') {
    $('mp-done').hidden = false;
    $('mp-summary').textContent = JSON.stringify(saved, null, 2);
    window.tpLog('[form] multipage: completed');
    $('mp-restart').addEventListener('click', function () { try { sessionStorage.removeItem(KEY); } catch (e) {} });
    return;
  }

  var f = $('mp-step-' + step);
  f.hidden = false;
  // prefill from earlier visits
  Array.prototype.forEach.call(f.elements, function (el) {
    if (!el.name || el.type === 'hidden' || saved[el.name] === undefined) return;
    if (el.type === 'radio' || el.type === 'checkbox') el.checked = el.value === saved[el.name];
    else el.value = saved[el.name];
  });
  var budget = $('mp-budget');
  if (budget) {
    var upd = function () { $('mp-budget-out').textContent = '$' + budget.value; };
    budget.addEventListener('input', upd); upd();
  }
  f.addEventListener('submit', function () {
    window.addTestParams(f);
    window.tpLog('[form] multipage: step ' + step + ' submitted');
  });
  f.addEventListener('invalid', function (e) { window.tpLog('[form] multipage: invalid ' + e.target.name); }, true);
  window.tpLog('[form] multipage: step ' + step + ' shown');
})();
