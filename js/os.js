// DanOS core: window manager, menu bar, dock, desktop, boot, wallpaper.
window.DanOS = (() => {
  const $ = (s, r = document) => r.querySelector(s);

  // Tiny DOM helper: h('div', {class:'x', onclick:fn}, 'text', childEl, [more])
  function h(tag, attrs, ...kids) {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (v == null || v === false) continue;
      if (k === 'class') el.className = v;
      else if (k === 'style') el.style.cssText = v;
      else if (k === 'html') el.innerHTML = v;
      else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
      else el.setAttribute(k, v === true ? '' : v);
    }
    for (const kid of kids.flat(Infinity)) {
      if (kid == null || kid === false) continue;
      el.append(kid.nodeType ? kid : document.createTextNode(String(kid)));
    }
    return el;
  }

  const store = {
    get(k) { try { return localStorage.getItem(k); } catch { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch { /* private mode */ } },
  };
  const session = {
    get(k) { try { return sessionStorage.getItem(k); } catch { return null; } },
    set(k, v) { try { sessionStorage.setItem(k, v); } catch { /* ignore */ } },
  };

  const apps = {};
  const order = [];
  const wins = {};
  let z = 10;
  let activeId = null;
  const state = { sound: store.get('danos.sound') !== 'off' };

  const mq = matchMedia('(max-width: 720px)');
  const isMobile = () => mq.matches;
  const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

  function register(def) {
    apps[def.id] = def;
    order.push(def.id);
  }

  // ---------- Windows ----------
  function area() {
    const el = $('#windows');
    const dockH = isMobile() ? 0 : ($('#dock')?.offsetHeight || 70) + 20;
    return { w: el.clientWidth, h: el.clientHeight - dockH };
  }

  function place(w) {
    const { def, el } = w;
    const a = area();
    const usableW = a.w - (isMobile() ? 0 : 130); // keep the desktop icon column clear
    const width = Math.min(def.w || 520, a.w - 24);
    const height = Math.min(def.h || 400, a.h - 16);
    let x = Math.max(8, Math.round((usableW - width) * (def.fx ?? 0.5)));
    let y = Math.round((a.h - height) * (def.fy ?? 0.35));
    for (const o of Object.values(wins)) {
      if (o !== w && Math.abs(o.el.offsetLeft - x) < 16 && Math.abs(o.el.offsetTop - y) < 16) {
        x += 28; y += 28;
      }
    }
    Object.assign(el.style, {
      left: snap(x) + 'px', top: snap(Math.max(8, y)) + 'px',
      width: snap(width) + 'px', height: snap(height) + 'px',
    });
  }
  const snap = (n) => Math.round(n / 2) * 2;

  function open(id, args) {
    const def = apps[id];
    if (!def) return null;
    if (wins[id]) {
      focus(id);
      def.onReopen?.(wins[id], args);
      return wins[id];
    }
    const el = h('section', {
      class: 'win ' + (def.winClass || ''), role: 'dialog', 'aria-label': def.title,
      'data-app': id, style: `--accent:${def.accent || 'var(--k)'}`,
    });
    const title = h('div', { class: 'win-title' },
      h('button', { class: 'win-btn win-close', title: 'Close', 'aria-label': `Close ${def.title}`, onclick: () => close(id) }),
      h('span', { class: 'win-name' }, def.title),
      h('button', { class: 'win-btn win-zoom', title: 'Zoom', 'aria-label': `Zoom ${def.title}`, onclick: () => zoom(id) }),
    );
    title.addEventListener('dblclick', (e) => { if (!e.target.closest('button')) zoom(id); });
    const body = h('div', { class: 'win-body ' + (def.bodyClass || '') });
    const grip = h('div', { class: 'win-grip', 'aria-hidden': 'true' });
    el.append(title, body, grip);
    $('#windows').append(el);
    const w = { id, el, body, def, cleanup: [] };
    wins[id] = w;
    place(w);
    dragWin(w, title);
    resizeWin(w, grip);
    el.addEventListener('pointerdown', () => focus(id), true);
    def.render(body, w, args);
    focus(id);
    zoomRects(id, el);
    setRunning(id, true);
    return w;
  }

  function close(id) {
    const w = wins[id];
    if (!w) return;
    try { w.def.onClose?.(w); } catch (e) { console.error(e); }
    w.cleanup.forEach((f) => { try { f(); } catch (e) { console.error(e); } });
    w.el.remove();
    delete wins[id];
    setRunning(id, false);
    const top = Object.values(wins).sort((a, b) => b.el.style.zIndex - a.el.style.zIndex)[0];
    if (top) focus(top.id);
    else { activeId = null; setMenuApp('Finder'); }
  }

  function focus(id) {
    const w = wins[id];
    if (!w) return;
    if (activeId !== id) w.el.style.zIndex = ++z;
    activeId = id;
    for (const o of Object.values(wins)) o.el.classList.toggle('active', o === w);
    setMenuApp(w.def.title);
  }

  function zoom(id) {
    const w = wins[id];
    if (!w || isMobile()) return;
    const s = w.el.style;
    if (w.saved) {
      Object.assign(s, w.saved);
      w.saved = null;
    } else {
      w.saved = { left: s.left, top: s.top, width: s.width, height: s.height };
      const a = area();
      Object.assign(s, { left: '8px', top: '8px', width: a.w - 16 + 'px', height: a.h - 8 + 'px' });
    }
    w.def.onResize?.(w);
  }

  function dragWin(w, handle) {
    handle.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 || e.target.closest('button') || isMobile()) return;
      const el = w.el;
      const sx = e.clientX, sy = e.clientY, ox = el.offsetLeft, oy = el.offsetTop;
      handle.setPointerCapture(e.pointerId);
      el.classList.add('dragging');
      const move = (ev) => {
        const a = $('#windows');
        let nx = ox + ev.clientX - sx;
        let ny = oy + ev.clientY - sy;
        nx = Math.max(80 - el.offsetWidth, Math.min(a.clientWidth - 80, nx));
        ny = Math.max(0, Math.min(a.clientHeight - 40, ny));
        el.style.left = snap(nx) + 'px';
        el.style.top = snap(ny) + 'px';
      };
      const up = () => {
        handle.removeEventListener('pointermove', move);
        handle.removeEventListener('pointerup', up);
        handle.removeEventListener('pointercancel', up);
        el.classList.remove('dragging');
      };
      handle.addEventListener('pointermove', move);
      handle.addEventListener('pointerup', up);
      handle.addEventListener('pointercancel', up);
    });
  }

  function resizeWin(w, grip) {
    grip.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 || isMobile()) return;
      e.stopPropagation();
      const el = w.el;
      const sx = e.clientX, sy = e.clientY, ow = el.offsetWidth, oh = el.offsetHeight;
      grip.setPointerCapture(e.pointerId);
      const move = (ev) => {
        el.style.width = snap(Math.max(w.def.minW || 280, ow + ev.clientX - sx)) + 'px';
        el.style.height = snap(Math.max(w.def.minH || 160, oh + ev.clientY - sy)) + 'px';
        w.def.onResize?.(w);
      };
      const up = () => {
        grip.removeEventListener('pointermove', move);
        grip.removeEventListener('pointerup', up);
      };
      grip.addEventListener('pointermove', move);
      grip.addEventListener('pointerup', up);
    });
  }

  // Classic "zoom rects" animation from the launching icon to the window.
  function zoomRects(id, el) {
    if (reduced()) return;
    const icon = document.querySelector(`[data-launch="${id}"] img`);
    if (!icon || !icon.offsetParent) return;
    const a = icon.getBoundingClientRect();
    const b = el.getBoundingClientRect();
    const steps = 6, dt = 24;
    el.style.visibility = 'hidden';
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      const r = {
        l: a.left + (b.left - a.left) * t, t: a.top + (b.top - a.top) * t,
        w: a.width + (b.width - a.width) * t, h: a.height + (b.height - a.height) * t,
      };
      setTimeout(() => {
        const d = h('div', { class: 'zoomrect', style: `left:${r.l}px;top:${r.t}px;width:${r.w}px;height:${r.h}px` });
        document.body.append(d);
        setTimeout(() => d.remove(), dt * 2);
      }, i * dt);
    }
    setTimeout(() => { el.style.visibility = ''; }, steps * dt + dt);
  }

  function setRunning(id, on) {
    document.querySelectorAll(`#dock [data-launch="${id}"]`).forEach((b) => {
      b.classList.toggle('running', on);
      if (on && !reduced()) {
        b.classList.remove('bounce');
        void b.offsetWidth;
        b.classList.add('bounce');
      }
    });
  }

  // ---------- Dialogs ----------
  function dialog({ title = 'DanOS', text, html, icon = 'mascot', buttons = ['OK'] }) {
    return new Promise((resolve) => {
      const prev = document.activeElement;
      const overlay = h('div', { class: 'modal-overlay' });
      const done = (v) => { overlay.remove(); prev?.focus?.(); resolve(v); };
      const box = h('div', { class: 'modal', role: 'alertdialog', 'aria-modal': 'true', 'aria-label': title },
        h('div', { class: 'modal-icon' }, Sprites.img(icon, 3)),
        h('div', { class: 'modal-text' },
          h('strong', {}, title),
          html ? h('div', { html }) : h('p', {}, text)),
        h('div', { class: 'modal-btns' },
          buttons.map((b, i) => h('button', {
            class: 'btn' + (i === buttons.length - 1 ? ' primary' : ''), onclick: () => done(b),
          }, b))),
      );
      overlay.append(box);
      overlay.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.stopPropagation(); done(null); } });
      document.body.append(overlay);
      box.querySelector('.primary').focus();
    });
  }

  // ---------- Menu bar ----------
  function setMenuApp(name) {
    const el = $('#menu-app');
    if (el) el.textContent = name;
  }

  function buildMenubar() {
    const mb = $('#menubar');
    mb.innerHTML = '';
    const launchable = order.filter((id) => apps[id].dock || apps[id].desktop);
    const menus = [
      {
        label: Sprites.img('mascot', 1, ''), aria: 'DanOS menu', cls: 'menu-logo',
        items: [
          ['About DanOS', aboutDanOS],
          '-',
          ['Restart…', () => boot()],
          ['Shut Down…', shutdown],
        ],
      },
      {
        label: 'File',
        items: [
          ['Close Window', () => activeId && close(activeId), 'Esc'],
          '-',
          ['Print…', () => dialog({ title: 'Printer error', text: 'PC LOAD LETTER. A ticket has been filed with IT. (IT is Dan.)', icon: 'printer' })],
        ],
      },
      { label: 'Go', items: launchable.map((id) => [apps[id].title, () => open(id)]) },
      {
        label: 'Help',
        items: [
          ['Welcome Note', () => open('readme')],
          ['Contact Dan…', () => open('mail')],
          ['Open Terminal', () => open('terminal')],
        ],
      },
    ];

    let openMenu = null;
    const closeMenus = () => {
      mb.querySelectorAll('.menu-list.open').forEach((l) => l.classList.remove('open'));
      mb.querySelectorAll('.menu > button').forEach((b) => b.setAttribute('aria-expanded', 'false'));
      openMenu = null;
    };
    const showMenu = (m) => {
      closeMenus();
      m.querySelector('.menu-list').classList.add('open');
      m.querySelector('button').setAttribute('aria-expanded', 'true');
      openMenu = m;
    };

    for (const def of menus) {
      const list = h('div', { class: 'menu-list', role: 'menu' });
      for (const it of def.items) {
        if (it === '-') { list.append(h('hr')); continue; }
        const [label, fn, key] = it;
        list.append(h('button', {
          role: 'menuitem',
          onclick: () => { closeMenus(); fn(); },
        }, h('span', {}, label), key ? h('kbd', {}, key) : null));
      }
      const btn = h('button', { 'aria-haspopup': 'true', 'aria-expanded': 'false', 'aria-label': def.aria || null }, def.label);
      const m = h('div', { class: 'menu ' + (def.cls || '') }, btn, list);
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        if (openMenu === m) closeMenus(); else showMenu(m);
      });
      btn.addEventListener('pointerenter', () => { if (openMenu && openMenu !== m) showMenu(m); });
      mb.append(m);
      if (def.cls === 'menu-logo') mb.append(h('b', { id: 'menu-app', class: 'menu-app' }, 'Finder'));
    }
    document.addEventListener('click', closeMenus);
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && openMenu) { closeMenus(); e.stopPropagation(); } }, true);

    mb.append(h('div', { class: 'spacer' }));
    const soundBtn = h('button', {
      class: 'status-btn', 'aria-pressed': String(state.sound), title: 'Sound effects',
      onclick: () => {
        state.sound = !state.sound;
        store.set('danos.sound', state.sound ? 'on' : 'off');
        soundBtn.setAttribute('aria-pressed', String(state.sound));
        soundBtn.textContent = state.sound ? '♪ ON' : '♪ OFF';
      },
    }, state.sound ? '♪ ON' : '♪ OFF');
    mb.append(
      h('div', { class: 'status' },
        soundBtn,
        h('span', { class: 'status-coffee', title: 'Battery' }, '☕ 100%'),
        h('time', { id: 'clock' })),
    );
    const tick = () => {
      const d = new Date();
      $('#clock').textContent = d.toLocaleString(undefined, { weekday: 'short', hour: 'numeric', minute: '2-digit' });
    };
    tick();
    setInterval(tick, 10_000);
  }

  function aboutDanOS() {
    dialog({
      title: 'DanOS 26.12 “Cretaceous”',
      html: '<p>Built with HTML, CSS, a little JavaScript and a lot of dad jokes.</p><p class="muted">© Dan Berman. No dinosaurs were harmed.</p>',
    });
  }

  // ---------- Dock + desktop icons ----------
  function buildDock() {
    const dock = $('#dock');
    dock.innerHTML = '';
    const item = (id) => {
      const def = apps[id];
      return h('button', {
        class: 'dock-item', 'data-launch': id, 'aria-label': def.title,
        onclick: () => open(id),
      }, Sprites.img(def.icon, 3, ''), h('span', { class: 'tip' }, def.dockLabel || def.title));
    };
    order.filter((id) => apps[id].dock && id !== 'trash')
      .sort((a, b) => apps[a].dock - apps[b].dock)
      .forEach((id) => dock.append(item(id)));
    if (apps.trash) {
      dock.append(h('span', { class: 'dock-sep', 'aria-hidden': 'true' }));
      dock.append(item('trash'));
    }
  }

  function buildDesktop() {
    const wrap = $('#desktop-icons');
    wrap.innerHTML = '';
    for (const id of order.filter((i) => apps[i].desktop).sort((a, b) => apps[a].desktop - apps[b].desktop)) {
      const def = apps[id];
      const b = h('button', { class: 'desk-icon', 'data-launch': id },
        Sprites.img(def.icon, 3, ''), h('span', {}, def.deskLabel || def.title));
      b.addEventListener('click', (e) => {
        wrap.querySelectorAll('.selected').forEach((x) => x.classList.remove('selected'));
        b.classList.add('selected');
        // Touch and keyboard users get single-activation.
        if (e.detail === 0 || e.pointerType === 'touch' || isMobile()) open(id);
      });
      b.addEventListener('dblclick', () => open(id));
      wrap.append(b);
    }
    document.addEventListener('pointerdown', (e) => {
      if (!e.target.closest('.desk-icon')) wrap.querySelectorAll('.selected').forEach((x) => x.classList.remove('selected'));
    });
  }

  // ---------- Pixel portrait ----------
  function pixelPortrait(cv, n) {
    const img = new Image();
    img.src = 'assets/misc/portrait.png';
    img.onload = () => {
      const x = cv.getContext('2d');
      x.imageSmoothingEnabled = true;
      x.clearRect(0, 0, n, n);
      x.drawImage(img, 0, 0, n, n);
      try {
        // Posterize for a retro look. Fails silently on file:// (tainted canvas).
        const d = x.getImageData(0, 0, n, n);
        const p = d.data;
        for (let i = 0; i < p.length; i += 4) {
          for (let c = 0; c < 3; c++) p[i + c] = Math.round(p[i + c] / 42) * 42;
          p[i + 3] = p[i + 3] > 110 ? 255 : 0;
        }
        x.putImageData(d, 0, 0);
      } catch { /* keep the smooth downscale */ }
    };
  }

  // ---------- Boot / login / shutdown ----------
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));

  async function boot() {
    Object.keys(wins).forEach(close);
    const b = $('#boot');
    b.hidden = false;
    b.className = 'boot';
    b.innerHTML = '';
    const bar = h('i');
    const msg = h('div', { class: 'boot-msg', 'aria-live': 'polite' }, 'Starting up…');
    b.append(
      h('div', { class: 'boot-logo' }, Sprites.img('mascot', 6, 'DanOS')),
      h('div', { class: 'boot-title' }, 'DanOS'),
      h('div', { class: 'progress' }, bar),
      msg,
    );
    const steps = ['Loading dad jokes…', 'Calibrating telescope…', 'Tuning instruments…', 'Mounting /photos…', 'Brewing coffee…', 'Ready.'];
    for (let i = 0; i < steps.length; i++) {
      msg.textContent = steps[i];
      bar.style.width = ((i + 1) / steps.length) * 100 + '%';
      await wait(reduced() ? 60 : 260);
    }
    await login();
  }

  function login() {
    return new Promise((resolve) => {
      const b = $('#boot');
      b.innerHTML = '';
      b.className = 'boot login-screen';
      const pc = h('canvas', { class: 'px login-portrait', width: 40, height: 40, role: 'img', 'aria-label': 'Pixel portrait of Dan' });
      pixelPortrait(pc, 40);
      const status = h('ul', { class: 'login-status', 'aria-live': 'polite' });
      const btn = h('button', { class: 'btn primary big' }, 'Log in as Guest  ⏎');
      const panel = h('div', { class: 'login' },
        pc,
        h('h1', {}, 'Dan Berman'),
        h('p', { class: 'muted' }, 'IT leader · musician · photographer · space nerd'),
        btn,
        status,
        h('p', { class: 'hint' }, 'No password needed. Dan already approved your MFA push.'),
      );
      b.append(panel);
      btn.focus();
      btn.addEventListener('click', async () => {
        btn.disabled = true;
        if (state.sound) Music.chime();
        for (const line of ['Verifying device trust… ✓', 'MFA push approved ✓', 'Loading desktop…']) {
          status.append(h('li', {}, line));
          await wait(reduced() ? 50 : 320);
        }
        b.classList.add('fade');
        await wait(reduced() ? 0 : 350);
        b.hidden = true;
        session.set('danos.booted', '1');
        openDefaults();
        resolve();
      }, { once: true });
    });
  }

  function shutdown() {
    Object.keys(wins).forEach(close);
    const b = $('#boot');
    b.hidden = false;
    b.className = 'boot off';
    b.innerHTML = '';
    const again = h('button', { class: 'btn', onclick: () => boot() }, 'Turn it back on');
    b.append(h('p', { class: 'safe' }, 'It’s now safe to turn off your computer.'), again);
    again.focus();
  }

  function openDefaults() {
    if (!isMobile()) open('readme');
    open('about');
  }

  // ---------- Wallpaper: pixel Oregon night ----------
  function rng(seed) {
    return () => {
      seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const hex = (s) => [parseInt(s.slice(1, 3), 16), parseInt(s.slice(3, 5), 16), parseInt(s.slice(5, 7), 16)];
  const BAYER = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]];
  let twinkle = [];

  function drawWallpaper() {
    const cv = $('#wallpaper');
    const S = isMobile() ? 3 : 4;
    const W = Math.ceil(innerWidth / S), H = Math.ceil(innerHeight / S);
    cv.width = W; cv.height = H;
    const ctx = cv.getContext('2d');
    const im = ctx.createImageData(W, H);
    const d = im.data;
    const P = Object.fromEntries(Object.entries(Sprites.PAL).map(([k, v]) => [k, hex(v)]));
    const put = (x, y, c) => {
      if (x < 0 || y < 0 || x >= W || y >= H) return;
      const i = (y * W + x) * 4;
      d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2]; d[i + 3] = 255;
    };
    const dither = (x, y, t, a, b) => ((t > (BAYER[y & 3][x & 3] + 0.5) / 16) ? b : a);
    const R = rng(1977);

    // Sky: dithered bands from deep night to a purple-red glow at the horizon.
    const horizon = Math.round(H * 0.8);
    const stops = [P.k, P.k, P.n, P.p, P.r];
    for (let y = 0; y < H; y++) {
      const f = Math.min(1, y / horizon) * (stops.length - 1);
      const i = Math.min(stops.length - 2, Math.floor(f));
      for (let x = 0; x < W; x++) put(x, y, dither(x, y, f - i, stops[i], stops[i + 1]));
    }

    // Stars
    twinkle = [];
    const nStars = Math.round((W * H) / 70);
    for (let i = 0; i < nStars; i++) {
      const x = Math.floor(R() * W), y = Math.floor(Math.pow(R(), 1.6) * horizon * 0.9);
      const c = [P.w, P.w, P.g, P.c, P.y][Math.floor(R() * 5)];
      put(x, y, c);
      if (R() < 0.06) { put(x - 1, y, P.G); put(x + 1, y, P.G); put(x, y - 1, P.G); put(x, y + 1, P.G); }
      if (R() < 0.08) twinkle.push([x, y]);
    }

    // Ringed planet
    const px = Math.round(W * 0.8), py = Math.round(H * 0.2), pr = Math.max(5, Math.round(Math.min(W, H) * 0.06));
    const ring = (front) => {
      for (let a = 0; a < Math.PI * 2; a += 0.004) {
        const rx = pr * 1.9, ry = pr * 0.45;
        const x = Math.round(px + Math.cos(a) * rx), y = Math.round(py + Math.sin(a) * ry - Math.cos(a) * pr * 0.25);
        if ((Math.sin(a) > 0) === front) { put(x, y, P.g); put(x, y + 1, P.G); }
      }
    };
    ring(false);
    for (let y = -pr; y <= pr; y++)
      for (let x = -pr; x <= pr; x++) {
        if (x * x + y * y > pr * pr) continue;
        const shade = (x + y) / (pr * 2) + 0.5;
        const X = px + x, Y = py + y;
        const band = Math.floor((y + pr) / Math.max(2, pr / 3)) % 2 ? P.o : P.y;
        put(X, Y, shade > 0.78 ? dither(X, Y, (shade - 0.78) * 4, P.r, P.p) : shade < 0.25 ? dither(X, Y, shade * 4, P.w, band) : band);
      }
    ring(true);

    // Crescent moon
    const mx = Math.round(W * 0.14), my = Math.round(H * 0.16), mr = Math.max(3, Math.round(pr * 0.55));
    for (let y = -mr; y <= mr; y++)
      for (let x = -mr; x <= mr; x++)
        if (x * x + y * y <= mr * mr && (x - mr * 0.6) ** 2 + (y + mr * 0.2) ** 2 > mr * mr * 0.8) put(mx + x, my + y, P.w);

    // A familiar snowy volcano (hi, Mt. Hood) + rolling ridges.
    const peakX = W * 0.6, peakH = H * 0.36, spread = W * 0.24;
    const ridgeBack = (x) => horizon - (Math.sin(x * 0.05) * 3 + Math.sin(x * 0.013 + 1) * 6 + 8);
    for (let x = 0; x < W; x++) {
      const dx = Math.abs(x - peakX) / spread;
      const jag = Math.sin(x * 0.9) * 0.6 + Math.sin(x * 2.3) * 0.4;
      const mtn = dx < 1 ? horizon - peakH * Math.pow(1 - dx, 1.5) + jag : H;
      const top = Math.min(mtn, ridgeBack(x));
      for (let y = Math.max(0, Math.floor(top)); y < H; y++) {
        const isMtn = mtn <= ridgeBack(x) && y < ridgeBack(x);
        const heightAbove = horizon - y;
        let c;
        if (isMtn && heightAbove > peakH * 0.52 + Math.sin(x * 1.7) * 2.5) {
          c = x < peakX ? P.w : dither(x, y, 0.5, P.g, P.w);
        } else if (isMtn) {
          c = x < peakX ? dither(x, y, 0.35, P.d, P.G) : P.d;
        } else {
          c = dither(x, y, Math.min(1, (y - top) / 12), P.d, P.n);
        }
        put(x, y, c);
      }
    }

    // Foreground forest silhouette
    const forestY = (x) => Math.round(H * 0.9 + Math.sin(x * 0.04) * 3 + Math.sin(x * 0.11) * 1.5);
    for (let x = 0; x < W; x++) for (let y = forestY(x); y < H; y++) put(x, y, P.k);
    const T = rng(42);
    for (let x = 2; x < W; x += 2 + Math.floor(T() * 4)) {
      const base = forestY(x), th = 6 + Math.floor(T() * 10);
      for (let i = 0; i < th; i++) {
        const half = Math.floor((i / th) * (th / 3.2)) + (i % 3 === 0 ? 1 : 0);
        for (let k = -half; k <= half; k++) put(x + k, base - th + i, P.k);
      }
    }

    ctx.putImageData(im, 0, 0);
  }

  function startTwinkle() {
    if (reduced()) return;
    const cv = $('#wallpaper');
    const ctx = cv.getContext('2d');
    setInterval(() => {
      for (const [x, y] of twinkle) {
        const r = Math.random();
        if (r < 0.15) ctx.fillStyle = Sprites.PAL.k;
        else if (r < 0.3) ctx.fillStyle = Sprites.PAL.w;
        else continue;
        ctx.fillRect(x, y, 1, 1);
      }
    }, 600);
  }

  // ---------- Start ----------
  function start() {
    const fav = $('#favicon');
    if (fav) fav.href = Sprites.url('dino');
    buildMenubar();
    buildDock();
    buildDesktop();
    drawWallpaper();
    startTwinkle();
    let t;
    addEventListener('resize', () => { clearTimeout(t); t = setTimeout(drawWallpaper, 150); });

    document.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape' || !activeId) return;
      if (document.querySelector('.modal-overlay') || !$('#boot').hidden) return;
      if (e.target.closest('input, textarea') || wins[activeId]?.def.keepOnEsc) return;
      close(activeId);
    });

    const params = new URLSearchParams(location.search);
    const hashApp = location.hash.slice(1);
    if (apps[hashApp]) {
      $('#boot').hidden = true;
      open(hashApp);
    } else if (params.get('boot') === '0' || session.get('danos.booted')) {
      $('#boot').hidden = true;
      openDefaults();
    } else {
      boot();
    }
  }

  return {
    h, register, open, close, focus, dialog, pixelPortrait, isMobile, store, state, start,
    get activeId() { return activeId; },
    get wins() { return wins; },
    get apps() { return apps; },
    get order() { return order; },
  };
})();
