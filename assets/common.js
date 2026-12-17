/*
 * common.js: shared behaviour for every page.
 *  - themes the page for the current site, renders the header and footer
 *  - keeps accountId / env on every link (same tab, new tab, dynamic links)
 *  - renders the cross-site navigation table (#cross-site-table)
 *  - shows a debug panel: site, params, frame depth, SmartCode status, event log
 *  - reports to the parent window when the page runs inside an iframe
 */
(function () {
  var P = window.TEST_PARAMS, S = window.SITE, SITES = window.SITES;
  var page = location.pathname.split('/').pop() || 'index.html';

  // Pages with `only: '<site id>'` in config.js exist on every deployment but are
  // linked and enabled only on that site (e.g. the behaviour-analytics pages on site A).
  var pages = window.PAGES.filter(function (p) { return !p.only || p.only === S.id; });
  var onlySite = document.body && document.body.getAttribute('data-only-site');
  window.PAGE_DISABLED = !!onlySite && onlySite !== S.id;

  // ---------- frame info ----------
  var depth = 0, w = window;
  while (w !== w.parent) { depth++; w = w.parent; }
  var topAccessible = (function () {
    try { return !!window.top.location.href; } catch (e) { return false; }
  })();
  window.FRAME = { depth: depth, inIframe: depth > 0, topAccessible: topAccessible };
  if (depth > 0) document.documentElement.classList.add('in-iframe');

  document.documentElement.style.setProperty('--brand', S.color);
  document.title = S.name + ' · ' + document.title;

  // storage can throw in third-party iframes when the browser blocks it
  var store = window.tpStore = {
    get: function (k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set: function (k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  };

  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  window.esc = esc;

  // ---------- event log ----------
  var logItems = [];
  window.tpLog = function (msg) {
    var t = new Date().toLocaleTimeString();
    logItems.unshift(t + '  ' + msg);
    logItems.length = Math.min(logItems.length, 40);
    var el = document.getElementById('tp-log');
    if (el) el.textContent = logItems.join('\n');
    console.log('[test-site ' + S.id + '] ' + msg);
  };

  // ---------- keep params on every link ----------
  function fixLink(a) {
    if (!a || a.hasAttribute('data-raw')) return;
    var href = a.getAttribute('href');
    if (!href || href.charAt(0) === '#' || /^(javascript|mailto|tel):/i.test(href)) return;
    var fixed = window.withParams(a.href);
    if (fixed !== a.href) a.href = fixed;
  }
  function fixAll(root) {
    (root.querySelectorAll ? root.querySelectorAll('a[href]') : []).forEach(fixLink);
  }
  ['mousedown', 'click', 'auxclick', 'focusin', 'contextmenu'].forEach(function (ev) {
    document.addEventListener(ev, function (e) {
      fixLink(e.target.closest && e.target.closest('a[href]'));
    }, true);
  });
  new MutationObserver(function (muts) {
    muts.forEach(function (m) {
      m.addedNodes.forEach(function (n) {
        if (n.nodeType !== 1) return;
        if (n.matches('a[href]')) fixLink(n);
        fixAll(n);
      });
    });
  }).observe(document.documentElement, { childList: true, subtree: true });

  // ---------- navigation helpers (used by buttons) ----------
  window.openSite = function (siteId, pageFile, mode, extra) {
    var url = window.siteUrl(siteId, pageFile, extra);
    tpLog('navigate (' + mode + ') -> ' + url);
    if (mode === 'assign') location.assign(url);
    else if (mode === 'replace') location.replace(url);
    else if (mode === 'popup') window.open(url, 'tp_popup_' + siteId, 'width=1000,height=750');
    else if (mode === 'tab') window.open(url, '_blank');
    else if (mode === 'top') window.top.location.href = url;
    else location.href = url;
  };

  // ---------- header ----------
  function renderHeader() {
    var h = document.getElementById('site-header');
    if (!h) return;
    var others = Object.keys(SITES).filter(function (k) { return k !== S.id; });
    h.innerHTML =
      '<div class="bar">' +
        '<a class="logo" href="index.html"><span class="dot"></span>' + esc(S.name) + '</a>' +
        '<span class="badge">Site ' + S.id.toUpperCase() + '</span>' +
        '<nav class="main-nav">' + pages.map(function (p) {
          return '<a href="' + p.file + '"' + (p.file === page ? ' class="active"' : '') + '>' + p.label + '</a>';
        }).join('') + '</nav>' +
      '</div>' +
      '<div class="subbar">' +
        '<span class="params">' +
          'accountId=<b>' + esc(P.accountId || '—') + '</b> · env=<b>' + esc(P.env) + '</b>' +
          ' <button type="button" class="link-btn" id="tp-edit-params">change</button>' +
        '</span>' +
        '<span class="others">Go to: ' + others.map(function (k) {
          return '<a href="' + esc(window.siteUrl(k, page)) + '">' + esc(SITES[k].name) + '</a>' +
                 ' <a href="' + esc(window.siteUrl(k, page)) + '" target="_blank" title="new tab">↗</a>';
        }).join(' &nbsp;|&nbsp; ') + '</span>' +
      '</div>' +
      paramsForm();
    document.getElementById('tp-edit-params').onclick = function () {
      document.getElementById('tp-params-form').classList.toggle('open');
    };
    document.getElementById('tp-params-form').onsubmit = function (e) {
      e.preventDefault();
      var f = e.target, u = new URL(location.href);
      P.keys.forEach(function (k) {
        if (f[k].value) u.searchParams.set(k, f[k].value); else u.searchParams.delete(k);
      });
      location.href = u.toString();
    };
  }

  function paramsForm() {
    var open = P.accountId ? '' : ' open';
    return '<form id="tp-params-form" class="params-form' + open + '">' +
      (P.accountId ? '' : '<strong class="warn">No accountId in the URL, so the SmartCode is not loaded.</strong> ') +
      '<label>accountId <input name="accountId" value="' + esc(P.accountId || '') + '" placeholder="123456" required></label>' +
      '<label>env <select name="env"><option' + (P.env === 'test' ? '' : ' selected') + '>prod</option><option' + (P.env === 'test' ? ' selected' : '') + '>test</option></select></label>' +
      '<button type="submit">Reload with params</button>' +
      '</form>';
  }

  // ---------- footer ----------
  function renderFooter() {
    var f = document.getElementById('site-footer');
    if (!f) return;
    f.innerHTML = '<div>' + pages.map(function (p) {
      return '<a href="' + p.file + '">' + p.label + '</a>';
    }).join(' · ') + '</div>' +
    '<div class="muted">' + esc(S.name) + ' · test site ' + S.id.toUpperCase() + ' for SmartCode third-party tracking</div>';
  }

  // ---------- cross-site navigation table ----------
  function renderCrossSite() {
    var box = document.getElementById('cross-site-table');
    if (!box) return;
    var rows = Object.keys(SITES).map(function (k) {
      var self = k === S.id;
      var home = window.siteUrl(k, 'index.html');
      return '<tr' + (self ? ' class="self"' : '') + '>' +
        '<td><span class="swatch" style="background:' + SITES[k].color + '"></span>' + esc(SITES[k].name) +
          (self ? ' <em>(this site)</em>' : '') + '</td>' +
        '<td><a href="' + esc(home) + '">Same tab</a></td>' +
        '<td><a href="' + esc(home) + '" target="_blank">New tab</a></td>' +
        '<td><a href="' + esc(home) + '" target="_blank" rel="noopener noreferrer">New tab (noopener)</a></td>' +
        '<td><button type="button" data-open="' + k + '" data-mode="popup">Popup</button></td>' +
        '<td><button type="button" data-open="' + k + '" data-mode="assign">JS location</button></td>' +
        '<td><a href="' + esc(window.siteUrl(k, 'spa.html', { route: 'products' })) + '">SPA /products</a></td>' +
        '<td><a href="' + esc(window.siteUrl(k, 'iframe.html')) + '">Iframe page</a></td>' +
        '</tr>';
    }).join('');
    box.innerHTML =
      '<div class="table-wrap"><table class="xsite">' +
      '<thead><tr><th>Site</th><th colspan="3">Links</th><th colspan="2">JS navigation</th><th colspan="2">Deep links</th></tr></thead>' +
      '<tbody>' + rows + '</tbody></table></div>';
    box.addEventListener('click', function (e) {
      var b = e.target.closest('button[data-open]');
      if (b) openSite(b.dataset.open, 'index.html', b.dataset.mode);
    });
  }

  // A GET form drops the query string of its action, so add the test params as hidden inputs.
  window.addTestParams = function (f) {
    f.querySelectorAll('input.tp-hidden').forEach(function (i) { i.remove(); });
    Object.keys(P.raw).forEach(function (k) {
      var i = document.createElement('input');
      i.type = 'hidden'; i.name = k; i.value = P.raw[k]; i.className = 'tp-hidden';
      f.appendChild(i);
    });
  };

  // ---------- site-only pages and blocks ----------
  function applySiteOnly() {
    document.querySelectorAll('body [data-only-site]').forEach(function (el) {
      if (el.getAttribute('data-only-site') !== S.id) el.remove();
    });
    if (!window.PAGE_DISABLED) return;
    var main = document.querySelector('main');
    if (main) {
      main.innerHTML = '<div class="site-only-note"><h1>Only on site ' + esc(onlySite.toUpperCase()) + '</h1>' +
        '<p>This page is enabled only on <b>' + esc(SITES[onlySite].name) + '</b> (site ' + esc(onlySite.toUpperCase()) + ').</p>' +
        '<p><a class="btn btn-primary" href="' + esc(window.siteUrl(onlySite, page)) + '">Open it on site ' + esc(onlySite.toUpperCase()) + '</a> ' +
        '<a class="btn" href="index.html">Home</a></p></div>';
    }
  }

  // ---------- generic cross-site form (GET submit) ----------
  function wireCrossSiteForm() {
    var f = document.getElementById('xsite-form');
    if (!f) return;
    f.site.innerHTML = Object.keys(SITES).map(function (k) {
      return '<option value="' + k + '">' + esc(SITES[k].name) + '</option>';
    }).join('');
    f.page.innerHTML = window.PAGES.filter(function (p) { return !p.only; }).map(function (p) {
      return '<option value="' + p.file + '">' + p.label + '</option>';
    }).join('');
    f.addEventListener('submit', function () {
      // A GET form drops the action's query string, so send the params as hidden inputs.
      f.action = window.siteBase(f.site.value) + f.page.value;
      f.target = f.where.value;
      window.addTestParams(f);
      tpLog('form GET -> ' + f.action + ' (' + f.target + ')');
    });
  }

  // ---------- fill [data-site="name|tagline|id"] ----------
  function fillSiteText() {
    document.querySelectorAll('[data-site]').forEach(function (el) {
      var k = el.getAttribute('data-site');
      el.textContent = k === 'id' ? S.id.toUpperCase() : (S[k] || '');
    });
  }

  // ---------- simple cart counter (localStorage, per origin) ----------
  window.addToCart = function (item) {
    var n = (+store.get('tp-cart') || 0) + 1;
    store.set('tp-cart', n);
    toast('Added "' + item + '" to cart (' + n + ' items)');
    tpLog('add to cart: ' + item);
    document.querySelectorAll('[data-cart-count]').forEach(function (el) { el.textContent = n; });
  };
  window.toast = function (msg) {
    var t = document.createElement('div');
    t.className = 'toast'; t.textContent = msg;
    document.body.appendChild(t);
    setTimeout(function () { t.remove(); }, 2500);
  };

  // ---------- debug panel ----------
  function renderDebug() {
    var d = document.createElement('aside');
    d.id = 'tp-debug';
    var collapsed = depth > 0 || store.get('tp-debug-collapsed') === '1';
    if (collapsed) d.classList.add('collapsed');
    d.innerHTML = '<button type="button" class="tp-debug-toggle">Debug · Site ' + S.id.toUpperCase() +
      (depth ? ' · iframe depth ' + depth : '') + '</button><div class="tp-debug-body"></div>';
    document.body.appendChild(d);
    d.querySelector('.tp-debug-toggle').onclick = function () {
      d.classList.toggle('collapsed');
      store.set('tp-debug-collapsed', d.classList.contains('collapsed') ? '1' : '0');
    };
    function rows() {
      var sc = window.__SMARTCODE__ || {};
      var cookies = document.cookie ? document.cookie.split(';').map(function (c) { return c.split('=')[0].trim(); }) : [];
      var data = [
        ['Site', S.id.toUpperCase() + ' · ' + S.name + (S.matched ? '' : ' (URL matches nothing in config.js)')],
        ['Origin', location.origin],
        ['Page', page + location.search + location.hash],
        ['accountId', P.accountId || '(missing)'],
        ['env', P.env + (P.raw.env === undefined ? ' (default)' : '')],
        ['Frame', depth ? 'iframe, depth ' + depth + (topAccessible ? ', top same-origin' : ', top cross-origin') : 'top window'],
        ['Opener', window.opener ? 'yes' : 'no'],
        ['Referrer', document.referrer || '(none)'],
        ['SmartCode', sc.status ? sc.status + (sc.reason ? ': ' + sc.reason : '') : 'smartcode.js did not run'],
        ['SmartCode src', sc.src || '—'],
        ['Cookies', cookies.length ? cookies.join(', ') : '(none)']
      ];
      if (window.unconfiguredSites.length) {
        data.push(['Config', 'set url for site(s) ' + window.unconfiguredSites.join(', ').toUpperCase() + ' in assets/config.js']);
      }
      return '<table>' + data.map(function (r) {
        return '<tr><th>' + r[0] + '</th><td>' + esc(r[1]) + '</td></tr>';
      }).join('') + '</table>' +
        '<button type="button" class="link-btn" id="tp-refresh">refresh</button>' +
        '<div class="tp-log-title">Event log</div><pre id="tp-log">' + esc(logItems.join('\n')) + '</pre>';
    }
    var body = d.querySelector('.tp-debug-body');
    function paint() {
      body.innerHTML = rows();
      document.getElementById('tp-refresh').onclick = paint;
    }
    paint();
    setTimeout(paint, 2000); // pick up SmartCode cookies / globals set after load
  }

  // ---------- iframe <-> parent messages ----------
  window.addEventListener('message', function (e) {
    var m = e.data;
    if (!m || typeof m !== 'object' || !/^tp-/.test(m.type || '')) return;
    if (m.type === 'tp-hello') {
      tpLog('child frame loaded: site ' + String(m.site).toUpperCase() + ' depth ' + m.depth + ' ' + m.page);
      // pass it up, so the top window sees every level
      if (depth > 0) window.parent.postMessage(m, '*');
    }
  });
  function helloParent() {
    if (depth > 0) {
      window.parent.postMessage({ type: 'tp-hello', site: S.id, depth: depth, page: page, href: location.href }, '*');
    }
  }

  function init() {
    applySiteOnly();
    renderHeader();
    renderFooter();
    renderCrossSite();
    wireCrossSiteForm();
    fillSiteText();
    fixAll(document);
    document.querySelectorAll('[data-cart-count]').forEach(function (el) {
      el.textContent = store.get('tp-cart') || 0;
    });
    renderDebug();
    tpLog('page loaded: ' + page + (depth ? ' (iframe depth ' + depth + ')' : ''));
    helloParent();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
