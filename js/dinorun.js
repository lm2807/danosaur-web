// Dino Run: jump over the IT hazards. Space / ↑ / click / tap to jump.
DanOS.register({
  id: 'dinorun', title: 'Dino Run', deskLabel: 'Dino Run', icon: 'dino', accent: 'var(--e)', desktop: 3,
  w: 680, h: 320, fx: 0.4, fy: 0.55, minW: 320,
  render(body, w) {
    const { h } = DanOS;
    body.classList.add('dinorun');
    const W = 240, H = 90, GROUND = 78;
    const cv = h('canvas', { class: 'px', width: W, height: H, tabindex: '0', 'aria-label': 'Dino Run game. Press space to jump.' });
    body.append(cv, h('p', { class: 'muted small center' }, 'Space / ↑ / tap to jump. Dodge the IT hazards.'));
    const ctx = cv.getContext('2d');
    const P = Sprites.PAL;
    const spr = { a: Sprites.canvas('dino'), b: Sprites.canvas('dinoB') };
    const kinds = [
      { s: Sprites.canvas('printer'), label: 'PRINTER' },
      { s: Sprites.canvas('fire'), label: 'P1 OUTAGE' },
      { s: Sprites.canvas('rack'), label: 'LEGACY' },
    ];
    let best = +(DanOS.store.get('danos.dino.best') || 0);
    let st;
    const reset = () => {
      st = { mode: st ? 'run' : 'ready', y: 0, vy: 0, obs: [], speed: 1.6, dist: 0, next: 120, frame: 0 };
    };
    reset();

    const stars = Array.from({ length: 40 }, () => [Math.random() * W, Math.random() * (GROUND - 20)]);

    const jump = () => {
      if (st.mode === 'ready' || st.mode === 'over') { st.mode === 'over' && reset(); st.mode = 'run'; return; }
      if (st.y === 0) st.vy = 4.1;
    };
    const onKey = (e) => {
      if (DanOS.activeId !== 'dinorun') return;
      if (e.code === 'Space' || e.key === 'ArrowUp') { e.preventDefault(); jump(); }
    };
    document.addEventListener('keydown', onKey);
    cv.addEventListener('pointerdown', (e) => { e.preventDefault(); jump(); });

    let last = performance.now();
    let raf;
    const loop = (now) => {
      const dt = Math.min(2, (now - last) / 16.67);
      last = now;
      update(dt);
      draw();
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    w.cleanup.push(() => { cancelAnimationFrame(raf); document.removeEventListener('keydown', onKey); });

    function update(dt) {
      if (st.mode !== 'run') return;
      st.frame += dt;
      st.dist += st.speed * dt;
      st.speed = Math.min(4, 1.6 + st.dist / 2500);
      st.vy -= 0.22 * dt;
      st.y = Math.max(0, st.y + st.vy * dt);
      if (st.y === 0) st.vy = 0;
      st.next -= st.speed * dt;
      if (st.next <= 0) {
        const k = kinds[Math.floor(Math.random() * kinds.length)];
        st.obs.push({ ...k, x: W + 4 });
        st.next = 70 + Math.random() * 90 + st.speed * 10;
      }
      for (const o of st.obs) o.x -= st.speed * dt;
      st.obs = st.obs.filter((o) => o.x > -20);
      // Collision (shrunk boxes)
      const dx = 18, dy = GROUND - 16 - st.y;
      for (const o of st.obs) {
        const ox = o.x, oy = GROUND - o.s.height;
        if (dx + 4 < ox + o.s.width - 2 && dx + 13 > ox + 2 && dy + 3 < oy + o.s.height && dy + 15 > oy + 2) {
          st.mode = 'over';
          const score = Math.floor(st.dist / 10);
          if (score > best) { best = score; DanOS.store.set('danos.dino.best', String(best)); }
        }
      }
    }

    function text(s, x, y, color = P.w, align = 'left') {
      ctx.font = '8px Silkscreen, monospace';
      ctx.textAlign = align;
      ctx.textBaseline = 'top';
      ctx.fillStyle = color;
      ctx.fillText(s, x, y);
    }

    function draw() {
      ctx.fillStyle = P.n;
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = P.G;
      for (const s of stars) {
        const x = (s[0] - st.dist * 0.05) % W;
        ctx.fillRect(Math.floor(x < 0 ? x + W : x), Math.floor(s[1]), 1, 1);
      }
      ctx.fillStyle = P.g;
      ctx.fillRect(0, GROUND, W, 1);
      ctx.fillStyle = P.G;
      for (let x = -(st.dist % 12); x < W; x += 12) ctx.fillRect(Math.floor(x), GROUND + 3, 3, 1);
      for (const o of st.obs) {
        ctx.drawImage(o.s, Math.floor(o.x), GROUND - o.s.height + 1);
        text(o.label, Math.floor(o.x + o.s.width / 2), GROUND - o.s.height - 9, P.y, 'center');
      }
      const run = st.mode === 'run' && st.y === 0;
      const frame = run && Math.floor(st.frame / 6) % 2 ? spr.b : spr.a;
      ctx.drawImage(frame, 18, Math.floor(GROUND - 16 - st.y + 1));
      text(`UPTIME ${String(Math.floor(st.dist / 10)).padStart(5, '0')}`, W - 4, 4, P.w, 'right');
      text(`BEST ${String(best).padStart(5, '0')}`, W - 4, 13, P.g, 'right');
      if (st.mode === 'ready') text('PRESS SPACE OR TAP TO RUN', W / 2, 30, P.w, 'center');
      if (st.mode === 'over') {
        text('INCIDENT!', W / 2, 26, P.r, 'center');
        text('SPACE / TAP TO RESTART', W / 2, 38, P.w, 'center');
      }
    }
    setTimeout(() => cv.focus(), 50);
  },
});
