// DanOSaur core: window manager, menu bar, dock, desktop, boot, wallpaper.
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

  // Dan's social links, in display order: [key, label, icon sprite]
  const SOCIALS = [['linkedin', 'LinkedIn', 'soc_linkedin'], ['instagram', 'Instagram', 'soc_instagram'], ['github', 'GitHub', 'soc_github']];
  const socials = () => SOCIALS.map(([key, label, icon]) => ({ key, label, icon, url: window.Content.links[key] })).filter((s) => s.url);

  // The name, with the "OS" hiding inside it called out.
  const brand = () => h('span', { class: 'brand', 'aria-label': 'DanOSaur' }, 'Dan', h('b', { class: 'brand-os' }, 'OS'), 'aur');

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

  // ---------- Dan mode ----------
  // "Log in as Dan" on the login screen (hold ⌘⇧, or long-press the name on a phone) goes
  // through Cloudflare Access (functions/admin/). Then secret apps like Activity Monitor
  // show up, and Dan's own clicks stop counting as app opens. It lasts for the visit
  // (sessionStorage), so a new visit starts as Guest, handy for showing the site to someone.
  let dan = false;
  async function checkDan() {
    try {
      // Without a login, Access answers with a redirect to its login page: not Dan.
      const res = await fetch('/admin/whoami', { redirect: 'manual', cache: 'no-store' });
      return res.ok;
    } catch { return false; }
  }
  function setDan(on) {
    dan = on;
    session.set('danos.as', on ? 'dan' : 'guest');
    document.body.classList.toggle('dan', on);
    for (const def of Object.values(apps)) if (def.secret) def.desktop = on ? def.secretDesktop : 0;
    if (!on) Object.keys(wins).filter((id) => apps[id].secret).forEach(close);
    buildDesktop();
    const out = $('#menu-dan-logout');
    if (out) out.hidden = !on;
  }
  function logOutDan() {
    setDan(false);
    location.href = '/cdn-cgi/access/logout'; // ends the Cloudflare Access session too
  }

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
  // Grow (or shrink) a window to fit its content, within the desktop.
  // Again once web fonts load, since they change the text's height.
  function fitHeight(w) {
    const fit = () => {
      if (isMobile() || !wins[w.id]) return;
      const { el } = w;
      el.style.height = 'auto';
      const need = el.offsetHeight, bottom = area().h - 8;
      // Too tall where it is? Slide it up first, then clamp if it still won't fit.
      if (el.offsetTop + need > bottom) el.style.top = snap(Math.max(8, bottom - need)) + 'px';
      el.style.height = snap(Math.min(need, bottom - el.offsetTop)) + 'px';
    };
    fit();
    document.fonts?.ready.then(fit);
  }

  // App-open counts: the first time each app opens in a visit, one tiny beacon to
  // /api/hit (functions/api/hit.js), which adds 1 to that day's count in D1.
  // No cookies and nothing about the visitor; windows that open by themselves don't count.
  let openedBy = 'click';
  function countOpen(id) {
    if (dan || openedBy === 'auto' || !/danosaur\.(com|pages\.dev)$/.test(location.hostname)) return;
    const seen = (session.get('danos.opened') || '').split(',');
    if (seen.includes(id)) return;
    session.set('danos.opened', [...seen, id].filter(Boolean).join(','));
    const body = JSON.stringify({ app: id, via: openedBy, mobile: isMobile() });
    try { navigator.sendBeacon('/api/hit', new Blob([body], { type: 'application/json' })); } catch { /* not worth an error */ }
  }

  function open(id, args) {
    const def = apps[id];
    if (!def) return null;
    if (wins[id]) {
      focus(id);
      def.onReopen?.(wins[id], args);
      autofocus(wins[id]);
      return wins[id];
    }
    countOpen(id);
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
    if (def.fit) fitHeight(w);
    focus(id);
    // Focus waits for the window to finish zooming open: a hidden input can't take focus.
    setTimeout(() => autofocus(w), zoomRects(id, el));
    setRunning(id, true);
    return w;
  }

  // Put the cursor in the window's [data-autofocus] field (the Terminal's prompt), so
  // people can type straight away, unless another window came to the front meanwhile.
  function autofocus(w) {
    if (wins[w.id] === w && activeId === w.id) w.el.querySelector('[data-autofocus]')?.focus({ preventScroll: true });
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
    else { activeId = null; setMenuApp(null); }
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
  // Animates the window zooming out of its icon; returns how long the window stays hidden (ms).
  function zoomRects(id, el) {
    if (reduced()) return 0;
    const icon = document.querySelector(`[data-launch="${id}"] img`);
    if (!icon || !icon.offsetParent) return 0;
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
    return steps * dt + dt;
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
  function dialog({ title = 'DanOSaur', text, html, icon = 'logoM', buttons = ['OK'] }) {
    return new Promise((resolve) => {
      const prev = document.activeElement;
      const overlay = h('div', { class: 'modal-overlay' });
      const done = (v) => { overlay.remove(); prev?.focus?.(); resolve(v); };
      const box = h('div', { class: 'modal', role: 'alertdialog', 'aria-modal': 'true', 'aria-label': title },
        h('div', { class: 'modal-icon' }, Sprites.img(icon, icon === 'logoM' ? 1 : 3)),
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
  // The app name and File menu only show while a window is open.
  function setMenuApp(name) {
    const el = $('#menu-app');
    if (el) { el.textContent = name || ''; el.hidden = !name; }
    const file = $('#menu-file');
    if (file) file.hidden = !name;
  }

  function buildMenubar() {
    const mb = $('#menubar');
    mb.innerHTML = '';
    const launchable = order.filter((id) => !apps[id].secret && (apps[id].dock || apps[id].desktop));
    const menus = [
      {
        label: Sprites.img('logo', 1, ''), aria: 'DanOSaur menu', cls: 'menu-logo',
        items: [
          ['About DanOSaur', aboutDanOS],
          '-',
          ['Screen Saver', () => setTimeout(() => window.Screensaver?.start(), 300)],
          ['Restart…', () => boot()],
          ['Shut Down…', shutdown],
          ['Log Out Dan…', logOutDan, null, 'menu-dan-logout'],
        ],
      },
      {
        label: 'File', id: 'menu-file',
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
        const [label, fn, key, id] = it;
        list.append(h('button', {
          role: 'menuitem', id: id || null, hidden: id === 'menu-dan-logout' && !dan,
          onclick: () => { closeMenus(); fn(); },
        }, h('span', {}, label), key ? h('kbd', {}, key) : null));
      }
      const btn = h('button', { 'aria-haspopup': 'true', 'aria-expanded': 'false', 'aria-label': def.aria || null }, def.label);
      const m = h('div', { class: 'menu ' + (def.cls || ''), id: def.id || null }, btn, list);
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        if (openMenu === m) closeMenus(); else showMenu(m);
      });
      btn.addEventListener('pointerenter', () => { if (openMenu && openMenu !== m) showMenu(m); });
      mb.append(m);
      if (def.cls === 'menu-logo') mb.append(h('b', { id: 'menu-app', class: 'menu-app' }));
    }
    setMenuApp(activeId && wins[activeId]?.def.title);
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
        h('span', { class: 'status-socials' }, socials().map((s) =>
          h('a', { class: 'status-social', href: s.url, target: '_blank', rel: 'noopener', title: `${s.label} ↗`, 'aria-label': `Dan on ${s.label}` }, Sprites.img(s.icon, 2, '')))),
        h('span', { id: 'wx-slot' }),
        h('time', { id: 'clock' })),
    );
    const tick = () => {
      const d = new Date();
      $('#clock').textContent = d.toLocaleString(undefined, { weekday: 'short', hour: 'numeric', minute: '2-digit' });
    };
    tick();
    setInterval(tick, 10_000);
    window.Weather?.mount($('#wx-slot'));
  }

  function aboutDanOS() {
    dialog({
      title: 'DanOSaur 26.12 “Cretaceous”',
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
    img.src = 'assets/misc/portrait-288.png'; // 22KB; the 800px original is 633KB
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

  // The login portrait is its own Enhance button: a click sharpens the pixel portrait in a few steps (CSI-style)
  // before swapping in the real photo. Another click pixelates it again.
  function enhanceable(cv) {
    const SRC = 'assets/misc/portrait-288.png';
    const real = h('img', { class: 'login-portrait real', src: SRC, alt: '', hidden: true });
    const btn = h('button', { class: 'login-face', type: 'button', 'aria-label': 'Enhance Dan’s photo', 'aria-pressed': 'false', title: 'Enhance' },
      cv, real);
    const img = new Image();
    img.src = SRC;
    let busy = false;
    const draw = (n) => {
      cv.width = cv.height = n;
      const x = cv.getContext('2d');
      x.imageSmoothingEnabled = true;
      x.drawImage(img, 0, 0, n, n);
    };
    btn.addEventListener('click', async () => {
      if (busy || !img.complete) return;
      busy = true;
      const toReal = real.hidden;
      const steps = reduced() ? [] : toReal ? [56, 80, 112] : [112, 80, 56];
      if (!toReal) { real.hidden = true; cv.hidden = false; }
      for (const n of steps) { draw(n); await wait(110); }
      if (toReal) { real.hidden = false; cv.hidden = true; } else { cv.width = cv.height = 40; pixelPortrait(cv, 40); }
      btn.setAttribute('aria-pressed', String(toReal));
      btn.setAttribute('aria-label', toReal ? 'Pixelate Dan’s photo' : 'Enhance Dan’s photo');
      btn.title = toReal ? 'Pixelate' : 'Enhance';
      btn.classList.toggle('real', toReal);
      busy = false;
    });
    return btn;
  }

  // ---------- Boot / login / shutdown ----------
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));

  // Resolves when the pixel fonts are ready, or after `ms` either way, so the
  // boot screen never flashes its text in a fallback font on a first visit.
  const fontsReady = (ms) => Promise.race([
    Promise.all(['28px Silkscreen', '20px VT323', '18px "Ark Pixel"'].map((f) => document.fonts.load(f))).catch(() => {}),
    wait(ms),
  ]);

  async function boot() {
    Object.keys(wins).forEach(close);
    const b = $('#boot');
    b.hidden = false;
    b.className = 'boot';
    b.innerHTML = '';
    await fontsReady(1200);
    const bar = h('i');
    const msg = h('div', { class: 'boot-msg', 'aria-live': 'polite' }, 'Starting up…');
    b.append(
      h('div', { class: 'boot-logo' }, Sprites.img('logoM', 3, 'DanOSaur')),
      h('div', { class: 'boot-title' }, brand()),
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

  // The login screen. Holding ⌘⇧ (Ctrl+Shift on a PC) turns "Log in as Guest" into
  // "Log in as Dan" until the keys come up, like Option in a Mac menu; on a phone, a long
  // press on the name does it. auto === 'dan' plays Dan's login on its own, for the way
  // back from Cloudflare Access's login page.
  function login(auto) {
    return new Promise((resolve) => {
      const b = $('#boot');
      b.innerHTML = '';
      b.className = 'boot login-screen';
      const pc = h('canvas', { class: 'px login-portrait', width: 40, height: 40 });
      pixelPortrait(pc, 40);
      const face = enhanceable(pc);
      const GUEST = 'Log in as Guest  ⏎', DAN = 'Log in as Dan 🔒  ⏎';
      const GUEST_HINT = 'No password needed. Dan already approved your MFA push.', DAN_HINT = 'MFA required. The real kind.';
      const status = h('ul', { class: 'login-status', 'aria-live': 'polite' });
      const btn = h('button', { class: 'btn primary big' }, GUEST);
      const name = h('h1', {}, 'Dan Berman');
      const hint = h('p', { class: 'hint' }, GUEST_HINT);
      const panel = h('div', { class: 'login' },
        face,
        name,
        h('p', { class: 'muted' }, 'IT leader · musician · photographer · space nerd'),
        btn,
        status,
        hint,
      );
      b.append(panel);
      btn.focus();
      // After a mouse or touch click on the photo, Enter should still log in.
      face.addEventListener('click', (e) => { if (e.detail > 0) btn.focus(); });

      let asDan = false, latched = false;
      const show = (on) => {
        if (on === asDan) return;
        asDan = on;
        btn.textContent = on ? DAN : GUEST;
        hint.textContent = on ? DAN_HINT : GUEST_HINT;
        btn.classList.toggle('dan', on);
      };
      const chord = (e) => e.shiftKey && (e.metaKey || e.ctrlKey);
      const onKey = (e) => { if (!latched) show(chord(e)); };
      // Switching apps (or ⌘⇧4 for a screenshot) hides the key-up, so reset on blur.
      const onBlur = () => { if (!latched) show(false); };
      addEventListener('keydown', onKey, true);
      addEventListener('keyup', onKey, true);
      addEventListener('blur', onBlur);
      let press;
      name.addEventListener('pointerdown', () => {
        press = setTimeout(() => { latched = true; show(true); navigator.vibrate?.(30); }, 700);
      });
      for (const t of ['pointerup', 'pointerleave', 'pointercancel']) name.addEventListener(t, () => clearTimeout(press));
      name.addEventListener('contextmenu', (e) => e.preventDefault());

      const say = async (lines) => {
        for (const line of lines) {
          status.append(h('li', {}, line));
          await wait(reduced() ? 50 : 320);
        }
      };
      const finish = async (lines, isDan) => {
        removeEventListener('keydown', onKey, true);
        removeEventListener('keyup', onKey, true);
        removeEventListener('blur', onBlur);
        await say(lines);
        b.classList.add('fade');
        await wait(reduced() ? 0 : 350);
        b.hidden = true;
        session.set('danos.booted', '1');
        setDan(isDan);
        if (isDan) { openedBy = 'auto'; open('activity'); openedBy = 'click'; } else openDefaults();
        resolve();
      };
      const DAN_LINES = ['MFA push approved ✓ (actually)', 'Welcome back, Dan.'];

      if (auto === 'dan') {
        show(true);
        btn.disabled = true;
        finish(['Verifying device trust… ✓ (for real this time)', ...DAN_LINES], true);
        return;
      }
      btn.addEventListener('click', async (e) => {
        // A keyboard "click" (Enter) carries no keys, so it goes by what the button shows.
        const wantsDan = latched || (e.detail === 0 ? asDan : chord(e));
        btn.disabled = true;
        if (state.sound) Music.chime();
        if (!wantsDan) return finish(['Verifying device trust… ✓', 'MFA push approved ✓', 'Loading desktop…'], false);
        latched = true;
        show(true);
        await say(['Verifying device trust… ✓ (for real this time)']);
        if (await checkDan()) return finish(DAN_LINES, true); // still logged in with Access
        status.append(h('li', {}, 'Sending MFA push…'));
        location.href = '/admin/login';
      }, { once: true });
    });
  }

  // Back from Cloudflare Access's login page (functions/admin/login.js sends Dan to /#dan).
  async function welcomeDan() {
    history.replaceState(null, '', location.pathname + location.search);
    if (!(await checkDan())) return boot();
    const b = $('#boot');
    b.hidden = false;
    await fontsReady(1200);
    if (state.sound) Music.chime();
    await login('dan');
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
    openedBy = 'auto';
    open('readme');
    openedBy = 'click';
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
  let beaconLights = [];

  // Tonight's moon phase, 0–1 (0 new, 0.5 full), from the mean synodic month.
  // ?moon=0.25 overrides it, for testing.
  function moonPhase() {
    const q = parseFloat(new URLSearchParams(location.search).get('moon'));
    if (q >= 0 && q <= 1) return q;
    const days = Date.now() / 864e5 - Date.UTC(2000, 0, 6, 18, 14) / 864e5; // a known new moon
    return (((days / 29.530588853) % 1) + 1) % 1;
  }

  // Interactive bits over the wallpaper: the stag (which jumps when clicked,
  // and wears a red nose all December, like the real White Stag sign) and the
  // Moon (which opens the Telescope on Luna). Positions are fractions of the
  // wallpaper, filled in by drawWallpaper().
  const wallFx = {};

  // Chasing marquee bulbs: two lit, two dim, stepping around the outline.
  const marquee = {
    step: 0, cv: null, bulbs: [],
    draw() {
      if (!this.cv) return;
      const g = this.cv.getContext('2d'), P = Sprites.PAL;
      g.clearRect(0, 0, this.cv.width, this.cv.height);
      this.bulbs.forEach(([x, y], i) => {
        const ph = (i + this.step) % 4;
        g.fillStyle = ph === 0 ? P.w : ph === 1 ? P.y : P.o;
        g.fillRect(x, y, 1, 1);
      });
    },
  };
  function startSignFx() {
    if (reduced()) return;
    setInterval(() => { marquee.step = (marquee.step + 3) % 4; marquee.draw(); }, 420);
    // Now and then the neon stutters, like real neon does.
    const flicker = () => {
      const n = $('.fx-neon');
      if (n) { n.classList.remove('flicker'); void n.offsetWidth; n.classList.add('flicker'); }
      setTimeout(flicker, 9000 + Math.random() * 14000);
    };
    setTimeout(flicker, 6000);
  }
  function layoutWallFx() {
    let layer = $('#wall-fx');
    if (!layer) {
      layer = h('div', { id: 'wall-fx' });
      $('#wallpaper').after(layer);
    }
    layer.replaceChildren();
    // Percentages of the wallpaper, so these stay put however the canvas stretches.
    const pc = (f) => `${(f * 100).toFixed(3)}%`;
    if (wallFx.moon) {
      const { x, y, r } = wallFx.moon;
      const luna = window.Content.photos.find((p) => p.cat === 'space' && /LUNA/.test(p.target));
      layer.append(h('button', {
        class: 'fx-moon', 'aria-label': 'The Moon. Open the Telescope.', title: 'The Moon',
        style: `left:${pc(x)};top:${pc(y)};width:${pc(2 * r)}`,
        onclick: () => open('telescope', luna && { file: luna.file }),
      }));
    }
    if (wallFx.sign) {
      const { x, y, w, h: hh, nh, px, py, bulbs, pdx, or } = wallFx.sign;
      const at = (rows) => `left:${pc(x)};top:${pc(y)};width:${pc(w * px)};height:${pc(rows * py)}`;
      const bulbCv = h('canvas', { class: 'fx-bulbs', width: w, height: hh, style: at(hh) });
      const tube = (cls, color, pts) => { // one neon color per layer, each with its own glow
        const cv = h('canvas', { class: `fx-neon ${cls}`, width: w, height: nh, style: at(nh) }); // OR hangs below the board
        const g = cv.getContext('2d');
        g.fillStyle = color;
        for (const [xx, yy] of pts) g.fillRect(xx, yy, 1, 1);
        return cv;
      };
      layer.append(bulbCv, tube('white', '#ffffff', pdx), tube('red', '#ff5a6e', or));
      marquee.cv = bulbCv;
      marquee.bulbs = bulbs;
      marquee.draw();
    }
    if (wallFx.stag) {
      const { rows, x, y, px, py, overBoard } = wallFx.stag;
      const P = Sprites.PAL, dec = new Date().getMonth() === 11 || /[?&]xmas/.test(location.search);
      const cv = h('canvas', { width: rows[0].length + 2, height: rows.length + 2 });
      const g = cv.getContext('2d');
      const INK = { w: P.w, s: P.g };
      rows.forEach((row, yy) => [...row].forEach((ch, xx) => { if (INK[ch]) { g.fillStyle = INK[ch]; g.fillRect(xx + 1, yy + 1, 1, 1); } }));
      // Over the board, a dark edge keeps the white stag apart from the white neon's glow.
      const solid = (xx, yy) => INK[rows[yy - 1]?.[xx - 1]];
      g.fillStyle = P.k;
      for (let yy = 0; yy < cv.height; yy++)
        for (let xx = 0; xx < cv.width; xx++)
          if (overBoard(xx, yy) && !solid(xx, yy) && (solid(xx - 1, yy) || solid(xx + 1, yy) || solid(xx, yy - 1) || solid(xx, yy + 1))) g.fillRect(xx, yy, 1, 1);
      // Rudolph: a glowing neon nose on the tip of the snout (row 4).
      const nose = dec && h('i', { class: 'fx-nose', style: `left:${pc((rows[4].lastIndexOf('w') + 1) / cv.width)};top:${pc(5 / cv.height)};width:${pc(1 / cv.width)};height:${pc(1 / cv.height)}` });
      const stag = h('button', {
        class: 'fx-stag' + (dec ? ' rudolph' : ''), 'aria-label': 'The White Stag', title: dec ? 'Rudolph the White Stag' : 'The White Stag',
        style: `left:${pc(x - px)};top:${pc(y - py)};width:${pc(cv.width * px)};height:${pc(cv.height * py)};` +
          `--ux:${pc(1 / cv.width)};--uy:${pc(1 / cv.height)}`,
        onclick: () => { stag.classList.remove('leap'); void stag.offsetWidth; stag.classList.add('leap'); },
      }, cv, nose || '');
      layer.append(stag);
    }
  }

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

    // Everything drawn with ground() is terrain; stars must never twinkle over it.
    const terrain = new Uint8Array(W * H);
    const ground = (x, y, c) => {
      if (x < 0 || y < 0 || x >= W || y >= H) return;
      terrain[y * W + x] = 1;
      put(x, y, c);
    };
    const css = (c) => `rgb(${c[0]},${c[1]},${c[2]})`;
    const at = (x, y) => { const i = (y * W + x) * 4; return [d[i], d[i + 1], d[i + 2]]; };

    // Stars
    twinkle = [];
    const nStars = Math.round((W * H) / 70);
    for (let i = 0; i < nStars; i++) {
      const x = Math.floor(R() * W), y = Math.floor(Math.pow(R(), 1.6) * horizon * 0.9);
      const c = [P.w, P.w, P.g, P.c, P.y][Math.floor(R() * 5)];
      const sky = at(x, y);
      put(x, y, c);
      if (R() < 0.06) { put(x - 1, y, P.G); put(x + 1, y, P.G); put(x, y - 1, P.G); put(x, y + 1, P.G); }
      if (R() < 0.08) twinkle.push([x, y, css(c), css(sky)]);
    }

    const hashS = (x, y) => { let t = Math.imul(x * 374761393 + y * 668265263, 1274126177); t ^= t >>> 13; return ((t >>> 0) % 1000) / 1000; };
    const unit = Math.min(W, H);

    // A distant spiral galaxy: two loose arms, tilted, kept faint.
    {
      const gx = Math.round(W * 0.8), gy = Math.round(H * 0.2);
      const a = Math.max(9, Math.round(unit * 0.09)); // disk radius
      const tilt = 0.5, th = -0.5, cs = Math.cos(th), sn = Math.sin(th);
      const levels = [null, P.d, P.G, P.g, P.w];
      const R2 = a + 2;
      for (let y = -R2; y <= R2; y++)
        for (let x = -R2; x <= R2; x++) {
          const u = (x * cs + y * sn) / a, v = (-x * sn + y * cs) / (a * tilt); // face-on coords
          const r = Math.hypot(u, v);
          if (r > 1.15) continue;
          const phi = Math.atan2(v, u);
          const arm = Math.max(0, Math.cos(2 * (phi - 2.6 * Math.log(r + 0.05)))) ** 2;
          let I = Math.exp(-r * 2.6) * (0.35 + 0.9 * arm) + 0.9 * Math.exp(-((r / 0.13) ** 2));
          if (I > 0.3) I *= 0.9 + 0.2 * hashS(gx + x, gy + y);
          if (I < 0.14) continue;
          const X = gx + x, Y = gy + y;
          if (X < 0 || Y < 0 || X >= W || Y >= H) continue;
          const t = Math.min(3.999, (I - 0.14) / 0.3);
          const i = Math.floor(t);
          ground(X, Y, dither(X, Y, t - i, levels[i] || at(X, Y), levels[i + 1]));
        }
    }

    // The Moon in tonight's real phase, with its maria, a few bright craters
    // (Tycho with rays, Copernicus, Kepler), a soft terminator and a halo
    // that fades with the phase. The unlit part stays faintly visible
    // (earthshine), so even a new moon is there, just dark.
    {
      const mx = Math.round(W * 0.14), my = Math.round(H * 0.17);
      const mr = Math.max(7, Math.round(unit * 0.075));
      const th = moonPhase() * Math.PI * 2; // 0 new, π full; waxing lights the right side
      const sx = Math.sin(th), sz = Math.cos(th);
      const light = (nx, ny) => nx * sx - Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny)) * sz; // > 0: sunlit
      const glow = (1 - sz) / 2; // fraction lit
      wallFx.moon = { x: mx / W, y: my / H, r: (mr * 1.1) / W };
      const MARIA = [ // [x, y, rx, ry, depth] in moon radii, north up
        [-0.3, -0.38, 0.3, 0.24, 1], // Imbrium
        [0.14, -0.38, 0.18, 0.17, 1], // Serenitatis
        [0.32, -0.06, 0.22, 0.2, 1], // Tranquillitatis
        [0.64, -0.26, 0.12, 0.11, 1.1], // Crisium
        [0.56, 0.14, 0.12, 0.17, 0.8], // Fecunditatis
        [0.38, 0.28, 0.09, 0.09, 0.8], // Nectaris
        [-0.15, 0.32, 0.2, 0.14, 0.8], // Nubium
        [-0.6, 0.02, 0.24, 0.42, 0.9], // Procellarum
        [-0.06, -0.68, 0.45, 0.07, 0.7], // Frigoris
        [-0.36, 0.48, 0.12, 0.08, 0.7], // Humorum
      ];
      const BRIGHT = [[-0.1, 0.74], [-0.3, -0.06], [-0.6, -0.04], [-0.66, -0.3]]; // Tycho, Copernicus, Kepler, Aristarchus
      const CR = rng(42);
      const craters = Array.from({ length: Math.round(mr * 0.7) }, () => {
        const ang = CR() * Math.PI * 2, rad = Math.sqrt(CR()) * 0.85;
        return [Math.round(Math.cos(ang) * rad * mr), Math.round(Math.sin(ang) * rad * mr)];
      });
      const MR = Math.ceil(mr * 1.6); // integer bounds: pixel coords must stay whole
      for (let y = -MR; y <= MR; y++)
        for (let x = -MR; x <= MR; x++) {
          const X = mx + x, Y = my + y;
          if (X < 0 || Y < 0 || X >= W || Y >= H) continue;
          const rho = Math.hypot(x, y) / mr;
          if (rho > 1.55) continue;
          if (rho > 1) { // halo
            const t = ((1.4 - rho) / 0.4) ** 2 * 0.4 * glow;
            if (rho < 1.4 && t > 0.04) ground(X, Y, dither(X, Y, t, at(X, Y), P.n));
            continue;
          }
          const nx = x / mr, ny = y / mr;
          const lit = light(nx, ny);
          const mare = MARIA.reduce((m, [cx, cy, rx, ry, k]) => Math.max(m, k * (1 - ((nx - cx) / rx) ** 2 - ((ny - cy) / ry) ** 2)), 0);
          if (lit < -0.07) { // earthshine: the same face, much darker
            ground(X, Y, mare > 0.25 ? P.d : dither(X, Y, rho > 0.88 ? 0.75 : 0.45, P.G, P.d));
            continue;
          }
          let c = mare > 0.7 ? dither(X, Y, 0.4, P.g, P.G) : mare > 0.25 ? P.g : mare > 0.05 ? dither(X, Y, 0.5, P.w, P.g) : P.w;
          if (mare <= 0.05 && rho > 0.88) c = dither(X, Y, (rho - 0.88) * 5, P.w, P.g); // limb darkening
          if (lit < 0.07) c = dither(X, Y, 0.5, c, P.G); // ragged terminator
          ground(X, Y, c);
        }
      const sunlit = (px, py) => light(px / mr, py / mr) > 0.1;
      for (const [cx, cy] of craters) {
        if (!sunlit(cx, cy) || !sunlit(cx - 1, cy)) continue;
        ground(mx + cx, my + cy, P.G); // pit in shadow, lit rim on the sun side
        ground(mx + cx - 1, my + cy, P.w);
      }
      for (const [bx, by] of BRIGHT) if (sunlit(bx * mr, by * mr)) ground(mx + Math.round(bx * mr), my + Math.round(by * mr), P.w);
      // Tycho's rays
      const tx = Math.round(-0.1 * mr), ty = Math.round(0.74 * mr);
      for (const ang of [-2.2, -1.6, -1.0, 0.4, 2.6]) {
        for (let k = 2; k < mr * 0.55; k++) {
          const rx = mx + tx + Math.round(Math.cos(ang) * k), ry = my + ty + Math.round(Math.sin(ang) * k);
          if (Math.hypot(rx - mx, ry - my) > mr - 1 || hashS(rx, ry) < 0.35 || !sunlit(rx - mx, ry - my)) continue;
          ground(rx, ry, P.w);
        }
      }
    }

    // Mt. Hood as seen from Portland. Horizontal offsets are in units of the
    // peak height, so the proportions hold on any screen shape. Left (north):
    // the Barrett Spur shoulder. Right (south): Illumination Rock's nub.
    const peakH = Math.round(Math.min(H * 0.42, W * 0.2));
    const peakX = Math.round(W * 0.66);
    const LEFT = [[-2.2, 0], [-1.7, 0.12], [-1.3, 0.27], [-1.05, 0.4], [-0.9, 0.47], [-0.78, 0.5],
      [-0.66, 0.51], [-0.55, 0.58], [-0.38, 0.72], [-0.2, 0.87], [-0.07, 0.97], [0, 1]];
    const RIGHT = [[0, 1], [0.06, 0.97], [0.18, 0.87], [0.34, 0.74], [0.5, 0.62], [0.66, 0.52],
      [0.74, 0.49], [0.8, 0.51], [0.85, 0.5], [0.9, 0.45], [1.15, 0.33], [1.5, 0.18], [1.9, 0.06], [2.2, 0]];
    const profile = (u) => {
      const pts = u < 0 ? LEFT : RIGHT;
      if (u <= pts[0][0] && u < 0) return 0;
      if (u >= pts[pts.length - 1][0] && u > 0) return 0;
      for (let i = 0; i < pts.length - 1; i++) {
        const [x0, y0] = pts[i], [x1, y1] = pts[i + 1];
        if (u >= x0 && u <= x1) return y0 + ((u - x0) / (x1 - x0)) * (y1 - y0);
      }
      return 0;
    };
    const bump = (u, c, w) => Math.max(0, 1 - Math.abs(u - c) / w);
    const FOREST_SHADE = hex('#232e60'); // a hair darker than the forest navy
    const GLACIERS = [[-1.0, 0.16], [-0.45, 0.14], [0.12, 0.12], [0.6, 0.16]]; // tongues of snow reaching lower
    // Dark rock ridges within the snowfield. Each has its own length, width and
    // meander; the short ones read as spurs between the main ridges.
    const RIBS = [
      { c: -0.55, lo: 0.47, hi: 0.86, w: 0.05, k: 1 },
      { c: -0.12, lo: 0.44, hi: 0.9, w: 0.042, k: 2 },
      { c: 0.42, lo: 0.53, hi: 0.83, w: 0.055, k: 3 },
      { c: -0.33, lo: 0.6, hi: 0.73, w: 0.028, k: 4 },
      { c: 0.16, lo: 0.66, hi: 0.79, w: 0.024, k: 5 },
      { c: 0.68, lo: 0.5, hi: 0.62, w: 0.03, k: 6 },
    ];
    const J = rng(7);
    const ph = [J() * 6, J() * 6, J() * 6];
    const noise = (x) => 0.025 * Math.sin(x * 0.31 + ph[0]) + 0.015 * Math.sin(x * 0.83 + ph[1]) + 0.01 * Math.sin(x * 1.9 + ph[2]);
    const hash = (x, y) => { let t = Math.imul(x * 374761393 + y * 668265263, 1274126177); t ^= t >>> 13; return ((t >>> 0) % 1000) / 1000; };
    for (let x = 0; x < W; x++) {
      const u = (x - peakX) / peakH;
      const p = profile(u);
      if (p <= 0) continue;
      const top = Math.round(horizon - peakH * p);
      const snowline = 0.44 + noise(x) - GLACIERS.reduce((a, [c, w]) => a + 0.2 * bump(u, c, w), 0);
      // Forest edge: a smooth, wandering line with the odd 1px tree tip.
      const tip = hash(x, 7) < 0.25 && hash(x - 1, 7) >= 0.25 ? 1 : 0;
      const treeline = 0.24 + 0.05 * Math.sin(x * 0.11 + ph[0]) + 0.025 * Math.sin(x * 0.29 + ph[1]) + tip / peakH;
      for (let y = Math.max(0, top); y < horizon + 4; y++) {
        const hgt = (horizon - y) / peakH; // 0 at the base, 1 at the summit
        const lit = u < 0.03 + (1 - hgt) * 0.12 + 0.025 * Math.sin(hgt * 23); // moonlight from the west
        const r = u / (1 - hgt + 0.15);
        // Ribs wander, swell and pinch, taper at both ends, and have ragged edges.
        const pxR = 1 / (peakH * (1 - hgt + 0.15)); // one pixel, in rib units
        const onRib = RIBS.some(({ c, lo, hi, w, k }) => {
          const t = (hgt - lo) / (hi - lo);
          if (t <= 0 || t >= 1) return false;
          const mid = c + 0.07 * Math.sin(t * 4.4 + k * 1.7) + 0.03 * Math.sin(t * 11 + k * 3.1);
          const taper = Math.pow(Math.sin(t * Math.PI), 0.8);
          const width = Math.max(w * taper * (0.75 + 0.3 * Math.sin(t * 8 + k * 2.3)), 0.55 * pxR * Math.min(1, taper * 3));
          const off = r - mid;
          // Soft wobble along each edge, plus the odd one-pixel notch.
          const side = off < 0 ? 0 : 1;
          const edge = pxR * (0.45 * Math.sin(y * 0.9 + k * 5 + side * 2) + (hash(k * 13 + side * 7, y) < 0.12 ? 0.8 : 0));
          return Math.abs(off) < width + edge;
        });
        let c;
        if (hgt > snowline && !onRib) c = lit ? P.w : P.g;
        else if (hgt > treeline) c = lit ? P.G : P.d; // exposed rock
        else c = hash(x, y) < 0.07 ? FOREST_SHADE : P.n; // forested lower slopes, lightly textured
        ground(x, y, c);
      }
    }

    // Foothills in front of the mountain's base
    const ridgeBack = (x) => Math.round(horizon - (Math.sin(x * 0.05) * 3 + Math.sin(x * 0.013 + 1) * 6 + 8));
    // Portland skyline layout (unit = height of the tallest tower), needed here
    // so the foothill lights can leave room around the White Stag sign.
    const U = Math.max(24, Math.round(peakH * 0.8));
    const cityBase = Math.round(H * 0.9) - 2;
    const cityX = W * 0.6 - peakH * 1.05; // offset left of the mountain
    const stagW = Math.max(3, Math.round(0.4 * U));
    const signCX = Math.round(cityX - 1.56 * U) + stagW / 2; // centre of the sign board

    // Foothills: a faint haze speckle toward the crest, and the warm lights of
    // distant houses, gathered loosely into neighborhoods. Fewer behind the
    // sign and stag so they stand clear; a few more toward the east (right).
    const HAZE = hex('#3c4563'); // a step lighter than the hills
    for (let x = 0; x < W; x++) {
      const top = ridgeBack(x);
      const hood = Math.sin(x * 0.11) + Math.sin(x * 0.037 + 1) > 0.6;
      const nearSign = Math.max(0, 1 - Math.max(0, Math.abs(x - signCX) - 13) / 10); // 1 behind the sign, fading over 10px
      const density = (1 - 0.85 * nearSign) * (1 + 0.8 * Math.max(0, (x / W - 0.55) / 0.45));
      for (let y = Math.max(0, top); y < H; y++) {
        const d = y - top;
        let c = P.d;
        if (d > 2 && hash(x * 3, y * 7) < (hood ? 0.07 : 0.022) * density) c = hash(y, x) < 0.65 ? P.o : P.y;
        else if (hash(x, y) < 0.42 - d * 0.04) c = HAZE;
        ground(x, y, c);
      }
    }

    // Back tree line: pines behind the city, in front of the foothills.
    const forestY = (x) => Math.round(H * 0.9 + Math.sin(x * 0.04) * 3 + Math.sin(x * 0.11) * 1.5);
    const midY = (x) => forestY(x) - 9 + Math.round(Math.sin(x * 0.07 + 2) * 2);
    for (let x = 0; x < W; x++) for (let y = midY(x); y < H; y++) ground(x, y, P.d);
    // Ragged Douglas firs: a 1–2px leader, then tiers of four rows that widen
    // and step back in (half-widths k, k+1, k+1, k+2, then k+1…), with lopsided
    // branches below the first tier. R is the tree's own seeded random.
    const tree = (x, base, th, col, R) => {
      const top = base - th, lead = 1 + Math.floor(R() * 2);
      for (let i = 0; i < th; i++) {
        const j = i - lead;
        const hw = j < 0 ? 0 : Math.floor(j / 4) + [0, 1, 1, 2][j % 4];
        let l = -hw, r = hw;
        if (j >= 4) { if (R() < 0.3) l -= 1; else if (R() < 0.15) l += 1; if (R() < 0.3) r += 1; else if (R() < 0.15) r -= 1; }
        for (let k = l; k <= r; k++) ground(x + k, top + i, col);
      }
    };
    const BT = rng(99);
    for (let x = 1; x < W; x += 2 + Math.floor(BT() * 3)) {
      const base = midY(x), th = 4 + Math.floor(BT() * 7);
      tree(x, base, th, P.d, rng(x * 31 + 7));
    }

    // Portland skyline. Unit = height of the tallest tower.
    const tower = (dx, w, h, color, top) => ({ x: Math.round(cityX + dx * U), w: Math.max(3, Math.round(w * U)), h: Math.round(h * U), color, top });
    const SKYLINE = [
      tower(-1.56, 0.4, 0.14, P.h, 'stag'), // White Stag building (sign drawn below)
      tower(-1.14, 0.24, 0.62, P.d, 'pacwest'), // PacWest Center
      tower(-0.92, 0.2, 0.74, P.G, 'fox'), // Fox Tower
      tower(-0.74, 0.18, 0.5, P.n),
      tower(-0.58, 0.2, 0.76, P.t), // Park Avenue West
      tower(-0.16, 0.22, 0.97, P.G, 'antenna'), // Wells Fargo Center
      tower(0.08, 0.24, 0.95, P.r, 'pink'), // Big Pink
      tower(0.34, 0.21, 0.62, P.g, 'broadway'), // 1000 Broadway
      tower(0.52, 0.2, 0.52, P.d),
      tower(0.7, 0.16, 0.42, P.n),
      tower(-0.42, 0.27, 0.8, P.h, 'koin'), // KOIN Tower (drawn last: it sits in front)
    ];
    // KOIN Tower: a wide brick base with stepped shoulders and ribbon windows,
    // a narrower shaft with punched windows and a gray cornice, then a steep
    // truncated metal pyramid with a small drum and antenna.
    const drawKoin = (b) => {
      const w = b.w % 2 ? b.w : b.w + 1;
      const top = cityBase - b.h;
      const roofH = Math.round(b.h * 0.18), upperH = Math.round(b.h * 0.32);
      const shaftTop = top + roofH, baseTop = shaftTop + upperH;
      const upIn = Math.round(w * 0.14), roofIn = Math.round(w * 0.21);
      const mid = (w - 1) / 2;
      for (let y = baseTop; y < cityBase + 4; y++) {
        const yy = y - baseTop;
        const cut = yy === 0 ? 2 : yy === 1 ? 1 : 0; // stepped shoulders
        for (let xx = cut; xx < w - cut; xx++) {
          let c = P.h;
          if (yy % 2 === 1 && xx > 0 && xx < w - 1) c = hash(b.x + xx, y) < 0.3 ? P.y : P.k; // ribbon windows
          if (xx === w - 1 - cut && c === P.h) c = P.d;
          ground(b.x + xx, y, c);
        }
      }
      for (let y = shaftTop; y < baseTop; y++) {
        const yy = y - shaftTop;
        for (let xx = upIn; xx < w - upIn; xx++) {
          let c = P.h;
          if (yy === 0) c = P.g; // cornice
          else if (yy % 2 === 0 && (xx - upIn) % 2 === 1 && xx < w - upIn - 1) c = hash(b.x + xx, y) < 0.35 ? P.y : P.k;
          if (xx === w - upIn - 1 && c === P.h) c = P.d;
          ground(b.x + xx, y, c);
        }
      }
      // Muted steel blue: reads against the gray mountain without glowing.
      const ROOF = { edge: hex('#6a8fd4'), lit: hex('#34508c'), shade: hex('#222d58') };
      const half0 = mid - roofIn;
      for (let yy = 0; yy < roofH; yy++) {
        const y = shaftTop - 1 - yy;
        const hw = Math.max(1, Math.round(half0 - (yy * (half0 - 1)) / Math.max(1, roofH - 1)));
        for (let k = -hw; k <= hw; k++) ground(b.x + mid + k, y, k === -hw ? ROOF.edge : k <= 0 ? ROOF.lit : ROOF.shade); // steel-blue roof
      }
      const tipY = shaftTop - roofH;
      ground(b.x + mid, tipY, ROOF.lit); // drum
      for (let i = 1; i <= Math.max(2, Math.round(U * 0.05)); i++) ground(b.x + mid, tipY - i, P.g); // antenna
    };

    // Wells Fargo Center: light stone piers between narrow dark window
    // columns (strong vertical stripes), a solid border framing each face,
    // and a broadcast antenna on the roof. West face lit, east face shaded.
    const WELLS_STONE = hex('#7d96ab'); // dusk-muted pale stone
    const drawWells = (b) => {
      const top = cityBase - b.h;
      const eastFrom = Math.round(b.w * 0.68); // corner between the two faces
      for (let xx = 0; xx < b.w; xx++) {
        const east = xx >= eastFrom;
        const pier = east ? P.G : WELLS_STONE, gap = east ? P.k : P.d;
        const lx = east ? xx - eastFrom : xx; // position within its face
        const fw = east ? b.w - eastFrom : eastFrom; // face width
        for (let yy = 0; yy < b.h + 4; yy++) {
          const y = top + yy;
          const border = yy <= 1 || lx === 0 || lx === fw - 1;
          let c = border ? pier : lx % 2 === 1 ? pier : gap;
          if (c === gap && yy > 2 && hash(b.x + xx, y) < 0.12) c = P.y; // a few lit windows
          ground(b.x + xx, y, c);
        }
      }
    };

    const beacons = [];
    // 1000 Broadway ("the Ban Roll-On building"): a pale stone grid with
    // copper-tinted glass, a deep copper-glass slot up the middle, two
    // wedding-cake setbacks near the top, a red granite base, and a rose drum
    // capped by a white dome.
    const drawBroadway = (b) => {
      const top = cityBase - b.h, w = b.w, mid = (w - 1) / 2;
      const tier1 = Math.round(b.h * 0.2), tier2 = Math.round(b.h * 0.42), base = Math.round(b.h * 0.86);
      for (let yy = 0; yy < b.h + 4; yy++) {
        const inset = yy < tier1 ? 2 : yy < tier2 ? 1 : 0;
        const y = top + yy;
        for (let xx = inset; xx < w - inset; xx++) {
          const x = b.x + xx, east = xx >= w - 1 - inset;
          let c;
          if (Math.abs(xx - mid) < 1) c = hash(x, y) < 0.12 ? P.o : P.h; // the copper glass slot
          else if (yy === tier1 || yy === tier2) c = east ? P.G : P.w; // setback ledges
          else if (yy >= base) c = xx % 2 === 1 && yy % 2 === 0 ? P.k : P.h; // granite base
          else if (xx % 2 === (inset % 2 ? 0 : 1) && yy % 2 === 1) c = hash(x, y) < 0.22 ? P.y : hash(y, x) < 0.3 ? P.o : P.h; // copper windows, some lit
          else c = east ? P.G : P.g; // stone grid, east face in shade
          ground(x, y, c);
        }
      }
      // Rose drum and white dome on the top tier
      const dw = Math.max(3, w - 6), dx0 = b.x + Math.round((w - dw) / 2);
      for (let yy = 1; yy <= 2; yy++) for (let k = 0; k < dw; k++) ground(dx0 + k, top - yy, k === dw - 1 ? P.h : P.r);
      const rr = dw / 2, cx = dx0 + rr - 0.5;
      const inDome = (k, yy) => yy >= 0 && k >= 0 && k < dw && (k - (rr - 0.5)) ** 2 + (yy + 0.5) ** 2 <= rr * rr;
      for (let yy = -1; yy <= Math.ceil(rr); yy++)
        for (let k = -1; k <= dw; k++) {
          if (inDome(k, yy)) ground(dx0 + k, top - 3 - yy, dx0 + k > cx ? P.g : P.w);
          else if (yy >= 0 && (inDome(k - 1, yy) || inDome(k + 1, yy) || inDome(k, yy - 1))) ground(dx0 + k, top - 3 - yy, P.d); // rim, so it reads against Mt. Hood's snow
        }
    };

    // Big Pink (US Bancorp Tower): a rose slab. The lower floors are ribbon
    // windows in rose stone, in bays between stone piers; the top is an
    // all-glass curtain wall whose lower edge steps down across each face
    // like a staircase, with a glass strip running further down the far
    // corner. West face lit, east face in shade.
    const drawPink = (b) => {
      const top = cityBase - b.h, w = b.w, ew = Math.round(w * 0.62); // west face width
      // How far down (fraction of height) the glass reaches, column by column
      const glassTo = (xx) => {
        if (xx < ew) { const f = xx / ew; return f < 0.4 ? 0.26 : f < 0.72 ? 0.36 : 0.46; }
        return xx >= w - 2 ? 0.62 : 0.46;
      };
      for (let xx = 0; xx < w; xx++) {
        const east = xx >= ew, x = b.x + xx;
        const GLASS = east ? P.h : P.r, SHINE = east ? P.r : P.o, STONE = east ? P.d : P.h; // east face: darker rose, not the dusk purple
        const bayX = east ? xx - ew : xx;
        for (let yy = 0; yy < b.h + 4; yy++) {
          const y = top + yy;
          let c;
          if (yy < b.h * glassTo(xx)) c = hash(x, y) < 0.14 ? SHINE : GLASS; // curtain wall
          else if (bayX % 4 === 0 && bayX > 0) c = STONE; // piers between bays
          else if (yy % 2 === 1) c = hash(x, y) < 0.12 ? (east ? P.o : P.y) : GLASS; // ribbon windows, a few lit
          else c = STONE; // rose stone spandrels
          if (xx === ew - 1 && yy >= b.h * glassTo(xx)) c = P.r; // the lit corner
          ground(x, y, c);
        }
      }
      // Rooftop gear at the east corner, and the beacon
      ground(b.x + w - 2, top - 1, P.g);
      ground(b.x + w - 3, top - 1, P.G);
      beacons.push([b.x + Math.floor(ew / 2), top - 1]);
    };

    // PacWest Center: continuous horizontal bands, silver aluminum alternating
    // with dark ribbon glass, wrapping round its rounded corners. The corners
    // are shaded like a curve: catching the light on the west, dark on the east.
    const drawPacwest = (b) => {
      const top = cityBase - b.h, w = b.w;
      for (let yy = 0; yy < b.h + 4; yy++) {
        const band = yy % 3 === 0; // one row of aluminum, two of glass
        for (let xx = 0; xx < w; xx++) {
          if (yy < 2 && (xx < 2 - yy || xx > w - 3 + yy)) continue; // rounded top corners
          const x = b.x + xx, y = top + yy;
          const edge = xx === 0 ? 'w' : xx === 1 ? 'W' : xx === w - 1 ? 'e' : xx === w - 2 ? 'E' : xx > w * 0.62 ? 'east' : '';
          let c;
          if (band) c = { w: P.g, W: P.w, e: P.d, E: P.G, east: P.G }[edge] || P.g; // aluminum, catching the light on the west corner
          else c = { w: P.n, W: P.G, e: P.k, E: P.k }[edge] || (hash(x, y) < 0.16 ? P.y : edge === 'east' ? P.k : P.d); // glass, a few lit
          ground(x, y, c);
        }
      }
    };

    let stagAt = null;
    for (const b of SKYLINE) {
      if (b.top === 'pacwest') { drawPacwest(b); continue; }
      if (b.top === 'pink') { drawPink(b); continue; }
      if (b.top === 'koin') { drawKoin(b); continue; }
      if (b.top === 'broadway') { drawBroadway(b); continue; }
      if (b.top === 'antenna') {
        drawWells(b);
        const top = cityBase - b.h, cx = b.x + Math.floor((b.w - 1) / 2);
        const ah = Math.round(U * 0.14);
        for (let i = 1; i <= ah; i++) ground(cx, top - i, P.g);
        beacons.push([cx, top - ah - 1]);
        continue;
      }
      const top = cityBase - b.h;
      const mid = (b.w - 1) / 2;
      const roof = b.top === 'barrel' ? Math.ceil(b.w / 2)
        : b.top === 'fox' ? Math.round(U * 0.12) : 0;
      for (let xx = 0; xx < b.w; xx++) {
        for (let yy = 0; yy < b.h + 4; yy++) {
          const x = b.x + xx, y = top + yy;
          let c = b.color;
          let inset = 0;
          if (b.top === 'fox' && yy < Math.round(roof * (1 - xx / (b.w - 1)) ** 2)) continue;
          if (b.top === 'barrel' && yy < roof && (xx - mid) ** 2 + (roof - yy) ** 2 > (b.w / 2) ** 2) continue;
          // Lit windows on the body
          const body = c === b.color && yy > roof + 1 && xx > inset && xx < b.w - 1 - inset;
          if (body && xx % 2 === 1 && yy % 3 === 1) c = hash(x, y) < 0.32 ? (hash(y, x) < 0.85 ? P.y : P.w) : P.k;
          if (xx === b.w - 1 - inset && c === b.color) c = b.color === P.d || b.color === P.n ? P.k : P.d; // shaded east edge
          ground(x, y, c);
        }
      }
      const cx = b.x + Math.floor(mid);
      if (b.top === 'antenna') {
        const ah = Math.round(U * 0.14);
        for (let i = 1; i <= ah; i++) ground(cx, top - i, P.g);
        beacons.push([cx, top - ah - 1]);
      }
      if (b.top === 'stag') stagAt = [cx, top];
    }

    // Oregon Convention Center (east bank), in two tiers like the real drum: a thin
    // beige upper tier right under the spires, set back from the edges, and a wider
    // lower tier with a pale roof ledge, a stone band, and tall lit windows between
    // stone piers, running down behind the front trees. Each of the two spires is a
    // wide green-glass pyramid on the upper tier, a narrow lattice tower with a
    // setback, a small cap and a needle.
    const occX = Math.round(cityX + 0.9 * U), occW = Math.round(0.58 * U);
    const occH = Math.max(7, Math.round(0.15 * U));
    const occTop = cityBase - 1 - occH; // sunk into the trees so the base reads as grounded
    const CORNICE = hex('#ddd6c8'), BEIGE_LT = hex('#c8b190'), BEIGE = hex('#a8916f'); // dusk-lit stone (not in the palette)
    const LIT = hex('#cf9a52'), LIT_TOP = hex('#a8683c'); // lamplight, a few steps darker than the palette's yellow
    const inset = Math.max(2, Math.round(occW * 0.07)); // the upper tier is set back from the drum's edge
    const upper = 3; // rows in the upper tier (roof edge + beige band)
    for (let xx = 0; xx < occW; xx++) {
      // slight curve to the roofline: the hall bulges toward the viewer
      const sag = Math.round(1.5 * Math.cos((Math.PI * (xx - occW / 2)) / occW));
      const inUpper = xx >= inset && xx < occW - inset;
      for (let y = occTop - sag; y < cityBase + 4; y++) {
        const yy = y - (occTop - sag);
        let c;
        if (yy < upper) {
          if (!inUpper) continue;                    // the hills show beside the setback
          c = yy === 0 ? CORNICE : BEIGE_LT;
        } else {
          const ly = yy - upper;                     // row within the lower tier
          if (ly === 0) c = CORNICE;                 // the outer roof's pale edge
          else if (ly === 1 || (xx - 1) % 4 === 0) c = BEIGE; // stone band over the windows, and the piers
          else c = ly === 2 ? LIT_TOP : LIT;         // 3-px windows, lit from inside
        }
        ground(occX + xx, y, c);
      }
    }
    for (const f of [0.2, 0.78]) {
      const roofY = occTop - 1;
      const pyrH = Math.max(4, Math.round(U * 0.09)); // wide pyramid
      const towH = Math.max(7, Math.round(U * 0.21)); // lattice tower
      const tw = Math.max(2, Math.round(U * 0.04)); // tower half-width
      const needle = Math.max(3, Math.round(U * 0.1));
      // Pyramid: glowing edges, west face catching light, lattice texture. Its top is
      // as wide as the tower's base, so the tower sits flush with no sky showing between.
      const pyrW = Math.max(tw + 2, Math.round(pyrH * 1.15));
      // Keep each pyramid's base on the upper tier, never hanging past its ends.
      const sx = Math.min(occX + occW - inset - 1 - pyrW, Math.max(occX + inset + pyrW, occX + Math.round(occW * f)));
      for (let yy = 0; yy < pyrH; yy++) {
        const hw = Math.round(tw + ((yy + 1) / pyrH) * (pyrW - tw));
        for (let k = -hw; k <= hw; k++) {
          let c;
          if (Math.abs(k) === hw || yy === 0) c = k < 0 ? P.e : P.t; // west edges catch the last light
          else if (k < 0) c = (k + yy) % 3 === 0 ? P.d : P.t;
          else c = (k - yy) % 3 === 0 ? P.t : P.d;
          ground(sx + k, roofY - pyrH + 1 + yy, c);
        }
      }
      // Tower rising from the pyramid's apex, with a setback about 60% up
      const towBase = roofY - pyrH;
      for (let yy = 0; yy < towH; yy++) {
        const hw = yy < towH * 0.4 ? tw - 1 : tw;
        const y = towBase - towH + 1 + yy;
        for (let k = -hw; k <= hw; k++) {
          const c = k === -hw ? P.e : k === hw ? P.d : y % 2 ? P.t : P.d;
          ground(sx + k, y, c);
        }
      }
      // Small pyramid cap and needle
      const capY = towBase - towH;
      for (let i = 0; i < tw; i++) for (let k = -(tw - 1 - i); k <= tw - 1 - i; k++) ground(sx + k, capY - i, P.e);
      // Light steel, so the needle still shows where it crosses the mountain's grey slope.
      for (let i = 0; i < needle; i++) ground(sx, capY - tw - i, P.g);
    }

    // The White Stag sign, PDX edition: an Oregon-shaped board lined with
    // bulbs, red neon letters, and the white stag leaping off the top-right.
    if (stagAt) {
      const bw = 22, bh = 16; // about Oregon's 1.4:1 proportions
      const sx = Math.round(stagAt[0] - bw / 2), legs = 3;
      const by = stagAt[1] - legs - bh; // board top
      // Oregon, simplified: the Columbia River dips the northern border
      // between Astoria and Umatilla; the coast bulges out at Cape Blanco;
      // the Snake River bows inward along the upper east side; the southern
      // border is straight.
      const top = (xx) => { const f = xx / (bw - 1); return f < 0.6 ? Math.round(2.6 * Math.sin((Math.PI * f) / 0.6)) : 0; };
      const left = (yy) => (yy >= 10 && yy <= 12 ? 0 : 1);
      const right = (yy) => bw - 1 - (yy >= 2 && yy <= 8 ? Math.round(2 * Math.sin((Math.PI * (yy - 1)) / 8)) : 0) - (yy > 8 ? 1 : 0);
      const inside = (xx, yy) => yy < bh && xx >= left(yy) && xx <= right(yy) && yy >= top(xx);
      const OR_X = 7, OR_W = 8; // where the OR crosses the bottom edge
      const gap = (xx, yy) => yy === bh - 1 && xx >= OR_X - 1 && xx <= OR_X + OR_W; // no bulbs around it
      for (let yy = 0; yy < bh; yy++) {
        for (let xx = 0; xx < bw; xx++) {
          if (!inside(xx, yy)) continue;
          const edge = !inside(xx - 1, yy) || !inside(xx + 1, yy) || !inside(xx, yy - 1) || !inside(xx, yy + 1);
          ground(sx + xx, by + yy, edge && !gap(xx, yy) ? ((xx + yy) % 2 ? P.y : P.o) : P.k);
        }
      }
      // Red neon: PDX, and a smaller OR straddling the bottom edge (the
      // outline runs through its middle row), like OREGON on the real one.
      const GLYPHS = {
        P: ['###.', '#..#', '#..#', '###.', '#...', '#...'],
        D: ['###.', '#..#', '#..#', '#..#', '#..#', '###.'],
        X: ['#...#', '.#.#.', '..#..', '..#..', '.#.#.', '#...#'],
        O: ['.##.', '#..#', '#..#', '#..#', '.##.'],
        R: ['###', '#.#', '##.', '#.#', '#.#'],
      };
      const word = (text, x0, y0, gap) => {
        const out = [];
        let x = x0;
        for (const ch of text) {
          GLYPHS[ch].forEach((row, yy) => [...row].forEach((px, xx) => { if (px === '#') out.push([x + xx, y0 + yy]); }));
          x += GLYPHS[ch][0].length + gap;
        }
        return out;
      };
      const pdx = word('PDX', 3, 5, 1); // white, centered between the top edge's dip and the OR
      const or = word('OR', OR_X, bh - 3, 1); // red
      for (const [xx, yy] of pdx) ground(sx + xx, by + yy, P.w);
      for (const [xx, yy] of or) ground(sx + xx, by + yy, P.r);
      // The bulbs, in order around the outline (by angle from the middle),
      // so the overlay can chase lights around them.
      const bulbs = [];
      for (let yy = 0; yy < bh; yy++)
        for (let xx = 0; xx < bw; xx++)
          if (inside(xx, yy) && !gap(xx, yy) && (!inside(xx - 1, yy) || !inside(xx + 1, yy) || !inside(xx, yy - 1) || !inside(xx, yy + 1))) bulbs.push([xx, yy]);
      bulbs.sort((a, b) => Math.atan2(a[1] - bh / 2, a[0] - bw / 2) - Math.atan2(b[1] - bh / 2, b[0] - bw / 2));
      wallFx.sign = { x: sx / W, y: by / H, w: bw, h: bh, nh: Math.max(...or.map(([, y]) => y)) + 1, px: 1 / W, py: 1 / H, bulbs, pdx, or };
      // Steel legs down to the roof
      for (let i = 0; i < legs; i++) for (const lx of [4, bw - 6]) ground(sx + lx, by + bh + i, P.G);
      // The stag, leaping up and to the right off the board's top-right corner:
      // a small rack, front legs tucked, hind legs kicked back over the board.
      // w = white, s = shaded belly.
      const STAG = [
        '.......w.w.',
        '.......www.',
        '........w..',
        '.......www.',
        '.......wwww',
        '......ww...',
        '..w.www....',
        '..wwwww....',
        '.wwsswww...',
        'ww....w.w..',
        'w.....w..w.',
      ];
      // Drawn on its own layer (see wallFx) so it can jump when clicked.
      // It sits a row clear of the white PDX.
      const stX = bw - 11, stY = 4 - STAG.length; // the stag's top-left, in board coordinates
      // Which cells of the stag's layer (1px padding included) sit over the
      // board's black face (not its bulbs), where the PDX glow could reach.
      const face = (bx, byy) => inside(bx, byy) && inside(bx - 1, byy) && inside(bx + 1, byy) && inside(bx, byy - 1) && inside(bx, byy + 1);
      const overBoard = (xx, yy) => face(stX + xx - 1, stY + yy - 1);
      wallFx.stag = { rows: STAG, x: (sx + stX) / W, y: (by + stY) / H, px: 1 / W, py: 1 / H, overBoard };
    }

    beaconLights = beacons.map(([x, y]) => [x, y, css(P.r), css(at(x, y))]);

    // Foreground forest silhouette
    for (let x = 0; x < W; x++) for (let y = forestY(x); y < H; y++) ground(x, y, P.k);
    const T = rng(42);
    for (let x = 2; x < W; x += 2 + Math.floor(T() * 4)) {
      const base = forestY(x);
      let th = 6 + Math.floor(T() * 10);
      tree(x, base, th, P.k, rng(x * 17 + 3));
    }

    // Stars hidden behind terrain don't twinkle.
    twinkle = twinkle.filter(([x, y]) => !terrain[y * W + x]);

    ctx.putImageData(im, 0, 0);
    sky = { W, H, terrain, horizon };
    layoutWallFx();
  }

  // ---------- Shooting stars ----------
  // Now and then (30–60 s apart, at random, so it never feels like a timer) a
  // short, fast meteor streaks across the sky. It's drawn on its own canvas at
  // wallpaper resolution, so it's made of the same chunky pixels, and it passes
  // behind anything on the ground (the wallpaper's terrain mask).
  // ?meteors on the URL fires one every few seconds, for testing.
  let sky = null;
  const METEOR = { trail: 'wwggGd', len: 9, speed: 190 }; // palette colors head to tail; pixels; pixels per second
  function shootingStar(done) {
    let cv = $('#meteors');
    if (!cv) { cv = h('canvas', { id: 'meteors', 'aria-hidden': 'true' }); $('#wallpaper').after(cv); }
    const { W, H, terrain, horizon } = sky;
    cv.width = W; cv.height = H;
    const g = cv.getContext('2d'), P = Sprites.PAL, { trail, len, speed } = METEOR;
    const dir = Math.random() < 0.5 ? -1 : 1;
    const slope = Math.random() < 0.5 ? 0.34 : 0.25; // shallow, so the pixel steps stay even
    const dist = Math.round(W * (0.18 + Math.random() * 0.17));
    const x0 = Math.round(dir > 0 ? W * (0.05 + Math.random() * 0.6) : W * (0.35 + Math.random() * 0.6));
    const y0 = Math.round(horizon * (0.04 + Math.random() * 0.36));
    // Meteors burn up in our own atmosphere: in front of the moon, behind the mountains.
    const hidden = (x, y) => x < 0 || y < 0 || x >= W || y >= H || terrain[y * W + x];
    let t0 = null;
    const frame = (now) => {
      t0 ??= now;
      const s = ((now - t0) / 1000) * speed;            // head's distance along the path, in pixels
      const fade = Math.max(0, (s / dist - 0.7) / 0.3); // it burns out over the last 30%
      const shift = Math.floor(fade * trail.length);
      g.clearRect(0, 0, W, H);
      for (let k = 0; k <= len && s - k >= 0; k++) {
        const ci = Math.floor((k / len) * trail.length) + shift;
        if (ci >= trail.length) break;
        const x = Math.round(x0 + dir * (s - k)), y = Math.round(y0 + slope * (s - k));
        if (!hidden(x, y)) { g.fillStyle = P[trail[ci]]; g.fillRect(x, y, 1, 1); }
      }
      if (s < dist) requestAnimationFrame(frame);
      else { g.clearRect(0, 0, W, H); done(); }
    };
    requestAnimationFrame(frame);
  }
  function startMeteors() {
    if (reduced()) return;
    const demo = /[?&]meteors\b/.test(location.search);
    const later = () => setTimeout(fire, demo ? 1500 + Math.random() * 2500 : 30000 + Math.random() * 30000);
    const fire = () => (document.hidden || !sky ? later() : shootingStar(later));
    later();
  }

  let beaconOn = true;
  function startTwinkle() {
    if (reduced()) return;
    const cv = $('#wallpaper');
    const ctx = cv.getContext('2d');
    setInterval(() => {
      beaconOn = !beaconOn;
      for (const [x, y, red, sky] of beaconLights) { ctx.fillStyle = beaconOn ? red : sky; ctx.fillRect(x, y, 1, 1); }
      for (const [x, y, star, sky] of twinkle) {
        const r = Math.random();
        if (r < 0.15) ctx.fillStyle = sky;
        else if (r < 0.3) ctx.fillStyle = star;
        else continue;
        ctx.fillRect(x, y, 1, 1);
      }
    }, 600);
  }

  // ---------- Start ----------
  function start() {
    buildMenubar();
    buildDock();
    buildDesktop();
    drawWallpaper();
    startTwinkle();
    startSignFx();
    startMeteors();
    let t;
    addEventListener('resize', () => { clearTimeout(t); t = setTimeout(drawWallpaper, 150); });

    document.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape' || !activeId) return;
      if (document.querySelector('.modal-overlay') || !$('#boot').hidden) return;
      if (e.target.closest('input, textarea') || wins[activeId]?.def.keepOnEsc) return;
      close(activeId);
    });

    const params = new URLSearchParams(location.search);
    const hashApp = ({ dinorun: 'blaster' })[location.hash.slice(1)] || location.hash.slice(1); // old link
    const backAsDan = location.hash === '#dan';
    if (backAsDan) {
      welcomeDan();
    } else if (apps[hashApp] && !apps[hashApp].secret) {
      $('#boot').hidden = true;
      openedBy = 'link'; // a shared link like danosaur.com/#resume (or /work)
      open(hashApp);
      openedBy = 'click';
    } else if (params.get('boot') === '0' || session.get('danos.booted')) {
      $('#boot').hidden = true;
      openDefaults();
    } else {
      boot();
    }
    // Still logged in as Dan from earlier in this visit (after a reload, say)?
    if (!backAsDan && session.get('danos.as') === 'dan') checkDan().then((ok) => setDan(ok));
  }

  return {
    h, brand, socials, register, open, close, focus, dialog, pixelPortrait, isMobile, store, state, start, restart: boot,
    get dan() { return dan; },
    get activeId() { return activeId; },
    get wins() { return wins; },
    get apps() { return apps; },
    get order() { return order; },
  };
})();
