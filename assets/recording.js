/*
 * recording.js: behaviour for recording.html (session recording test page).
 * Every block is independent; one failing (e.g. no WebGL) does not stop the rest.
 */
(function () {
  if (window.PAGE_DISABLED) return;
  var $ = function (id) { return document.getElementById(id); };
  var log = function (m) { window.tpLog('[rec] ' + m); };
  function safe(name, fn) {
    try { fn(); } catch (e) { console.warn('[rec] ' + name + ' failed:', e); }
  }
  function svgData(bg, fg, label) {
    var svg = '<svg xmlns="http://www.w3.org/2000/svg" width="240" height="110">' +
      '<rect width="240" height="110" fill="' + bg + '"/>' +
      '<circle cx="60" cy="55" r="30" fill="' + fg + '"/>' +
      '<text x="150" y="60" font-family="sans-serif" font-size="14" text-anchor="middle" fill="#344054">' + label + '</text></svg>';
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  }

  // ---------- 2. media ----------
  safe('images', function () {
    $('img-data').src = svgData('#ffe8d6', '#e4572e', 'data URI img');
    $('pic-wide').srcset = svgData('#d8f3dc', '#0f8b8d', 'wide (≥800px)');
    $('pic-img').src = svgData('#e9d8fd', '#6a4c93', 'narrow (<800px)');
    $('img-lazy').src = svgData('#fff7e6', '#fdb022', 'lazy loaded');
    $('img-filter').src = svgData('#d8f3dc', '#0f8b8d', 'filter');
  });

  safe('video', function () {
    var c = document.createElement('canvas'); c.width = 240; c.height = 135;
    var ctx = c.getContext('2d'), t = 0;
    (function draw() {
      t++;
      ctx.fillStyle = '#111827'; ctx.fillRect(0, 0, 240, 135);
      ctx.fillStyle = '#e4572e'; ctx.beginPath();
      ctx.arc(120 + Math.sin(t / 20) * 80, 67, 20, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.font = '12px sans-serif'; ctx.fillText('canvas stream · frame ' + t, 8, 125);
      requestAnimationFrame(draw);
    })();
    var v = $('ba-video');
    if (c.captureStream) { v.srcObject = c.captureStream(30); v.play().catch(function () {}); }
    $('video-play').onclick = function () { v.play(); log('video play'); };
    $('video-pause').onclick = function () { v.pause(); log('video pause'); };
    ['play', 'pause', 'seeked', 'volumechange'].forEach(function (ev) { v.addEventListener(ev, function () { log('video ' + ev); }); });
  });

  safe('audio', function () {
    // 1.5 s 440 Hz sine, 16-bit mono WAV
    var rate = 8000, n = rate * 1.5, buf = new ArrayBuffer(44 + n * 2), d = new DataView(buf);
    function str(o, s) { for (var i = 0; i < s.length; i++) d.setUint8(o + i, s.charCodeAt(i)); }
    str(0, 'RIFF'); d.setUint32(4, 36 + n * 2, true); str(8, 'WAVE'); str(12, 'fmt ');
    d.setUint32(16, 16, true); d.setUint16(20, 1, true); d.setUint16(22, 1, true);
    d.setUint32(24, rate, true); d.setUint32(28, rate * 2, true); d.setUint16(32, 2, true); d.setUint16(34, 16, true);
    str(36, 'data'); d.setUint32(40, n * 2, true);
    for (var i = 0; i < n; i++) d.setInt16(44 + i * 2, Math.sin(2 * Math.PI * 440 * i / rate) * 8000 * Math.min(1, (n - i) / 2000), true);
    var a = $('ba-audio');
    a.src = URL.createObjectURL(new Blob([buf], { type: 'audio/wav' }));
    ['play', 'pause', 'ended'].forEach(function (ev) { a.addEventListener(ev, function () { log('audio ' + ev); }); });
  });

  // ---------- 3. svg ----------
  safe('svg-js', function () {
    var hand = $('svg-hand'), txt = $('svg-js-text');
    (function tick() {
      var a = (Date.now() / 1000) % 60 / 60 * Math.PI * 2;
      hand.setAttribute('x2', (120 + Math.sin(a) * 45).toFixed(1));
      hand.setAttribute('y2', (60 - Math.cos(a) * 45).toFixed(1));
      txt.textContent = new Date().toLocaleTimeString();
      requestAnimationFrame(tick);
    })();
  });
  safe('svg-click', function () {
    var colors = ['#e4572e', '#0f8b8d', '#6a4c93', '#fdb022', '#d0d5dd'];
    $('svg-click').addEventListener('click', function (e) {
      var s = e.target.closest('[data-shape]');
      if (!s) return;
      var i = (colors.indexOf(s.getAttribute('fill')) + 1) % colors.length;
      s.setAttribute('fill', colors[i]);
      log('svg shape clicked: ' + s.dataset.shape);
    });
  });
  safe('svg-chart', function () {
    var svg = $('svg-chart'), NS = 'http://www.w3.org/2000/svg';
    function draw() {
      while (svg.firstChild) svg.removeChild(svg.firstChild);
      for (var i = 0; i < 8; i++) {
        var h = 10 + Math.random() * 100, r = document.createElementNS(NS, 'rect');
        r.setAttribute('x', 8 + i * 29); r.setAttribute('y', 115 - h);
        r.setAttribute('width', 22); r.setAttribute('height', h); r.setAttribute('rx', 3);
        r.setAttribute('fill', i % 2 ? '#0f8b8d' : '#e4572e');
        var t = document.createElementNS(NS, 'title'); t.textContent = 'Bar ' + (i + 1) + ': ' + Math.round(h);
        r.appendChild(t); svg.appendChild(r);
      }
    }
    draw();
    $('svg-chart-btn').onclick = function () { draw(); log('svg chart redrawn'); };
  });

  // ---------- 4. canvas ----------
  safe('canvas-static', function () {
    var c = $('cv-static'), ctx = c.getContext('2d');
    function draw() {
      ctx.clearRect(0, 0, 240, 140);
      ctx.strokeStyle = '#d0d5dd'; ctx.beginPath(); ctx.moveTo(20, 10); ctx.lineTo(20, 120); ctx.lineTo(235, 120); ctx.stroke();
      for (var i = 0; i < 6; i++) {
        var h = 10 + Math.random() * 100;
        ctx.fillStyle = ['#e4572e', '#0f8b8d', '#6a4c93'][i % 3];
        ctx.fillRect(30 + i * 34, 120 - h, 24, h);
        ctx.fillStyle = '#344054'; ctx.font = '10px sans-serif'; ctx.fillText('Q' + (i + 1), 34 + i * 34, 134);
      }
    }
    draw();
    $('cv-static-btn').onclick = function () { draw(); log('static canvas redrawn'); };
  });
  safe('canvas-anim', function () {
    var c = $('cv-anim'), ctx = c.getContext('2d'), running = true;
    var balls = [0, 1, 2, 3, 4].map(function (i) {
      return { x: 30 + i * 40, y: 30 + i * 15, vx: 1.5 + i * .3, vy: 1.2 + i * .2, r: 8 + i * 2, c: ['#e4572e', '#0f8b8d', '#6a4c93', '#fdb022', '#344054'][i] };
    });
    (function frame() {
      if (running) {
        ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.fillRect(0, 0, 240, 140);
        balls.forEach(function (b) {
          b.x += b.vx; b.y += b.vy;
          if (b.x < b.r || b.x > 240 - b.r) b.vx *= -1;
          if (b.y < b.r || b.y > 140 - b.r) b.vy *= -1;
          ctx.fillStyle = b.c; ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2); ctx.fill();
        });
      }
      requestAnimationFrame(frame);
    })();
    $('cv-anim-btn').onclick = function () { running = !running; this.textContent = running ? 'Pause' : 'Resume'; log('canvas animation ' + (running ? 'resumed' : 'paused')); };
  });
  safe('canvas-draw', function () {
    var c = $('cv-draw'), ctx = c.getContext('2d'), down = false;
    ctx.lineWidth = 3; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    function pos(e) { var r = c.getBoundingClientRect(); return [(e.clientX - r.left) * c.width / r.width, (e.clientY - r.top) * c.height / r.height]; }
    c.addEventListener('pointerdown', function (e) { down = true; c.setPointerCapture(e.pointerId); var p = pos(e); ctx.strokeStyle = $('cv-draw-color').value; ctx.beginPath(); ctx.moveTo(p[0], p[1]); });
    c.addEventListener('pointermove', function (e) { if (!down) return; var p = pos(e); ctx.lineTo(p[0], p[1]); ctx.stroke(); });
    c.addEventListener('pointerup', function () { if (down) log('canvas stroke drawn'); down = false; });
    $('cv-draw-clear').onclick = function () { ctx.clearRect(0, 0, c.width, c.height); log('drawing cleared'); };
    $('cv-draw-export').onclick = function () { var img = $('cv-draw-img'); img.src = c.toDataURL('image/png'); img.hidden = false; log('drawing exported'); };
  });
  safe('webgl', function () {
    var c = $('cv-gl'), gl = c.getContext('webgl', { preserveDrawingBuffer: true });
    if (!gl) { $('cv-gl-out').textContent = 'WebGL not available'; return; }
    function sh(type, src) { var s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; }
    var p = gl.createProgram();
    gl.attachShader(p, sh(gl.VERTEX_SHADER, 'attribute vec2 p;attribute vec3 c;uniform float t;varying vec3 v;void main(){float s=sin(t),k=cos(t);gl_Position=vec4(p.x*k-p.y*s,p.x*s+p.y*k,0,1);v=c;}'));
    gl.attachShader(p, sh(gl.FRAGMENT_SHADER, 'precision mediump float;varying vec3 v;void main(){gl_FragColor=vec4(v,1);}'));
    gl.linkProgram(p); gl.useProgram(p);
    var b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b);
    // layout: x,y,r,g,b per vertex
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, .8, .89, .34, .18, -.7, -.6, .06, .55, .55, .7, -.6, .42, .3, .58]), gl.STATIC_DRAW);
    var ap = gl.getAttribLocation(p, 'p'), ac = gl.getAttribLocation(p, 'c'), ut = gl.getUniformLocation(p, 't');
    gl.enableVertexAttribArray(ap); gl.vertexAttribPointer(ap, 2, gl.FLOAT, false, 20, 0);
    gl.enableVertexAttribArray(ac); gl.vertexAttribPointer(ac, 3, gl.FLOAT, false, 20, 8);
    (function frame(t) {
      gl.clearColor(1, 1, 1, 1); gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform1f(ut, (t || 0) / 1000); gl.drawArrays(gl.TRIANGLES, 0, 3);
      requestAnimationFrame(frame);
    })();
    $('cv-gl-out').textContent = 'WebGL ' + gl.getParameter(gl.VERSION);
  });
  safe('canvas-game', function () {
    var c = $('cv-game'), ctx = c.getContext('2d'), score = 0, tx = 120, ty = 70;
    function draw() {
      ctx.clearRect(0, 0, 240, 140);
      ctx.fillStyle = '#e4572e'; ctx.beginPath(); ctx.arc(tx, ty, 14, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(tx, ty, 6, 0, Math.PI * 2); ctx.fill();
    }
    draw();
    c.addEventListener('click', function (e) {
      var r = c.getBoundingClientRect(), x = (e.clientX - r.left) * 240 / r.width, y = (e.clientY - r.top) * 140 / r.height;
      if (Math.hypot(x - tx, y - ty) < 16) {
        score++; tx = 20 + Math.random() * 200; ty = 20 + Math.random() * 100; draw();
        $('cv-game-out').textContent = 'Score: ' + score; log('canvas game hit, score ' + score);
      } else log('canvas game miss');
    });
  });
  safe('offscreen', function () {
    var c = $('cv-offscreen'), ctx = c.getContext('2d');
    if (typeof OffscreenCanvas === 'undefined') { ctx.fillText('OffscreenCanvas not supported', 10, 70); return; }
    var off = new OffscreenCanvas(240, 140), o = off.getContext('2d'), t = 0;
    setInterval(function () {
      t++;
      o.fillStyle = 'hsl(' + (t * 7 % 360) + ',70%,60%)'; o.fillRect(0, 0, 240, 140);
      o.fillStyle = '#fff'; o.font = 'bold 18px sans-serif'; o.fillText('OffscreenCanvas ' + t, 20, 76);
      ctx.drawImage(off.transferToImageBitmap(), 0, 0);
    }, 500);
  });

  // ---------- 5. shadow DOM ----------
  safe('custom elements', function () {
    if (!window.customElements) return;
    customElements.define('ba-counter', class extends HTMLElement {
      connectedCallback() {
        if (this.shadowRoot) return;
        var r = this.attachShadow({ mode: 'open' }), n = 0, self = this;
        r.innerHTML = '<style>button{font:inherit;padding:6px 12px;border-radius:6px;border:1px solid #ccc;background:#fff;cursor:pointer}b{color:#e4572e}</style>' +
          '<div><span></span>: <b>0</b> <button type="button">+1</button> <button type="button">reset</button></div>';
        r.querySelector('span').textContent = this.getAttribute('label') || 'Counter';
        var bs = r.querySelectorAll('button');
        bs[0].onclick = function () { r.querySelector('b').textContent = ++n; log('open shadow counter ' + n); };
        bs[1].onclick = function () { n = 0; r.querySelector('b').textContent = 0; log('open shadow counter reset'); };
        self.dataset.ready = '1';
      }
    });
    customElements.define('ba-closed', class extends HTMLElement {
      connectedCallback() {
        if (this._r) return;
        var r = this._r = this.attachShadow({ mode: 'closed' });
        r.innerHTML = '<style>div{padding:8px;border-radius:6px;background:#e9d8fd}button{font:inherit}</style><div>Closed shadow root. <button type="button">Toggle colour</button></div>';
        r.querySelector('button').onclick = function () {
          var d = r.querySelector('div'); d.style.background = d.style.background ? '' : '#fdb022'; log('closed shadow button clicked');
        };
      }
    });
    customElements.define('ba-card', class extends HTMLElement {
      connectedCallback() {
        if (this.shadowRoot) return;
        this.attachShadow({ mode: 'open' }).innerHTML =
          '<style>.c{border:2px solid #0f8b8d;border-radius:8px;padding:8px}h4{margin:0 0 4px;color:#0f8b8d}</style>' +
          '<div class="c"><h4><slot name="title">Default title</slot></h4><slot></slot></div>';
      }
    });
    var sheet = null;
    try { sheet = new CSSStyleSheet(); sheet.replaceSync('.inner{background:#d8f3dc;padding:6px;border-radius:6px}.inner button{font:inherit}'); } catch (e) {}
    customElements.define('ba-inner', class extends HTMLElement {
      connectedCallback() {
        if (this.shadowRoot) return;
        var r = this.attachShadow({ mode: 'open' });
        if (sheet) r.adoptedStyleSheets = [sheet];
        r.innerHTML = '<div class="inner">Inner shadow (adopted sheet) <button type="button">click</button></div>';
        r.querySelector('button').onclick = function () { log('nested inner shadow button'); window.toast('Nested shadow button'); };
      }
    });
    customElements.define('ba-outer', class extends HTMLElement {
      connectedCallback() {
        if (this.shadowRoot) return;
        this.attachShadow({ mode: 'open' }).innerHTML = '<div style="border:2px dashed #6a4c93;padding:8px;border-radius:8px">Outer shadow<ba-inner></ba-inner></div>';
      }
    });
    customElements.define('ba-input', class extends HTMLElement {
      connectedCallback() {
        if (this.shadowRoot) return;
        var r = this.attachShadow({ mode: 'open' });
        r.innerHTML = '<style>input,select{font:inherit;padding:6px;border:1px solid #ccc;border-radius:6px;width:100%;box-sizing:border-box;margin-bottom:6px}</style>' +
          '<input type="text" placeholder="text in shadow DOM"><input type="password" placeholder="password in shadow DOM"><select><option>Option A</option><option>Option B</option></select>';
        r.addEventListener('change', function (e) { log('shadow input change: ' + e.target.type); });
      }
    });
    try {
      customElements.define('ba-fancy-button', class extends HTMLButtonElement {
        connectedCallback() {
          this.style.background = 'linear-gradient(90deg,#e4572e,#6a4c93)'; this.style.color = '#fff'; this.style.border = '0';
          this.addEventListener('click', function () { log('customized built-in clicked'); });
        }
      }, { extends: 'button' });
    } catch (e) { /* Safari */ }
  });

  // ---------- 6. CSS ----------
  safe('css', function () {
    $('flip').onclick = function () { this.classList.toggle('flipped'); log('flip card'); };
    var styleEl = document.createElement('style'); document.head.appendChild(styleEl);
    var ruleSheet = styleEl.sheet, ruleColors = ['#e4572e', '#0f8b8d', '#6a4c93'], ri = 0;
    ruleSheet.insertRule('#cssom-target { color: #e4572e; font-weight: 700; }', 0);
    $('cssom-btn').onclick = function () {
      ri = (ri + 1) % ruleColors.length;
      ruleSheet.deleteRule(0);
      ruleSheet.insertRule('#cssom-target { color: ' + ruleColors[ri] + '; font-weight: 700; letter-spacing: ' + ri + 'px; }', 0);
      log('CSSOM rule changed');
    };
    var adopted = null;
    try {
      adopted = new CSSStyleSheet();
      adopted.replaceSync('.adopted-target { background: #fff1ea; border-left: 4px solid #e4572e; padding: 6px; }');
      document.adoptedStyleSheets = document.adoptedStyleSheets.concat([adopted]);
    } catch (e) { $('adopted-btn').disabled = true; }
    $('adopted-btn').onclick = function () {
      var list = document.adoptedStyleSheets, i = list.indexOf(adopted);
      document.adoptedStyleSheets = i >= 0 ? list.filter(function (s) { return s !== adopted; }) : list.concat([adopted]);
      log('adopted stylesheet ' + (i >= 0 ? 'removed' : 'added'));
    };
    var vc = ['#0f8b8d', '#e4572e', '#6a4c93', '#344054'], vi = 0;
    $('var-btn').onclick = function () { vi = (vi + 1) % vc.length; $('var-box').style.setProperty('--ba-color', vc[vi]); log('CSS variable changed'); };
    $('inline-btn').onclick = function () { var b = $('var-box'); b.style.borderRadius = b.style.borderRadius === '30px' ? '' : '30px'; b.style.transform = b.style.transform ? '' : 'skewX(-8deg)'; log('inline style changed'); };
    $('theme-btn').onclick = function () {
      var b = $('theme-box'); b.classList.toggle('dark');
      b.style.background = b.classList.contains('dark') ? '#111827' : ''; b.style.color = b.classList.contains('dark') ? '#fff' : '';
      log('theme class toggled');
    };
    $('fab').onclick = function () { window.toast('Fixed button clicked'); log('fixed button'); };
  });

  // ---------- 7. widgets ----------
  safe('widgets', function () {
    document.querySelectorAll('.tabs').forEach(function (t) {
      t.addEventListener('click', function (e) {
        var tab = e.target.closest('[role=tab]'); if (!tab) return;
        t.querySelectorAll('[role=tab]').forEach(function (x) {
          x.setAttribute('aria-selected', x === tab); $(x.getAttribute('aria-controls')).hidden = x !== tab;
        });
        log('tab: ' + tab.textContent);
      });
    });
    var car = $('carousel'), track = car.querySelector('.carousel-track'), idx = 0;
    function go(i) { idx = (i + 3) % 3; track.style.transform = 'translateX(' + (-idx * 100) + '%)'; }
    car.querySelector('.prev').onclick = function () { go(idx - 1); log('carousel prev'); };
    car.querySelector('.next').onclick = function () { go(idx + 1); log('carousel next'); };
    setInterval(function () { if (!car.matches(':hover')) go(idx + 1); }, 3000);

    var dlg = $('ba-dialog');
    $('dialog-open').onclick = function () { dlg.showModal(); log('dialog opened'); };
    dlg.addEventListener('close', function () { log('dialog closed: ' + dlg.returnValue); });
    var pop = $('ba-popover');
    if (pop.addEventListener) pop.addEventListener('toggle', function (e) { log('popover ' + e.newState); });

    $('overlay-open').onclick = function () {
      var o = document.createElement('div');
      o.style.cssText = 'position:fixed;inset:0;background:rgba(17,24,39,.55);display:grid;place-items:center;z-index:1002';
      o.innerHTML = '<div style="background:#fff;padding:20px;border-radius:12px;max-width:340px"><h3 style="margin-top:0">Div overlay</h3><p>Added with JS, removed on close.</p><label>Email <input type="email" placeholder="you@example.com"></label><div class="row" style="margin-top:10px"><button type="button" class="primary">Close</button></div></div>';
      o.querySelector('button').onclick = function () { o.remove(); log('overlay closed'); };
      o.addEventListener('click', function (e) { if (e.target === o) { o.remove(); log('overlay closed (backdrop)'); } });
      document.body.appendChild(o); log('overlay opened');
    };
    $('switch1').onchange = function () { $('switch-out').textContent = this.checked ? 'On' : 'Off'; log('switch ' + (this.checked ? 'on' : 'off')); };
    $('stars').addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      var v = +b.dataset.v;
      this.querySelectorAll('button').forEach(function (x) { x.classList.toggle('on', +x.dataset.v <= v); });
      log('rating ' + v);
    });
    $('fullscreen-btn').onclick = function () {
      var box = this.closest('.ba-box');
      if (document.fullscreenElement) document.exitFullscreen();
      else if (box.requestFullscreen) box.requestFullscreen().then(function () { log('fullscreen on'); }, function () {});
    };
    $('banner-btn').onclick = function () {
      if ($('cookie-banner')) return;
      var b = document.createElement('div'); b.id = 'cookie-banner';
      b.style.cssText = 'position:fixed;left:0;right:0;bottom:0;background:#111827;color:#fff;padding:14px 20px;display:flex;gap:12px;align-items:center;z-index:997;flex-wrap:wrap';
      b.innerHTML = '<span style="flex:1">We use cookies for testing. This banner is fixed to the bottom.</span><button type="button" class="primary" data-a="accept">Accept</button><button type="button" data-a="reject">Reject</button>';
      b.addEventListener('click', function (e) { var a = e.target.dataset.a; if (a) { b.remove(); log('cookie banner ' + a); } });
      document.body.appendChild(b); log('cookie banner shown');
    };
  });

  // ---------- 8. inputs ----------
  safe('inputs', function () {
    $('range1').oninput = function () { $('range1-out').value = this.value; $('progress1').value = this.value; $('meter1').value = this.value; };
    $('indeterminate').indeterminate = true;
    document.querySelectorAll('.editor-toolbar button').forEach(function (b) {
      b.addEventListener('mousedown', function (e) { e.preventDefault(); });
      b.onclick = function () { document.execCommand(b.dataset.cmd); log('editor ' + b.dataset.cmd); };
    });
    var ed = $('editor');
    function count() { $('editor-count').textContent = ed.textContent.length; }
    ed.addEventListener('input', count); count();
    $('s-inputs').addEventListener('change', function (e) {
      if (e.target.matches('input,select,textarea')) log('input change: ' + (e.target.type || e.target.tagName.toLowerCase()));
    });
  });

  // ---------- 9. mutations ----------
  safe('mutations', function () {
    function clock() { var d = new Date(); $('clock').textContent = d.toLocaleTimeString(); $('clock-progress').value = d.getSeconds(); }
    clock(); setInterval(clock, 1000);

    var list = $('dyn-list'), n = 2;
    $('list-add').onclick = function () { var li = document.createElement('li'); li.textContent = 'Item ' + (++n); li.className = 'flash'; list.appendChild(li); log('list item added'); };
    $('list-remove').onclick = function () { if (list.lastElementChild) list.lastElementChild.remove(); log('list item removed'); };
    $('list-shuffle').onclick = function () {
      var items = Array.prototype.slice.call(list.children);
      items.sort(function () { return Math.random() - .5; }).forEach(function (li) { list.appendChild(li); });
      log('list shuffled');
    };

    var ht = $('hide-target');
    document.querySelectorAll('[data-hide]').forEach(function (b) {
      b.onclick = function () {
        var m = b.dataset.hide;
        if (m === 'display') ht.style.display = ht.style.display === 'none' ? '' : 'none';
        if (m === 'visibility') ht.style.visibility = ht.style.visibility === 'hidden' ? '' : 'hidden';
        if (m === 'opacity') ht.style.opacity = ht.style.opacity === '0' ? '' : '0';
        if (m === 'hidden') ht.hidden = !ht.hidden;
        log('hide via ' + m);
      };
    });

    function loadDelayed() {
      var d = $('delayed');
      d.innerHTML = '<div class="skeleton"></div><div class="skeleton" style="width:70%"></div><div class="skeleton" style="width:40%"></div>';
      setTimeout(function () {
        d.innerHTML = '<p class="flash" style="margin:0"><b>Loaded at ' + new Date().toLocaleTimeString() + '.</b> This content replaced a skeleton loader. <a href="about.html">A link that arrived late</a></p>';
        log('delayed content loaded');
      }, 3000);
    }
    loadDelayed(); $('delayed-btn').onclick = loadDelayed;

    var tc = 0;
    $('tpl-btn').onclick = function () {
      var node = $('tpl-card').content.cloneNode(true);
      node.querySelector('.t-title').textContent = 'Clone #' + (++tc);
      node.querySelector('.t-del').onclick = function (e) { e.target.closest('.card').remove(); log('clone removed'); };
      $('tpl-out').appendChild(node); log('template cloned');
    };

    var fl = $('flicker'), fc = ['#ffe8d6', '#d8f3dc', '#e9d8fd'];
    setInterval(function () {
      var s = (+fl.dataset.state + 1) % 3;
      fl.dataset.state = s; fl.textContent = 'data-state=' + s; fl.style.background = fc[s];
    }, 2000);
    var msgs = ['Stock updated', 'New message', 'Price changed', 'Order shipped'], mi = 0;
    setInterval(function () { $('live-region').textContent = msgs[mi++ % msgs.length] + ' · ' + new Date().toLocaleTimeString(); }, 4000);

    var tbody = $('big-table').querySelector('tbody');
    $('big-btn').onclick = function () {
      var h = '';
      for (var i = 1; i <= 500; i++) h += '<tr><td>' + i + '</td><td>Row ' + i + '</td><td>' + (Math.random() * 1000).toFixed(2) + '</td><td><button type="button" data-row="' + i + '">View</button></td></tr>';
      tbody.innerHTML = h; log('rendered 500 rows');
    };
    $('big-clear').onclick = function () { tbody.innerHTML = ''; log('rows cleared'); };
    tbody.addEventListener('click', function (e) { var b = e.target.closest('[data-row]'); if (b) window.toast('Row ' + b.dataset.row); });
    $('big-filter').oninput = function () {
      var q = this.value.toLowerCase();
      tbody.querySelectorAll('tr').forEach(function (tr) { tr.style.display = tr.textContent.toLowerCase().indexOf(q) >= 0 ? '' : 'none'; });
    };
  });

  // ---------- 10. scrolling ----------
  safe('scroll', function () {
    var sv = $('scroll-v');
    for (var i = 1; i <= 40; i++) { var p = document.createElement('p'); p.style.margin = '4px 0'; p.textContent = 'Scrollable line ' + i; sv.appendChild(p); }
    var ni = $('nested-inner');
    for (var j = 1; j <= 20; j++) { var q = document.createElement('div'); q.textContent = 'Inner line ' + j; ni.appendChild(q); }
    var inf = $('infinite'), count = 0, loading = false;
    function more() {
      for (var k = 0; k < 15; k++) { var d = document.createElement('div'); d.style.padding = '4px 0'; d.style.borderBottom = '1px solid #eee'; d.textContent = 'Feed item ' + (++count); inf.appendChild(d); }
    }
    more();
    inf.addEventListener('scroll', function () {
      if (loading || inf.scrollTop + inf.clientHeight < inf.scrollHeight - 20) return;
      loading = true;
      var l = document.createElement('div'); l.className = 'loading'; l.textContent = 'Loading…'; inf.appendChild(l);
      setTimeout(function () { l.remove(); more(); loading = false; log('infinite scroll loaded to ' + count); }, 600);
    });
    document.querySelectorAll('[data-scroll]').forEach(function (b) { b.onclick = function () { $(b.dataset.scroll).scrollIntoView({ behavior: 'smooth' }); }; });
    document.querySelectorAll('[data-scroll-y]').forEach(function (b) { b.onclick = function () { window.scrollTo({ top: +b.dataset.scrollY, behavior: 'smooth' }); }; });
    $('scroll-v-btn').onclick = function () { sv.scrollTo({ top: sv.scrollHeight, behavior: 'smooth' }); };
    var lc = $('long-content'), lorem = 'This paragraph is filler so the page is long enough to test scroll depth and scroll maps. ';
    for (var m = 1; m <= 12; m++) { var pp = document.createElement('p'); pp.textContent = 'Paragraph ' + m + '. ' + lorem + lorem + lorem; lc.appendChild(pp); }
  });

  // ---------- 11. mouse & keyboard ----------
  safe('mouse', function () {
    var area = $('track-area'), last = 0;
    area.addEventListener('pointermove', function (e) {
      var r = area.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
      $('track-out').textContent = 'x=' + Math.round(x) + ' y=' + Math.round(y) + ' pointer=' + e.pointerType;
      if (Date.now() - last < 40) return; last = Date.now();
      var dot = document.createElement('span'); dot.className = 'track-dot'; dot.style.left = x + 'px'; dot.style.top = y + 'px';
      area.appendChild(dot);
      setTimeout(function () { dot.remove(); }, 800);
    });
    var out = $('click-out');
    $('btn-click').onclick = function () { out.textContent = 'click at ' + new Date().toLocaleTimeString(); log('click'); };
    $('btn-dbl').ondblclick = function () { out.textContent = 'double-click'; log('dblclick'); };
    $('btn-ctx').addEventListener('contextmenu', function (e) {
      e.preventDefault();
      document.querySelectorAll('.ctx-menu').forEach(function (m) { m.remove(); });
      var m = document.createElement('div'); m.className = 'ctx-menu';
      m.style.left = e.clientX + 'px'; m.style.top = e.clientY + 'px';
      m.innerHTML = '<button type="button">Copy</button><button type="button">Share</button><button type="button">Delete</button>';
      m.onclick = function (ev) { if (ev.target.tagName === 'BUTTON') { out.textContent = 'context menu: ' + ev.target.textContent; log('context menu ' + ev.target.textContent); m.remove(); } };
      document.body.appendChild(m);
      setTimeout(function () { document.addEventListener('click', function h() { m.remove(); document.removeEventListener('click', h); }); });
      log('custom context menu opened');
    });
    var lp;
    $('btn-long').addEventListener('pointerdown', function () { lp = setTimeout(function () { out.textContent = 'long press'; log('long press'); }, 700); });
    ['pointerup', 'pointerleave'].forEach(function (ev) { $('btn-long').addEventListener(ev, function () { clearTimeout(lp); }); });

    var dragged = null;
    document.querySelectorAll('.dnd-item').forEach(function (it) {
      it.addEventListener('dragstart', function (e) { dragged = it; e.dataTransfer.setData('text/plain', it.textContent); it.style.opacity = '.4'; });
      it.addEventListener('dragend', function () { it.style.opacity = ''; });
    });
    document.querySelectorAll('.dnd-list').forEach(function (l) {
      l.addEventListener('dragover', function (e) { e.preventDefault(); l.classList.add('over'); });
      l.addEventListener('dragleave', function () { l.classList.remove('over'); });
      l.addEventListener('drop', function (e) { e.preventDefault(); l.classList.remove('over'); if (dragged) { l.appendChild(dragged); log('dropped ' + dragged.textContent + ' in list ' + l.dataset.list); } });
    });

    var box = $('drag-box'), area2 = box.parentElement, sx, sy, ox, oy, dragging = false;
    box.addEventListener('pointerdown', function (e) { dragging = true; box.setPointerCapture(e.pointerId); sx = e.clientX; sy = e.clientY; ox = box.offsetLeft; oy = box.offsetTop; });
    box.addEventListener('pointermove', function (e) {
      if (!dragging) return;
      box.style.left = Math.max(0, Math.min(area2.clientWidth - box.offsetWidth, ox + e.clientX - sx)) + 'px';
      box.style.top = Math.max(0, Math.min(area2.clientHeight - box.offsetHeight, oy + e.clientY - sy)) + 'px';
    });
    box.addEventListener('pointerup', function () { if (dragging) log('box dragged'); dragging = false; });

    $('key-input').addEventListener('keydown', function (e) { $('key-out').textContent = 'key=' + e.key + ' code=' + e.code + (e.ctrlKey ? ' +ctrl' : '') + (e.shiftKey ? ' +shift' : ''); });
    document.addEventListener('keydown', function (e) {
      if (e.key === '?' && !/INPUT|TEXTAREA/.test(e.target.tagName) && !e.target.isContentEditable) { window.toast('Keyboard shortcut: ?'); log('shortcut ?'); }
    });
    $('copy-btn').onclick = function () {
      var t = 'BA-TEST-2026';
      (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(function () { window.toast('Copied ' + t); }, function () { window.toast('Clipboard blocked'); });
      log('copy clicked');
    };
    document.addEventListener('copy', function () { log('copy event'); });
    document.addEventListener('selectionchange', function () {
      var s = String(window.getSelection()); if (s) $('select-out').textContent = 'selected: ' + s.slice(0, 60);
    });
    var hz = $('hover-zone');
    hz.onmouseenter = function () { hz.style.background = '#e4572e'; hz.style.color = '#fff'; hz.textContent = 'inside'; log('hover zone enter'); };
    hz.onmouseleave = function () { hz.style.background = ''; hz.style.color = ''; hz.textContent = 'hover zone'; };
    var size = 20;
    $('wheel-zone').addEventListener('wheel', function (e) {
      e.preventDefault(); size = Math.max(10, Math.min(60, size - Math.sign(e.deltaY) * 2)); $('wheel-inner').style.fontSize = size + 'px';
    }, { passive: false });
  });

  // ---------- 12. frustration & errors ----------
  safe('frustration', function () {
    var rc = 0, rt;
    $('rage-btn').onclick = function () {
      rc++; $('rage-out').textContent = rc + ' clicks';
      clearTimeout(rt); rt = setTimeout(function () { if (rc >= 5) log('rage click: ' + rc + ' clicks'); rc = 0; $('rage-out').textContent = '0 clicks'; }, 1000);
    };
    $('slow-btn').onclick = function () {
      var o = $('slow-out'); o.innerHTML = '<span class="spinner" style="width:16px;height:16px;border-width:3px"></span> loading…';
      setTimeout(function () { o.textContent = 'Done after 3 s'; log('slow action finished'); }, 3000);
    };
    $('err-throw').onclick = function () { log('throwing error'); setTimeout(function () { throw new Error('BA test: thrown error'); }); };
    $('err-reject').onclick = function () { log('unhandled rejection'); Promise.reject(new Error('BA test: unhandled rejection')); };
    $('err-console').onclick = function () { console.error('BA test: console.error'); log('console.error'); };
    var no = $('net-out');
    $('net-ok').onclick = function () { fetch('assets/sample.svg', { cache: 'no-store' }).then(function (r) { no.textContent = 'fetch ' + r.status; log('fetch ' + r.status); }); };
    $('net-404').onclick = function () { fetch('assets/missing-' + Date.now() + '.json').then(function (r) { no.textContent = 'fetch ' + r.status; log('fetch ' + r.status); }); };
    $('net-xhr').onclick = function () {
      var x = new XMLHttpRequest(); x.open('GET', 'assets/config.js'); x.onload = function () { no.textContent = 'XHR ' + x.status + ' (' + x.responseText.length + ' bytes)'; log('XHR ' + x.status); }; x.send();
    };
    var rw = $('runaway');
    rw.addEventListener('mouseenter', function () { rw.style.transform = 'translate(' + (Math.random() * 140) + 'px,' + (Math.random() * 40) + 'px)'; });
    rw.onclick = function () { window.toast('Caught it!'); log('runaway caught'); };
    $('shift-btn').onclick = function () {
      var b = document.createElement('div'); b.className = 'flash';
      b.style.cssText = 'padding:20px;background:#fff7e6;border-radius:6px;margin-bottom:6px';
      b.textContent = 'Late banner pushed things down';
      this.parentElement.insertBefore(b, this); log('layout shift');
      setTimeout(function () { b.remove(); }, 4000);
    };
  });

  // ---------- 13. iframes ----------
  safe('iframes', function () {
    $('if-srcdoc').srcdoc = '<!DOCTYPE html><html><body style="font-family:sans-serif;margin:8px">' +
      '<b>srcdoc frame</b><p><input placeholder="type inside srcdoc"> <button onclick="this.textContent=\'clicked \'+(+(this.dataset.n=(+this.dataset.n||0)+1))">click</button></p>' +
      '<canvas id="c" width="180" height="40" style="border:1px solid #ccc"></canvas>' +
      '<script>var x=document.getElementById("c").getContext("2d"),t=0;setInterval(function(){t++;x.clearRect(0,0,180,40);x.fillStyle="#e4572e";x.fillRect(t%180,10,20,20)},50)<\/script></body></html>';
    $('if-same').src = window.withParams('about.html');
    $('if-cross').src = window.siteUrl(window.SITE.id === 'b' ? 'c' : 'b', 'contact.html');
    $('if-sandbox').srcdoc = '<!DOCTYPE html><body style="font-family:sans-serif;margin:8px"><b>sandboxed (opaque origin)</b><p><button onclick="document.body.style.background=document.body.style.background?\'\':\'#d8f3dc\'">toggle bg</button></p><input placeholder="sandboxed input"></body>';
  });

  // ---------- 14. misc ----------
  safe('misc', function () {
    function vis() { $('vis-out').textContent = 'visibility=' + document.visibilityState + ' focus=' + document.hasFocus(); }
    vis();
    document.addEventListener('visibilitychange', function () { vis(); log('visibility ' + document.visibilityState); });
    window.addEventListener('focus', vis); window.addEventListener('blur', vis);
    function rs() { $('resize-out').textContent = innerWidth + '×' + innerHeight + ' dpr=' + devicePixelRatio + ' ' + (matchMedia('(orientation: portrait)').matches ? 'portrait' : 'landscape'); }
    rs(); var rto;
    window.addEventListener('resize', function () { rs(); clearTimeout(rto); rto = setTimeout(function () { log('resized to ' + innerWidth + '×' + innerHeight); }, 300); });
    function url() { $('url-out').textContent = location.search + location.hash; }
    url();
    var vn = 0;
    $('push-btn').onclick = function () { var u = new URL(location.href); u.searchParams.set('view', 'x' + (++vn)); history.pushState({}, '', u); url(); log('pushState ' + u.search); };
    $('hash-btn').onclick = function () { location.hash = 'h' + Date.now().toString().slice(-4); url(); log('hash ' + location.hash); };
    window.addEventListener('popstate', url); window.addEventListener('hashchange', url);
  });
})();
