/*
 * forms.js: behaviour for forms.html (form analytics test page).
 * No data is sent anywhere. Each form shows what it "sent" in a green result box.
 */
(function () {
  if (window.PAGE_DISABLED) return;
  var $ = function (id) { return document.getElementById(id); };
  var log = function (m) { window.tpLog('[form] ' + m); };
  function safe(name, fn) { try { fn(); } catch (e) { console.warn('[form] ' + name + ' failed:', e); } }

  function data(form) {
    var o = {};
    new FormData(form).forEach(function (v, k) {
      if (v instanceof File) v = v.name ? v.name + ' (' + v.size + ' B)' : '';
      if (/password|cc_number|cc_cvc/.test(k) && v) v = '•••• (hidden)';
      o[k] = o[k] === undefined ? v : [].concat(o[k], v);
    });
    return o;
  }
  function show(id, title, obj) {
    var el = $(id);
    el.textContent = title + (obj ? '\n' + JSON.stringify(obj, null, 2) : '');
    el.classList.add('show');
  }
  function fakeRequest(ms, fail) {
    return new Promise(function (res, rej) { setTimeout(function () { fail ? rej(new Error('Server error, try again')) : res(); }, ms); });
  }
  // Log field-level interactions for every form on the page (helps compare with the analytics report).
  document.addEventListener('focusin', function (e) {
    var f = e.target.form || (e.target.closest && e.target.closest('form'));
    if (f && e.target.name) log((f.name || f.id) + ': focus ' + e.target.name);
  });

  // ---------- 1. standard native submit ----------
  safe('standard', function () {
    var f = $('form-standard');
    f.addEventListener('submit', function () { window.addTestParams(f); log('standard: native submit'); });
    f.addEventListener('reset', function () { log('standard: reset'); });
    f.addEventListener('invalid', function (e) { log('standard: invalid ' + e.target.name); }, true);
    var qs = new URLSearchParams(location.search);
    if (qs.get('submitted') === 'standard') {
      var o = {};
      qs.forEach(function (v, k) { if (!/^(submitted|accountId|env)$/.test(k)) o[k] = v; });
      show('native-submitted', '✓ Standard form submitted with a full page load. Data received in the URL:', o);
      log('standard form arrived via page load');
    }
  });

  // ---------- 2. ajax + validation ----------
  safe('ajax', function () {
    var f = $('form-ajax'), attempts = 0;
    function check(input) {
      var rule = input.dataset.rule || '', v = input.value.trim(), msg = '';
      var p = rule.split(':'), kind = p[0], arg = p[1];
      if (!v) msg = 'Required';
      else if (kind === 'min' && v.length < +arg) msg = 'At least ' + arg + ' characters';
      else if (kind === 'email' && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v)) msg = 'Enter a valid email';
      else if (kind === 'password' && !(v.length >= 8 && /\d/.test(v) && /[A-Za-z]/.test(v))) msg = '8+ characters with a letter and a number';
      else if (kind === 'match' && v !== f.elements[arg].value) msg = 'Passwords do not match';
      else if (kind === 'range') { var r = arg.split('-'); if (+v < +r[0] || +v > +r[1]) msg = 'Must be ' + r[0] + '–' + r[1]; }
      input.classList.toggle('invalid', !!msg);
      input.setAttribute('aria-invalid', !!msg);
      input.parentElement.querySelector('.err').textContent = msg;
      if (msg) log('ajax: error on ' + input.name + ': ' + msg);
      return !msg;
    }
    f.querySelectorAll('[data-rule]').forEach(function (i) {
      i.addEventListener('blur', function () { if (i.value) check(i); });
    });
    f.addEventListener('submit', function (e) {
      e.preventDefault();
      var ok = true;
      f.querySelectorAll('[data-rule]').forEach(function (i) { ok = check(i) && ok; });
      if (!ok) { log('ajax: submit blocked by validation'); var first = f.querySelector('.invalid'); if (first) first.focus(); return; }
      var btn = f.querySelector('[type=submit]'); btn.disabled = true; btn.textContent = 'Creating…';
      attempts++;
      fakeRequest(1500, attempts === 1).then(function () {
        show('form-ajax-result', '✓ Account created (AJAX, no page load)', data(f)); log('ajax: submit success'); f.reset();
      }, function (err) {
        show('form-ajax-result', '✗ ' + err.message + ' (the first attempt always fails, submit again)'); $('form-ajax-result').style.background = '#fef3f2';
        log('ajax: submit failed (server error)');
      }).then(function () { btn.disabled = false; btn.textContent = 'Create account'; });
    });
  });

  // ---------- 3. SPA wizard ----------
  safe('spa wizard', function () {
    var f = $('form-spa'), steps = f.querySelectorAll('.wizard-step'), bars = f.querySelectorAll('.steps span'), cur = 1, max = steps.length;
    var back = f.querySelector('[data-wiz=back]'), next = f.querySelector('[data-wiz=next]'), submit = f.querySelector('[data-wiz=submit]');
    function render() {
      steps.forEach(function (s) { s.hidden = +s.dataset.step !== cur; });
      bars.forEach(function (b, i) { b.classList.toggle('done', i < cur); });
      back.disabled = cur === 1; next.hidden = cur === max; submit.hidden = cur !== max;
      if (cur === max) $('spa-review').textContent = JSON.stringify(data(f), null, 2);
    }
    function valid(step) {
      var ok = true;
      steps[step - 1].querySelectorAll('input,select,textarea').forEach(function (i) {
        var good = i.checkValidity(); i.classList.toggle('invalid', !good && i.type !== 'radio' && i.type !== 'checkbox');
        if (!good) ok = false;
      });
      if (!ok) { log('spa wizard: step ' + step + ' invalid'); steps[step - 1].querySelector(':invalid').focus(); }
      return ok;
    }
    function go(step, push) {
      cur = Math.max(1, Math.min(max, step)); render();
      if (push) history.pushState({ wizStep: cur }, '', '#step-' + cur);
      log('spa wizard: step ' + cur);
    }
    next.onclick = function () { if (valid(cur)) go(cur + 1, true); };
    back.onclick = function () { history.back(); };
    window.addEventListener('popstate', function () {
      // other anchors on the page (the contents links) also fire popstate: only react to wizard steps
      var m = /^#step-(\d)$/.exec(location.hash);
      if (m) go(+m[1], false);
      else if (cur > 1 && (!location.hash || location.hash === '#f-spa')) go(1, false);
    });
    f.addEventListener('submit', function (e) {
      e.preventDefault();
      if (!valid(cur)) return;
      submit.disabled = true; submit.textContent = 'Submitting…';
      fakeRequest(1000).then(function () {
        show('form-spa-result', '✓ Wizard submitted (4 steps, one page)', data(f)); log('spa wizard: submitted');
        f.reset(); submit.disabled = false; submit.textContent = 'Submit';
        history.replaceState(null, '', location.pathname + location.search + '#f-spa'); go(1, false);
      });
    });
    var m = /^#step-(\d)$/.exec(location.hash);
    if (m) { cur = 1; history.replaceState(null, '', location.pathname + location.search + '#step-1'); }
    render();
  });

  // ---------- 5. custom form ----------
  safe('custom', function () {
    var sel = $('cf-topic'), selBtn = sel.querySelector('.c-select-btn'), topic = '';
    selBtn.onclick = function () { sel.classList.toggle('open'); log('custom: dropdown ' + (sel.classList.contains('open') ? 'opened' : 'closed')); };
    sel.querySelectorAll('[role=option]').forEach(function (o) {
      o.onclick = function () {
        sel.querySelectorAll('[role=option]').forEach(function (x) { x.setAttribute('aria-selected', x === o); });
        topic = o.dataset.value; selBtn.textContent = o.textContent + ' ▾'; sel.classList.remove('open'); log('custom: topic ' + topic);
      };
    });
    document.addEventListener('click', function (e) { if (!sel.contains(e.target)) sel.classList.remove('open'); });
    $('cf-chips').addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      b.setAttribute('aria-pressed', b.getAttribute('aria-pressed') !== 'true'); log('custom: chip ' + b.textContent);
    });
    var rating = 0;
    $('cf-stars').addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      rating = +b.dataset.v;
      this.querySelectorAll('button').forEach(function (x) { x.classList.toggle('on', +x.dataset.v <= rating); }); log('custom: rating ' + rating);
    });
    document.querySelectorAll('#custom-form [role=checkbox]').forEach(function (c) {
      function t() { c.setAttribute('aria-checked', c.getAttribute('aria-checked') !== 'true'); log('custom: ' + c.id + ' ' + c.getAttribute('aria-checked')); }
      c.onclick = t; c.onkeydown = function (e) { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); t(); } };
    });
    function collect() {
      return {
        name: $('cf-name').value, topic: topic, message: $('cf-message').innerText.trim(),
        platforms: Array.prototype.filter.call($('cf-chips').children, function (b) { return b.getAttribute('aria-pressed') === 'true'; }).map(function (b) { return b.textContent; }),
        rating: rating, contact: $('cf-contact').getAttribute('aria-checked') === 'true', anonymous: $('cf-anon').getAttribute('aria-checked') === 'true'
      };
    }
    function submit() {
      var d = collect();
      if (!d.message) { show('custom-result', '✗ Message is required'); $('custom-result').style.background = '#fef3f2'; $('cf-message').classList.add('invalid'); log('custom: error message required'); return; }
      $('cf-message').classList.remove('invalid'); $('custom-result').style.background = '';
      show('custom-result', '✓ Custom form "submitted" (no <form>, no submit event)', d); log('custom: submitted');
    }
    function clear() {
      $('cf-name').value = ''; $('cf-message').textContent = ''; topic = ''; rating = 0; selBtn.textContent = 'Choose a topic ▾';
      document.querySelectorAll('#custom-form [aria-pressed], #custom-form [role=checkbox]').forEach(function (x) { x.setAttribute(x.hasAttribute('aria-pressed') ? 'aria-pressed' : 'aria-checked', 'false'); });
      $('cf-stars').querySelectorAll('button').forEach(function (x) { x.classList.remove('on'); });
      log('custom: cleared');
    }
    [['cf-submit', submit], ['cf-clear', clear]].forEach(function (p) {
      var el = $(p[0]); el.onclick = p[1];
      el.onkeydown = function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); p[1](); } };
    });
  });

  // ---------- 6. login ----------
  safe('login', function () {
    var f = $('form-login'), fails = 0;
    f.addEventListener('submit', function (e) {
      e.preventDefault();
      if (f.password.value !== 'test1234') {
        fails++; $('login-err').textContent = 'Wrong username or password (' + fails + ' failed attempt' + (fails > 1 ? 's' : '') + ')';
        f.password.value = ''; f.password.classList.add('invalid'); f.password.focus(); log('login: failed attempt ' + fails); return;
      }
      $('login-err').textContent = ''; f.password.classList.remove('invalid');
      show('login-result', '✓ Logged in as ' + f.username.value); log('login: success'); f.reset();
    });
    $('login-show').onclick = function () { var p = f.password; p.type = p.type === 'password' ? 'text' : 'password'; this.textContent = p.type === 'password' ? 'Show password' : 'Hide password'; };
    $('forgot-link').onclick = function (e) { e.preventDefault(); window.toast('Password reset link "sent"'); log('login: forgot password'); };
  });

  // ---------- 7. payment ----------
  safe('payment', function () {
    var f = $('form-payment');
    $('billing-same').onchange = function () { $('billing-fields').hidden = this.checked; };
    f.addEventListener('change', function (e) {
      if (e.target.name !== 'pay_method') return;
      var m = e.target.value;
      $('pay-card').hidden = m !== 'card'; $('pay-upi').hidden = m !== 'upi';
      $('pay-card').querySelectorAll('input').forEach(function (i) { i.required = m === 'card'; });
      f.upi_id.required = m === 'upi';
      log('payment: method ' + m);
    });
    $('cc-number').addEventListener('input', function () {
      var d = this.value.replace(/\D/g, '').slice(0, 16); this.value = d.replace(/(.{4})/g, '$1 ').trim();
    });
    $('cc-exp').addEventListener('input', function () {
      var d = this.value.replace(/\D/g, '').slice(0, 4); this.value = d.length > 2 ? d.slice(0, 2) + '/' + d.slice(2) : d;
    });
    $('coupon-apply').onclick = function () {
      var ok = $('coupon').value.trim().toUpperCase() === 'SAVE10';
      $('coupon-msg').textContent = ok ? '✓ 10% off applied' : 'Invalid coupon (try SAVE10)';
      $('coupon-msg').style.color = ok ? '#027a48' : ''; log('payment: coupon ' + (ok ? 'valid' : 'invalid'));
    };
    f.addEventListener('submit', function (e) {
      e.preventDefault();
      var bad = Array.prototype.filter.call(f.elements, function (i) { return i.willValidate && !i.checkValidity() && !i.closest('[hidden]'); });
      f.querySelectorAll('.invalid').forEach(function (i) { i.classList.remove('invalid'); });
      bad.forEach(function (i) { i.classList.add('invalid'); });
      if (bad.length) { $('payment-err').textContent = bad.length + ' field(s) need attention'; bad[0].focus(); log('payment: ' + bad.length + ' invalid fields'); return; }
      if (f.pay_method.value === 'card' && $('cc-number').value.replace(/\s/g, '').length < 16) {
        $('payment-err').textContent = 'Card declined: number too short'; $('cc-number').classList.add('invalid'); log('payment: card declined'); return;
      }
      $('payment-err').textContent = '';
      var btn = f.querySelector('[type=submit]'); btn.disabled = true; btn.textContent = 'Processing…';
      fakeRequest(2000).then(function () { show('payment-result', '✓ Payment successful (fake)', data(f)); log('payment: success'); btn.disabled = false; btn.textContent = 'Pay $99'; });
    });
  });

  // ---------- 8. dynamic ----------
  safe('dynamic', function () {
    var f = $('form-dynamic'), rows = $('dyn-rows'), n = 0;
    $('dyn-type').onchange = function () {
      var v = this.value;
      f.querySelectorAll('[data-show-for]').forEach(function (el) { el.hidden = el.dataset.showFor !== v; });
      log('dynamic: type ' + v);
    };
    function addRow() {
      n++;
      var r = document.createElement('div'); r.className = 'row';
      r.innerHTML = '<input type="text" name="member_name_' + n + '" placeholder="Member ' + n + ' name" style="flex:1;padding:7px;border:1px solid var(--line);border-radius:6px">' +
        '<input type="email" name="member_email_' + n + '" placeholder="Email" style="flex:1;padding:7px;border:1px solid var(--line);border-radius:6px">' +
        '<button type="button" aria-label="Remove">×</button>';
      r.querySelector('button').onclick = function () { r.remove(); log('dynamic: row removed'); };
      rows.appendChild(r);
    }
    addRow();
    $('dyn-add').onclick = function () { addRow(); log('dynamic: row added'); };
    $('dyn-other').onchange = function () { $('dyn-other-field').hidden = !this.checked; };
    f.addEventListener('submit', function (e) { e.preventDefault(); show('dynamic-result', '✓ Dynamic form submitted', data(f)); log('dynamic: submitted'); });
  });

  // ---------- 9. all inputs ----------
  safe('all', function () {
    var f = $('form-all');
    f.addEventListener('submit', function (e) { e.preventDefault(); show('all-result', '✓ Submitted via ' + (e.submitter ? (e.submitter.type + ' ' + (e.submitter.value || e.submitter.name)) : 'Enter key'), data(f)); log('all inputs: submitted'); });
    f.addEventListener('reset', function () { $('all-result').classList.remove('show'); log('all inputs: reset'); });
  });

  // ---------- 10. modal / popup ----------
  safe('modal', function () {
    var dlg = $('modal-form-dialog'), f = $('form-modal');
    $('modal-open').onclick = function () { dlg.showModal(); log('modal: opened'); };
    $('modal-cancel').onclick = function () { dlg.close('cancel'); };
    f.addEventListener('submit', function () { show('modal-result', '✓ Callback requested (form method=dialog)', data(f)); log('modal: submitted'); setTimeout(function () { f.reset(); }); });
    dlg.addEventListener('close', function () { log('modal: closed (' + (dlg.returnValue || 'escape') + ')'); });

    function popup(reason) {
      if ($('popup-form')) return;
      var o = document.createElement('div');
      o.id = 'popup-form';
      o.style.cssText = 'position:fixed;inset:0;background:rgba(17,24,39,.55);display:grid;place-items:center;z-index:1002';
      o.innerHTML = '<form name="exit-popup" style="background:#fff;padding:22px;border-radius:12px;max-width:360px;display:grid;gap:10px">' +
        '<h3 style="margin:0">Wait! Get 10% off</h3><p class="muted" style="margin:0">Opened by: ' + reason + '</p>' +
        '<label class="field">Email <input type="email" name="email" required></label>' +
        '<div class="row"><button type="submit" class="primary">Get code</button><button type="button" data-close>No thanks</button></div></form>';
      var pf = o.querySelector('form');
      pf.addEventListener('submit', function (e) { e.preventDefault(); o.remove(); window.toast('Code: SAVE10'); log('popup: submitted'); });
      o.querySelector('[data-close]').onclick = function () { o.remove(); log('popup: dismissed'); };
      document.body.appendChild(o); log('popup: opened by ' + reason);
    }
    $('popup-open').onclick = function () { popup('button'); };
    var exitShown = false;
    document.addEventListener('mouseout', function (e) {
      if (!exitShown && !e.relatedTarget && e.clientY <= 0) { exitShown = true; popup('exit intent'); }
    });
  });

  // ---------- 11. injected ----------
  safe('injected', function () {
    var count = 0;
    function inject() {
      count++;
      var f = document.createElement('form');
      f.name = 'injected-' + count; f.id = 'form-injected-' + count;
      f.style.cssText = 'margin-top:12px;padding:12px;border:1px dashed var(--brand);border-radius:8px';
      f.innerHTML = '<b>Injected form #' + count + '</b> <span class="muted">(added ' + new Date().toLocaleTimeString() + ')</span>' +
        '<label class="field">Name <input type="text" name="name" required></label>' +
        '<label class="field">Feedback <textarea name="feedback" rows="2"></textarea></label>' +
        '<div class="row"><button type="submit" class="primary">Send</button><button type="button" data-remove>Remove form</button></div><div class="form-result"></div>';
      f.addEventListener('submit', function (e) {
        e.preventDefault();
        var r = f.querySelector('.form-result'); r.textContent = '✓ Injected form #' + count + ' submitted\n' + JSON.stringify(data(f), null, 2); r.classList.add('show');
        log('injected #' + f.id.split('-').pop() + ': submitted');
      });
      f.querySelector('[data-remove]').onclick = function () { f.remove(); log('injected form removed'); };
      $('injected-host').appendChild(f); log('form injected #' + count);
    }
    setTimeout(inject, 4000);
    $('inject-btn').onclick = inject;
  });

  // ---------- 12. shadow DOM ----------
  safe('shadow', function () {
    if (!window.customElements) return;
    customElements.define('ba-shadow-form', class extends HTMLElement {
      connectedCallback() {
        if (this.shadowRoot) return;
        var r = this.attachShadow({ mode: 'open' });
        r.innerHTML = '<style>form{display:grid;gap:10px;max-width:520px;padding:12px;border:2px solid #6a4c93;border-radius:10px}label{display:grid;gap:3px;font-weight:600;font-size:.9rem}' +
          'input,select{font:inherit;padding:7px;border:1px solid #ccc;border-radius:6px}button{font:inherit;padding:8px 14px;border-radius:6px;border:0;background:#6a4c93;color:#fff;cursor:pointer;justify-self:start}</style>' +
          '<form name="shadow-signup"><label>Name <input type="text" name="name" required></label><label>Email <input type="email" name="email" required></label>' +
          '<label>Role <select name="role"><option>Developer</option><option>Designer</option><option>Marketer</option></select></label><button type="submit">Join (shadow form)</button></form>';
        var f = r.querySelector('form');
        f.addEventListener('submit', function (e) { e.preventDefault(); show('shadow-result', '✓ Shadow DOM form submitted', data(f)); log('shadow form: submitted'); f.reset(); });
        f.addEventListener('focusin', function (e) { log('shadow-signup: focus ' + e.target.name); });
      }
    });
  });

  // ---------- 13. iframes ----------
  safe('iframes', function () {
    $('form-if-same').srcdoc = '<!DOCTYPE html><html><body style="font-family:system-ui,sans-serif;margin:10px">' +
      '<form name="iframe-srcdoc" style="display:grid;gap:8px" onsubmit="event.preventDefault();this.innerHTML=\'<b>✓ Sent from inside the iframe</b>\'">' +
      '<b>Form in a srcdoc iframe</b><label>Name<br><input name="name" required style="width:100%"></label>' +
      '<label>Email<br><input type="email" name="email" required style="width:100%"></label>' +
      '<label><input type="checkbox" name="agree"> Agree</label><button>Send</button></form></body></html>';
    $('form-if-contact').src = window.withParams('contact.html');
    $('form-if-cross').src = window.siteUrl(window.SITE.id === 'b' ? 'c' : 'b', 'contact.html');
  });

  // ---------- 14. search & newsletter ----------
  safe('search', function () {
    var items = ['Wireless headphones', 'Bluetooth speaker', 'USB-C cable', 'Laptop stand', 'Mechanical keyboard', 'Webcam', 'Phone case'];
    $('form-search').addEventListener('submit', function (e) {
      e.preventDefault();
      var q = this.q.value.trim().toLowerCase(), res = items.filter(function (i) { return i.toLowerCase().indexOf(q) >= 0; });
      $('search-results').innerHTML = q ? (res.length ? res.map(function (r) { return '<li>' + window.esc(r) + '</li>'; }).join('') : '<li>No results for "' + window.esc(q) + '"</li>') : '';
      log('search: "' + q + '" (' + res.length + ' results)');
    });
    $('form-newsletter').addEventListener('submit', function (e) { e.preventDefault(); show('newsletter-result', '✓ Subscribed ' + this.email.value); log('newsletter: subscribed'); this.reset(); });
  });

  // ---------- 15. outside fields ----------
  safe('outside', function () {
    ['form-outside', 'form-twin'].forEach(function (id) {
      $(id).addEventListener('submit', function (e) { e.preventDefault(); show('outside-result', '✓ ' + id + ' submitted', data(this)); log(id + ': submitted'); });
    });
  });

  // ---------- 16. survey ----------
  safe('survey', function () {
    $('form-survey').addEventListener('submit', function (e) {
      e.preventDefault();
      if (!this.nps.value) { show('survey-result', '✗ Please pick a score from 0 to 10'); $('survey-result').style.background = '#fef3f2'; log('survey: missing NPS'); return; }
      $('survey-result').style.background = ''; show('survey-result', '✓ Survey sent', data(this)); log('survey: submitted');
    });
  });
})();
