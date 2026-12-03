// The Konami code (↑↑↓↓←→←→BA), or `extinct` in the Terminal: a stampede of
// dinosaurs takes over the screen, an asteroid streaks in from the night sky,
// the impact whites everything out, and it's GAME OVER. Any key or click
// restarts DanOSaur.
window.Extinction = (() => {
  const P = Sprites.PAL;
  let running = false;

  // Palette swaps, so the herd isn't all one color.
  const swap = (name, map) => {
    const key = `${name}_${Object.values(map).join('')}`;
    if (!Sprites.defs[key]) Sprites.defs[key] = Sprites.defs[name].map((r) => r.replace(/./g, (c) => map[c] || c));
    return key;
  };
  const KINDS = [
    { frames: ['rex1', 'rex2'], maps: [{}, { e: 'o', l: 'y' }, { e: 'p', l: 'r' }, { e: 'B', l: 'b' }] },
    { frames: ['trike1', 'trike2'], maps: [{}, { t: 'G', y: 'o' }, { t: 'h', y: 'y' }] },
  ];

  // ---------- Sound (only if sound is on) ----------
  let actx = null;
  function sfx() {
    if (!DanOS.state.sound) return null;
    try {
      actx = actx || new (window.AudioContext || window.webkitAudioContext)();
      actx.resume();
      return actx;
    } catch { return null; }
  }
  function noise(ac, seconds) {
    const buf = ac.createBuffer(1, ac.sampleRate * seconds, ac.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const src = ac.createBufferSource();
    src.buffer = buf;
    return src;
  }
  function rumble(ac, t0, dur) { // low rolling thunder that builds, with footfall thumps
    const src = noise(ac, dur), lp = ac.createBiquadFilter(), g = ac.createGain();
    lp.type = 'lowpass'; lp.frequency.value = 140;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(0.5, t0 + dur * 0.9);
    g.gain.linearRampToValueAtTime(0.0001, t0 + dur);
    src.connect(lp).connect(g).connect(ac.destination);
    src.start(t0);
    for (let t = t0; t < t0 + dur - 0.1; t += 0.16 + Math.random() * 0.08) {
      const o = ac.createOscillator(), og = ac.createGain();
      o.frequency.setValueAtTime(70, t);
      o.frequency.exponentialRampToValueAtTime(35, t + 0.12);
      og.gain.setValueAtTime(0.12 + 0.25 * ((t - t0) / dur), t);
      og.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
      o.connect(og).connect(ac.destination);
      o.start(t); o.stop(t + 0.15);
    }
  }
  function whoosh(ac, t0, dur) {
    const src = noise(ac, dur), bp = ac.createBiquadFilter(), g = ac.createGain();
    bp.type = 'bandpass'; bp.Q.value = 2;
    bp.frequency.setValueAtTime(300, t0);
    bp.frequency.exponentialRampToValueAtTime(3000, t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(0.6, t0 + dur);
    src.connect(bp).connect(g).connect(ac.destination);
    src.start(t0); src.stop(t0 + dur);
  }
  function boom(ac, t0) {
    const src = noise(ac, 3), lp = ac.createBiquadFilter(), g = ac.createGain();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(4000, t0);
    lp.frequency.exponentialRampToValueAtTime(80, t0 + 2.5);
    g.gain.setValueAtTime(1, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + 3);
    src.connect(lp).connect(g).connect(ac.destination);
    src.start(t0);
    const o = ac.createOscillator(), og = ac.createGain();
    o.frequency.setValueAtTime(90, t0);
    o.frequency.exponentialRampToValueAtTime(25, t0 + 1.5);
    og.gain.setValueAtTime(0.8, t0);
    og.gain.exponentialRampToValueAtTime(0.001, t0 + 1.8);
    o.connect(og).connect(ac.destination);
    o.start(t0); o.stop(t0 + 2);
  }

  // ---------- The asteroid ----------
  // A lumpy, tumbling rock: shaded like a sphere lit from the upper left, with
  // cratered bowls (dark floors, lit far walls), its leading face glowing red →
  // white-hot from atmospheric entry, and a bright shock envelope ahead of it.
  const BAYER = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]];
  const LUMPS = [[2, 0.12, 1.1], [3, 0.09, 2.3], [5, 0.05, 0.4], [7, 0.03, 4.0]]; // [k, amount, phase]
  const CRATERS = [[0.32, -0.28, 0.26], [-0.34, 0.18, 0.3], [0.08, 0.46, 0.17], [-0.38, -0.38, 0.15], [0.52, 0.22, 0.13], [-0.02, -0.02, 0.12]]; // [u, v, radius]
  const LX = -0.55, LY = -0.62, LZ = 0.56; // light, toward the viewer from the upper left
  function drawAsteroid(ctx, ax, ay, r, rot, dx, dy) {
    const ROCK = [P.k, P.d, P.G, P.g];
    const HOT = [P.r, P.o, P.y, P.w];
    const px = (x, y, c) => { ctx.fillStyle = c; ctx.fillRect(Math.floor(ax) + x, Math.floor(ay) + y, 1, 1); };
    const dith = (x, y, f, a, b) => (f > (BAYER[(y + 64) & 3][(x + 64) & 3] + 0.5) / 16 ? b : a);
    if (r < 2.2) { // still far away: a bright point with a glow
      px(0, 0, P.w);
      for (const [x, y] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) px(x, y, r > 1.4 ? P.y : P.o);
      return;
    }
    const cos = Math.cos(rot), sin = Math.sin(rot);
    const R = Math.ceil(r * 1.4) + 2;
    for (let y = -R; y <= R; y++)
      for (let x = -R; x <= R; x++) {
        const d = Math.hypot(x, y), th = Math.atan2(y, x);
        const edge = r * LUMPS.reduce((m, [k, a, ph]) => m + a * Math.sin(k * (th - rot) + ph), 1);
        const lead = d ? (x * dx + y * dy) / d : 0; // 1 = facing where it's headed
        if (d > edge) { // the shock envelope hugs the leading side
          const reach = 1 + r * 0.22 * Math.max(0, lead);
          if (lead > 0.15 && d < edge + reach) {
            const f = 1 - (d - edge) / reach;
            px(x, y, f > 0.66 ? P.w : f > 0.33 ? dith(x, y, f * 1.5 - 0.5, P.o, P.y) : dith(x, y, f * 2.5, P.r, P.o));
          }
          continue;
        }
        const q = Math.min(1, d / edge), z = Math.sqrt(1 - q * q);
        const nx = x / edge, ny = y / edge;
        let lit = nx * LX + ny * LY + z * LZ; // -1..1
        // Craters, in the rock's own (tumbling) frame
        const u = (x * cos + y * sin) / r, v = (-x * sin + y * cos) / r;
        for (const [cu, cv, cr] of CRATERS) {
          const ou = (u - cu) / cr, ov = (v - cv) / cr, cd = Math.hypot(ou, ov);
          if (cd > 1.25) continue;
          // back to screen space for the light direction
          const sx = ou * cos - ov * sin, sy = ou * sin + ov * cos;
          const toward = -(sx * LX + sy * LY) / (Math.hypot(LX, LY) || 1); // > 0: far wall, facing the light
          if (cd < 1) lit += 0.55 * toward * cd - 0.25;
          else lit -= 0.4 * toward * (1.25 - cd) * 4; // raised rim catches light on the near side
        }
        lit += ((((Math.floor(ax) + x) * 73856093) ^ ((Math.floor(ay) + y) * 19349663)) % 7) * 0.012; // grit
        const t = Math.max(0, Math.min(2.999, (lit + 0.35) * 2.2));
        let c = dith(x, y, t - Math.floor(t), ROCK[Math.floor(t)], ROCK[Math.min(3, Math.floor(t) + 1)]);
        // Entry heating on the leading face
        // a crescent hugging the leading limb, white-hot at the very edge
        const heat = (nx * dx + ny * dy) - 0.62 + Math.max(0, q - 0.7);
        if (heat > 0) {
          const ht = Math.min(2.999, heat * 4.2);
          const hc = dith(x, y, ht - Math.floor(ht), HOT[Math.floor(ht)], HOT[Math.floor(ht) + 1]);
          c = heat > 0.16 ? hc : dith(x, y, heat / 0.16, c, hc);
        }
        px(x, y, c);
      }
  }

  // '#rrggbb' → a pixel for a Uint32Array view of ImageData (little-endian: ABGR)
  const abgr = (hex) => { const n = parseInt(hex.slice(1), 16); return ((255 << 24) | ((n & 255) << 16) | (n & 0xff00) | (n >> 16)) >>> 0; };

  // ---------- The show ----------
  const STAMPEDE = 5.2, ASTEROID = 3.8, IMPACT = 7.0, FLASH = 0.5; // seconds

  function start() {
    if (running) return;
    running = true;
    window.Music?.pause?.();
    window.Screensaver?.wake?.();
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const SCALE = DanOS.isMobile() ? 3 : 4;
    const cv = DanOS.h('canvas', { class: 'px' });
    const layer = DanOS.h('div', { id: 'extinction', role: 'img', 'aria-label': 'A stampede of dinosaurs, then an asteroid. Game over.' }, cv);
    document.body.append(layer);
    const ctx = cv.getContext('2d');
    const W = cv.width = Math.ceil(innerWidth / SCALE), H = cv.height = Math.ceil(innerHeight / SCALE);

    const ac = sfx();
    if (ac) {
      const t = ac.currentTime + 0.05;
      rumble(ac, t, IMPACT);
      whoosh(ac, t + ASTEROID, IMPACT - ASTEROID);
      boom(ac, t + IMPACT);
    }

    const herd = [], dust = [], fire = [], chunks = [];
    const imp = { x: W * 0.46, y: H * 0.62 };
    const from = { x: W * 0.84, y: H * 0.1 };
    let spawnDebt = 0, t0 = performance.now(), last = t0, raf, over = null, flash = null;

    const spawn = (t) => {
      const k = KINDS[Math.random() < 0.65 ? 0 : 1];
      const map = k.maps[Math.floor(Math.random() * k.maps.length)];
      const frames = k.frames.map((f) => Sprites.canvas(swap(f, map)));
      const y = H * 0.12 + Math.random() * H * 0.84;
      const size = y > H * 0.55 && Math.random() < 0.5 ? 2 : 1; // closer ones are bigger
      herd.push({ frames, x: -frames[0].width * size - Math.random() * 20, y, size, speed: (0.9 + Math.random() * 0.9) * (1 + t * 0.12) * size, ph: Math.random() * 10 });
    };

    // Shake everything underneath, harder as the herd grows.
    const shake = (amt) => { if (!reduced) document.body.style.setProperty('--quake', `${amt.toFixed(1)}px`); };
    if (!reduced) document.body.classList.add('quake');

    const loop = (now) => {
      const dt = Math.min(3, (now - last) / 16.67);
      last = now;
      const t = (now - t0) / 1000;
      ctx.clearRect(0, 0, W, H);

      if (t < IMPACT) {
        // Stampede: more and more dinosaurs, spawning faster over time.
        if (t < IMPACT - 0.3) {
          spawnDebt += dt / 60 * (4 + t * 14);
          while (spawnDebt >= 1) { spawn(t); spawnDebt -= 1; }
        }
        herd.sort((a, b) => a.y - b.y);
        const panic = t > STAMPEDE;
        for (const d of herd) {
          d.x += d.speed * dt * (panic ? 1.6 : 1);
          d.ph += dt * (panic ? 0.5 : 0.3);
          const f = d.frames[Math.floor(d.ph) % 2];
          const w = f.width * d.size, h = f.height * d.size;
          const bob = Math.floor(d.ph) % 2 ? 0 : -d.size;
          ctx.drawImage(f, Math.floor(d.x), Math.floor(d.y - h + bob), w, h);
          if (panic) { // everyone looks up
            ctx.fillStyle = P.y;
            ctx.fillRect(Math.floor(d.x + w * 0.7), Math.floor(d.y - h - 5 * d.size), d.size, 3 * d.size);
            ctx.fillRect(Math.floor(d.x + w * 0.7), Math.floor(d.y - h - d.size), d.size, d.size);
          }
          if (Math.random() < 0.25 * dt) dust.push({ x: d.x + 2, y: d.y - 1, life: 14 + Math.random() * 10, vx: -0.3 - Math.random() * 0.4 });
        }
        for (let i = herd.length - 1; i >= 0; i--) if (herd[i].x > W + 10) herd.splice(i, 1);
        for (const p of dust) { p.x += p.vx * dt; p.y -= 0.08 * dt; p.life -= dt; ctx.fillStyle = p.life > 10 ? P.g : P.G; ctx.fillRect(Math.floor(p.x), Math.floor(p.y), 1, 1); }
        for (let i = dust.length - 1; i >= 0; i--) if (dust[i].life <= 0) dust.splice(i, 1);
        shake(Math.min(1, t / STAMPEDE) * 3 + (t > STAMPEDE ? 2 : 0));

        // The asteroid: a bright speck in the sky that grows into a tumbling,
        // white-hot rock trailing fire, smoke and breakaway chunks.
        if (t > ASTEROID) {
          const u = Math.min(1, (t - ASTEROID) / (IMPACT - ASTEROID));
          const e = u ** 1.9;
          const ax = from.x + (imp.x - from.x) * e, ay = from.y + (imp.y - from.y) * e;
          const r = 0.8 + e * Math.min(W, H) * 0.17;
          const spin = (t - ASTEROID) * 0.9;
          const sp = Math.hypot(imp.x - from.x, imp.y - from.y), dx = (imp.x - from.x) / sp, dy = (imp.y - from.y) / sp;
          // Tail: hot plasma off the trailing side, cooling into drifting smoke.
          for (let i = 0; i < 2 + r * 0.8; i++) {
            const side = (Math.random() * 2 - 1) * r * 0.85, back = r * (0.3 + Math.random() * 0.5);
            const v = 0.5 + Math.random() * 1.4;
            fire.push({ x: ax - dx * back - dy * side, y: ay - dy * back + dx * side, vx: -dx * v - dy * side * 0.01, vy: -dy * v + dx * side * 0.01, life: 30 + Math.random() * 30, max: 60 });
          }
          if (r > 6 && Math.random() < 0.06 * dt) { // a chunk breaks off
            const a = Math.random() * Math.PI * 2;
            chunks.push({ x: ax + Math.cos(a) * r * 0.7, y: ay + Math.sin(a) * r * 0.7, vx: -dx * 0.6 + Math.cos(a) * 0.4, vy: -dy * 0.6 + Math.sin(a) * 0.4, life: 50 });
          }
          for (const p of fire) {
            p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt;
            p.vx *= 0.97; p.vy *= 0.97; // smoke slows and lingers
            const age = 1 - p.life / p.max;
            ctx.fillStyle = age < 0.12 ? P.w : age < 0.25 ? P.y : age < 0.4 ? P.o : age < 0.55 ? P.r : age < 0.75 ? P.G : P.d;
            ctx.fillRect(Math.floor(p.x), Math.floor(p.y), age > 0.6 && p.life % 4 < 2 ? 2 : 1, 1);
          }
          for (let i = fire.length - 1; i >= 0; i--) if (fire[i].life <= 0) fire.splice(i, 1);
          for (const c of chunks) {
            c.x += c.vx * dt; c.y += c.vy * dt; c.life -= dt;
            fire.push({ x: c.x, y: c.y, vx: -dx * 0.3, vy: -dy * 0.3, life: 14, max: 22 });
            ctx.fillStyle = P.G; ctx.fillRect(Math.floor(c.x), Math.floor(c.y), 2, 2);
            ctx.fillStyle = P.o; ctx.fillRect(Math.floor(c.x + dx * 2), Math.floor(c.y + dy * 2), 1, 1);
          }
          for (let i = chunks.length - 1; i >= 0; i--) if (chunks[i].life <= 0) chunks.splice(i, 1);
          drawAsteroid(ctx, ax, ay, r, spin, dx, dy);
        }
        raf = requestAnimationFrame(loop);
        return;
      }

      // Impact: a white blast spreads from the impact point to fill the screen.
      const u = Math.min(1, (t - IMPACT) / FLASH);
      const reach = Math.hypot(Math.max(imp.x, W - imp.x), Math.max(imp.y, H - imp.y)) + 4;
      const rad = reach * u ** 0.7;
      // Painted as one ImageData, not a fillRect per pixel: much faster on slow devices.
      flash = flash || ctx.createImageData(W, H);
      const px = new Uint32Array(flash.data.buffer);
      const WH = abgr(P.w), YE = abgr(P.y), OR = abgr(P.o);
      for (let y = 0; y < H; y++)
        for (let x = 0; x < W; x++) {
          const dd = Math.hypot(x - imp.x, y - imp.y);
          let c = 0;
          if (dd < rad - 6) c = WH;
          else if (dd < rad) {
            const f = (rad - dd) / 6;
            c = f > (BAYER[y & 3][x & 3] + 0.5) / 16 ? WH : (f > 0.3 ? YE : OR);
          }
          px[y * W + x] = c;
        }
      ctx.putImageData(flash, 0, 0);
      shake(u < 1 ? 6 * (1 - u) : 0);
      if (u < 1) { raf = requestAnimationFrame(loop); return; }

      // GAME OVER
      document.body.classList.remove('quake');
      layer.classList.add('white');
      over = DanOS.h('div', { class: 'gameover', 'aria-live': 'assertive' },
        DanOS.h('h1', {}, 'GAME OVER'),
        DanOS.h('p', {}, 'The dinosaurs had a good run.'),
        DanOS.h('p', { class: 'blink' }, DanOS.isMobile() ? 'TAP TO RESTART' : 'PRESS ANY KEY'));
      layer.append(over);
      setTimeout(() => {
        const reset = (e) => {
          e.preventDefault(); e.stopPropagation();
          removeEventListener('keydown', reset, true);
          removeEventListener('pointerdown', reset, true);
          layer.remove();
          document.body.style.removeProperty('--quake');
          running = false;
          DanOS.restart();
        };
        addEventListener('keydown', reset, true);
        addEventListener('pointerdown', reset, true);
      }, 900);
    };
    raf = requestAnimationFrame(loop);
  }

  // ↑ ↑ ↓ ↓ ← → ← → B A
  const CODE = ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'b', 'a'];
  let pos = 0;
  addEventListener('keydown', (e) => {
    if (running) return;
    const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    if (k === CODE[pos]) pos += 1;
    else if (!(k === 'ArrowUp' && pos === 2)) pos = k === CODE[0] ? 1 : 0; // extra ↑s at the start are fine
    if (pos === CODE.length) {
      pos = 0;
      e.preventDefault();
      start();
    }
  }, true);

  return { start, drawAsteroid }; // drawAsteroid is exposed for previews
})();
