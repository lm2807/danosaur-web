// DanOSaur screensaver: after two idle minutes (desktop only), the screen goes
// to space. Parallax stars drift by, the dino pilot cruises through in the
// Ticket Blaster ship zapping the odd stray IT ticket, and every so often a
// Luxo ball bounces along the bottom. Any key, click or real mouse move wakes it.
window.Screensaver = (() => {
  const IDLE_MS = 2 * 60 * 1000;
  const SCALE = 4; // CSS px per screensaver pixel
  let timer = 0, layer = null, raf = 0;

  const asleep = () => !!layer;
  const blocked = () => DanOS.isMobile() || matchMedia('(prefers-reduced-motion: reduce)').matches ||
    !document.getElementById('boot')?.hidden || document.hidden;

  function arm() {
    clearTimeout(timer);
    timer = setTimeout(() => { if (!blocked()) start(); else arm(); }, IDLE_MS);
  }

  function start() {
    if (layer) return;
    clearTimeout(timer);
    const P = Sprites.PAL;
    const cv = DanOS.h('canvas', { class: 'px' });
    layer = DanOS.h('div', { id: 'screensaver', role: 'img', 'aria-label': 'Screensaver. Move the mouse or press any key to wake.' }, cv);
    document.body.append(layer);
    const ctx = cv.getContext('2d');
    let W, H;
    const size = () => { W = cv.width = Math.ceil(innerWidth / SCALE); H = cv.height = Math.ceil(innerHeight / SCALE); };
    size();
    addEventListener('resize', size);

    const ships = [Sprites.canvas('ship'), Sprites.canvas('shipB')];
    const ball = Sprites.canvas('co_pixar');
    const tickets = ['printer', 'fire', 'rack', 'mail'].map((n) => Sprites.canvas(n));
    const STAR = [P.G, P.g, P.w];
    const stars = Array.from({ length: Math.round((W * H) / 90) }, () => ({ x: Math.random() * W, y: Math.random() * H, z: Math.floor(Math.random() * 3) }));

    let ship = null, foe = null, shots = [], booms = [], bounce = null, t = 0, last = performance.now();
    let nextShip = 60, nextBall = 600;

    const loop = (now) => {
      const dt = Math.min(3, (now - last) / 16.67);
      last = now;
      t += dt;
      ctx.fillStyle = P.k;
      ctx.fillRect(0, 0, W, H);

      // Stars: three layers, nearer ones faster and brighter.
      for (const s of stars) {
        s.x -= (0.15 + s.z * 0.35) * dt;
        if (s.x < 0) { s.x += W; s.y = Math.random() * H; }
        ctx.fillStyle = STAR[s.z];
        ctx.fillRect(Math.floor(s.x), Math.floor(s.y), 1, 1);
      }

      // The ship cruises left to right on a lazy sine; a ticket drifts the
      // other way at its altitude and gets zapped when it's in range.
      if (!ship && (nextShip -= dt) <= 0) {
        const y = H * (0.2 + Math.random() * 0.5);
        ship = { x: -ships[0].width, y, base: y, ph: Math.random() * 6 };
        foe = { s: tickets[Math.floor(Math.random() * tickets.length)], x: W + 10, y: y + 1, hit: false };
      }
      if (ship) {
        ship.x += 0.9 * dt;
        ship.y = ship.base + Math.sin(ship.x * 0.03 + ship.ph) * 10;
        if (foe && !foe.hit && Math.abs(foe.y - ship.y) < 8 && foe.x - ship.x < W * 0.45 && t % 14 < dt) {
          shots.push({ x: ship.x + ships[0].width, y: Math.round(ship.y + ships[0].height / 2) });
        }
        ctx.drawImage(ships[Math.floor(now / 120) % 2], Math.floor(ship.x), Math.floor(ship.y));
        if (ship.x > W + 4) { ship = null; nextShip = 240 + Math.random() * 360; }
      }
      if (foe) {
        foe.x -= 0.5 * dt;
        foe.y += ((ship ? ship.y : foe.y) - foe.y) * 0.004 * dt;
        if (!foe.hit) ctx.drawImage(foe.s, Math.floor(foe.x), Math.floor(foe.y));
        if (foe.x < -foe.s.width) foe = null;
      }
      ctx.fillStyle = P.y;
      for (const s of shots) {
        s.x += 3 * dt;
        if (foe && !foe.hit && s.x >= foe.x && s.y >= foe.y && s.y <= foe.y + foe.s.height) {
          s.dead = foe.hit = true;
          for (let i = 0; i < 14; i++) {
            const a = Math.random() * Math.PI * 2, v = 0.3 + Math.random() * 1.2;
            booms.push({ x: foe.x + foe.s.width / 2, y: foe.y + foe.s.height / 2, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 20 + Math.random() * 16 });
          }
        }
        ctx.fillRect(Math.floor(s.x), s.y, 3, 1);
      }
      shots = shots.filter((s) => !s.dead && s.x < W);
      for (const b of booms) {
        b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt;
        ctx.fillStyle = b.life > 18 ? P.y : b.life > 9 ? P.o : P.r;
        ctx.fillRect(Math.floor(b.x), Math.floor(b.y), 1, 1);
      }
      booms = booms.filter((b) => b.life > 0);

      // A Luxo ball bounces in from the right, along the bottom.
      if (!bounce && (nextBall -= dt) <= 0) bounce = { x: W + 4, ph: 0 };
      if (bounce) {
        bounce.x -= 0.7 * dt;
        bounce.ph += 0.045 * dt;
        const hop = Math.abs(Math.sin(bounce.ph)) * H * 0.22;
        ctx.drawImage(ball, Math.floor(bounce.x), Math.floor(H - ball.height - 2 - hop));
        if (bounce.x < -ball.width) { bounce = null; nextBall = 900 + Math.random() * 900; }
      }

      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    layer.cleanup = () => removeEventListener('resize', size);
    requestAnimationFrame(() => layer?.classList.add('on'));
  }

  function wake() {
    if (!layer) return;
    cancelAnimationFrame(raf);
    layer.cleanup();
    const l = layer;
    layer = null;
    l.classList.remove('on');
    setTimeout(() => l.remove(), 300);
    arm();
  }

  // Any input resets the idle timer, and wakes the screen if it's asleep.
  // Waking swallows that input, so the click doesn't land on whatever is
  // underneath. Small mouse jitters don't count.
  let px = null, py = null, swallowClick = false;
  const onInput = (e) => {
    if (e.type === 'pointermove') {
      if (px != null && Math.hypot(e.clientX - px, e.clientY - py) < 6 && asleep()) return;
      px = e.clientX; py = e.clientY;
    }
    if (asleep()) {
      if (e.type !== 'pointermove') { e.preventDefault(); e.stopPropagation(); }
      if (e.type === 'pointerdown' || e.type === 'touchstart') { swallowClick = true; setTimeout(() => { swallowClick = false; }, 1500); }
      wake();
      return;
    }
    arm();
  };
  for (const type of ['pointermove', 'pointerdown', 'keydown', 'wheel', 'touchstart']) {
    addEventListener(type, onInput, { capture: true, passive: false });
  }
  addEventListener('click', (e) => {
    if (asleep() || swallowClick) { e.preventDefault(); e.stopPropagation(); swallowClick = false; }
  }, true);
  arm();

  return { start, wake };
})();
