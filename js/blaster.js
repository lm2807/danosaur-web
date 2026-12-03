// Ticket Blaster: fly the DanOSaur's ship and blast IT issues before they get
// past you. They come faster and faster; your score is how long you last.
// ↑/↓ (or W/S) to fly, Space to fire. On touch: hold and drag to fly and fire.
DanOS.register({
  id: 'blaster', title: 'Ticket Blaster', deskLabel: 'Ticket Blaster', icon: 'ship', accent: 'var(--b)', desktop: 3,
  w: 680, h: 470, fx: 0.4, fy: 0.5, minW: 320,
  render(body, w) {
    const { h } = DanOS;
    body.classList.add('blaster');
    const W = 240, H = 135, TOP = 12; // TOP: the HUD strip
    const cv = h('canvas', { class: 'px', width: W, height: H, tabindex: '0', 'aria-label': 'Ticket Blaster game. Arrow keys to fly, space to fire.' });
    body.append(cv, h('p', { class: 'muted small center' }, '↑ ↓ to fly · Space to fire · Touch: hold and drag'));
    const ctx = cv.getContext('2d');
    const P = Sprites.PAL;
    const ships = [Sprites.canvas('ship'), Sprites.canvas('shipB')];
    const SX = 8, SW = ships[0].width, SH = ships[0].height;
    const KINDS = [
      { s: Sprites.canvas('printer'), label: 'PRINTER', hp: 2 },
      { s: Sprites.canvas('fire'), label: 'P1 OUTAGE', hp: 1, wobble: 1 },
      { s: Sprites.canvas('rack'), label: 'LEGACY', hp: 3 },
      { s: Sprites.canvas('mail'), label: 'PHISHING', hp: 1, wobble: 1.6 },
    ];
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    const mmss = (s) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

    let best = +(DanOS.store.get('danos.blaster.best') || 0);
    const keys = {};
    let pointer = null; // finger/mouse y (canvas px) while held down
    let st;
    const reset = (mode) => {
      st = { mode, y: (H + TOP - SH) / 2, t: 0, frame: 0, shots: [], foes: [], booms: [], next: 50, cool: 0, shields: 3, hurt: 0, closed: 0, msg: null };
    };
    reset('ready');
    const start = () => { if (st.mode !== 'run') reset('run'); };

    const stars = Array.from({ length: 60 }, () => ({ x: Math.random() * W, y: TOP + Math.random() * (H - TOP), z: Math.random() < 0.3 ? 0.6 : 0.2 }));

    // ---------- Input ----------
    const KEYMAP = { ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', Space: 'fire' };
    const onKey = (e) => {
      if (DanOS.activeId !== 'blaster') return;
      const k = KEYMAP[e.code];
      if (!k) return;
      e.preventDefault();
      const down = e.type === 'keydown';
      if (down && k === 'fire' && st.mode !== 'run' && !e.repeat) start();
      keys[k] = down;
    };
    const clearKeys = () => { for (const k in keys) keys[k] = false; pointer = null; };
    document.addEventListener('keydown', onKey);
    document.addEventListener('keyup', onKey);
    addEventListener('blur', clearKeys);
    const toY = (e) => { const r = cv.getBoundingClientRect(); return ((e.clientY - r.top) / r.height) * H; };
    cv.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      cv.focus();
      if (st.mode !== 'run') { start(); return; }
      cv.setPointerCapture(e.pointerId);
      pointer = toY(e);
    });
    cv.addEventListener('pointermove', (e) => { if (pointer != null) pointer = toY(e); });
    for (const ev of ['pointerup', 'pointercancel']) cv.addEventListener(ev, () => { pointer = null; });

    // ---------- Loop ----------
    // It only runs while this is the front window and the tab is visible. In
    // the background the loop stops entirely, and a game in progress pauses.
    let last = performance.now();
    let raf = 0;
    const live = () => w.el.classList.contains('active') && !document.hidden;
    const loop = (now) => {
      if (!live()) { raf = 0; clearKeys(); draw(); if (st.mode === 'run') drawPaused(); return; }
      const dt = Math.min(2, (now - last) / 16.67);
      last = now;
      update(dt);
      draw();
      raf = requestAnimationFrame(loop);
    };
    const wake = () => { if (!raf && live()) { last = performance.now(); raf = requestAnimationFrame(loop); } };
    raf = requestAnimationFrame(loop);
    const watch = new MutationObserver(wake); // the window manager toggles .active on focus
    watch.observe(w.el, { attributes: true, attributeFilter: ['class'] });
    document.addEventListener('visibilitychange', wake);
    w.cleanup.push(() => {
      cancelAnimationFrame(raf);
      watch.disconnect();
      document.removeEventListener('visibilitychange', wake);
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('keyup', onKey);
      removeEventListener('blur', clearKeys);
    });

    const boom = (x, y, n = 10) => {
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2, v = 0.4 + Math.random() * 1.4;
        st.booms.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 18 + Math.random() * 14 });
      }
    };
    const hitShip = (why) => {
      st.shields -= 1;
      st.hurt = 70;
      st.msg = { text: why, life: 70 };
      boom(SX + SW / 2, st.y + SH / 2, 8);
      if (st.shields <= 0) {
        st.mode = 'over';
        const score = Math.floor(st.t);
        if (score > best) { best = score; DanOS.store.set('danos.blaster.best', String(best)); }
      }
    };

    function update(dt) {
      for (const s of stars) { s.x -= s.z * dt * (st.mode === 'run' ? 1 : 0.4); if (s.x < 0) { s.x += W; s.y = TOP + Math.random() * (H - TOP); } }
      for (const b of st.booms) { b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt; }
      st.booms = st.booms.filter((b) => b.life > 0);
      if (st.msg && (st.msg.life -= dt) <= 0) st.msg = null;
      if (st.mode !== 'run') return;
      st.t += dt / 60;
      st.frame += dt;
      st.hurt = Math.max(0, st.hurt - dt);

      // Fly
      const sp = 1.7 * dt;
      if (keys.up) st.y -= sp;
      if (keys.down) st.y += sp;
      if (pointer != null) st.y += clamp(pointer - (st.y + SH / 2), -sp * 1.4, sp * 1.4);
      st.y = clamp(st.y, TOP + 1, H - SH - 1);

      // Fire
      st.cool -= dt;
      if ((keys.fire || pointer != null) && st.cool <= 0) {
        st.shots.push({ x: SX + SW, y: Math.round(st.y + SH / 2) });
        st.cool = 9;
      }
      for (const s of st.shots) s.x += 4.2 * dt;
      st.shots = st.shots.filter((s) => s.x < W && !s.dead);

      // Spawn: more, faster issues as uptime grows
      st.next -= dt;
      if (st.next <= 0) {
        const k = KINDS[Math.floor(Math.random() * KINDS.length)];
        const y = TOP + 10 + Math.random() * (H - TOP - 12 - k.s.height);
        st.foes.push({ ...k, x: W + 2, y, base: y, hp: k.hp, flash: 0, phase: Math.random() * 6, speed: 0.45 + Math.random() * 0.35 + st.t * 0.011 });
        st.next = Math.max(13, 72 - st.t * 1.1) * (0.6 + Math.random() * 0.8);
      }
      for (const f of st.foes) {
        f.x -= f.speed * dt;
        if (f.wobble) f.y = clamp(f.base + Math.sin(f.x * 0.05 + f.phase) * 8 * f.wobble, TOP + 10, H - f.s.height - 1);
        f.flash = Math.max(0, f.flash - dt);
      }

      // Shots vs issues
      for (const s of st.shots) {
        for (const f of st.foes) {
          if (f.dead || s.x + 3 < f.x || s.x > f.x + f.s.width || s.y < f.y || s.y > f.y + f.s.height) continue;
          s.dead = true;
          f.hp -= 1;
          f.flash = 6;
          if (f.hp <= 0) { f.dead = true; st.closed += 1; boom(f.x + f.s.width / 2, f.y + f.s.height / 2); }
          break;
        }
      }
      // Issues vs ship, and issues that slip past
      for (const f of st.foes) {
        if (f.dead) continue;
        const touching = f.x < SX + SW - 2 && f.x + f.s.width > SX + 2 && f.y < st.y + SH - 2 && f.y + f.s.height > st.y + 2;
        if (touching && !st.hurt) { f.dead = true; boom(f.x + f.s.width / 2, f.y + f.s.height / 2); hitShip('DIRECT HIT!'); }
        else if (f.x + f.s.width < 0) { f.dead = true; hitShip(`${f.label} ESCALATED!`); }
        if (st.mode !== 'run') break;
      }
      st.foes = st.foes.filter((f) => !f.dead);
    }

    function text(s, x, y, color = P.w, align = 'left') {
      ctx.font = '8px Silkscreen, monospace';
      ctx.textAlign = align;
      ctx.textBaseline = 'top';
      ctx.fillStyle = color;
      ctx.fillText(s, x, y);
    }

    function drawPaused() {
      ctx.fillStyle = 'rgba(26,28,44,0.7)';
      ctx.fillRect(0, TOP, W, H - TOP);
      text('PAUSED', W / 2, 56, P.y, 'center');
      text('CLICK TO RESUME', W / 2, 72, P.g, 'center');
    }

    function draw() {
      ctx.fillStyle = P.k;
      ctx.fillRect(0, 0, W, H);
      for (const s of stars) { ctx.fillStyle = s.z > 0.5 ? P.g : P.G; ctx.fillRect(Math.floor(s.x), Math.floor(s.y), 1, 1); }

      for (const f of st.foes) {
        ctx.drawImage(f.s, Math.floor(f.x), Math.floor(f.y));
        if (f.flash) { ctx.globalAlpha = 0.6; ctx.fillStyle = P.w; ctx.fillRect(Math.floor(f.x), Math.floor(f.y), f.s.width, f.s.height); ctx.globalAlpha = 1; }
        text(f.label, Math.floor(f.x + f.s.width / 2), Math.floor(f.y) - 8, f.flash ? P.w : P.y, 'center');
      }
      ctx.fillStyle = P.y;
      for (const s of st.shots) ctx.fillRect(Math.floor(s.x), s.y, 4, 1);
      for (const b of st.booms) { ctx.fillStyle = b.life > 16 ? P.y : b.life > 8 ? P.o : P.r; ctx.fillRect(Math.floor(b.x), Math.floor(b.y), 1, 1); }
      if (st.mode !== 'over' && !(st.hurt && Math.floor(st.hurt / 4) % 2)) {
        ctx.drawImage(ships[Math.floor(performance.now() / 120) % 2], SX, Math.floor(st.y));
      }

      // HUD
      ctx.fillStyle = P.d;
      ctx.fillRect(0, 0, W, TOP - 1);
      text(`UPTIME ${mmss(st.t)}`, 4, 2);
      text('SLA', 92, 2, P.g);
      for (let i = 0; i < 3; i++) { ctx.fillStyle = i < st.shields ? P.l : P.G; ctx.fillRect(110 + i * 6, 3, 4, 5); }
      text(`BEST ${mmss(best)}`, W - 4, 2, P.g, 'right');

      if (st.msg && st.mode === 'run') text(st.msg.text, W / 2, TOP + 4, P.r, 'center');
      if (st.mode === 'ready') {
        text('TICKET BLASTER', W / 2, 44, P.y, 'center');
        text('CLOSE IT ISSUES BEFORE THEY ESCALATE', W / 2, 60, P.w, 'center');
        text('PRESS SPACE OR TAP TO LAUNCH', W / 2, 76, P.g, 'center');
      }
      if (st.mode === 'over') {
        text('SLA BREACHED!', W / 2, 40, P.r, 'center');
        text(`YOU LASTED ${mmss(st.t)} · ${st.closed} TICKETS CLOSED`, W / 2, 56, P.w, 'center');
        text('SPACE / TAP TO TRY AGAIN', W / 2, 72, P.g, 'center');
      }
    }
    setTimeout(() => cv.focus(), 50);
  },
});
