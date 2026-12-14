// DanOSaur apps. Each app registers a window with a render(body, win, args) function.
(() => {
  const { h, register, open, dialog } = DanOS;
  const C = Content;
  // Years in IT count from here (before the résumé's earliest listed job).
  const IT_SINCE = 2006;
  const yearsInIT = () => new Date().getFullYear() - IT_SINCE;
  const photoSrc = (p) => `assets/photos/${p.file}`;
  const thumbSrc = (p) => `assets/photos/thumbs/${p.file}`;
  // Full view: 1280px for phones and smaller windows, 2048px for big Retina screens.
  const photoSet = (p) => ({ src: `assets/photos/md/${p.file}`, srcset: `assets/photos/md/${p.file} 1280w, ${photoSrc(p)} 2048w`, sizes: '(max-width: 720px) 100vw, 900px' });
  const ext = (href, label) => h('a', { href, target: '_blank', rel: 'noopener' }, label);

  // ---------------- About This Dan ----------------
  register({
    id: 'about', title: 'About This Dan', icon: 'about', accent: 'var(--b)', dock: 1,
    w: 660, h: 680, fx: 0.06, fy: 0.1, minW: 320, fit: true,
    render(body) {
      body.classList.add('about', 'pad');
      const cv = h('canvas', { class: 'px portrait', width: 48, height: 48, role: 'img', 'aria-label': 'Pixel portrait of Dan' });
      DanOS.pixelPortrait(cv, 48);
      const real = h('img', { class: 'portrait real', src: 'assets/misc/portrait-288.png', alt: 'Dan Berman', hidden: true });
      const enhance = h('button', { class: 'btn small' }, 'Enhance');
      enhance.addEventListener('click', () => {
        const toReal = real.hidden;
        real.hidden = !toReal;
        cv.hidden = toReal;
        enhance.textContent = toReal ? 'Pixelate' : 'Enhance';
      });
      const years = yearsInIT();
      const specs = [
        ['Model', 'Dan Berman'],
        ['Role', 'Head of IT, SandboxAQ'],
        ['Uptime', `${years} years in IT`],
        ['Side quests', 'Music · Photography · Space'],
        ['Family', 'Dad + husband'],
        ['Dad-joke cache', '100% full'],
      ];
      body.append(
        h('div', { class: 'about-top' },
          h('div', { class: 'portrait-frame' }, cv, real, enhance),
          h('div', {},
            h('h2', { class: 'px-title' }, DanOS.brand()),
            h('div', { class: 'muted' }, 'Version 26.12 “Cretaceous”'),
            h('dl', { class: 'specs' }, specs.map(([k, v]) => [h('dt', {}, k), h('dd', {}, v)])),
            h('div', { class: 'connect' }, DanOS.socials().map((s) =>
              h('a', { class: 'connect-btn', href: s.url, target: '_blank', rel: 'noopener' }, Sprites.img(s.icon, 2, ''), s.label + ' ↗'))),
          ),
        ),
        h('div', { class: 'bio' }, C.bio.map((p) => h('p', {}, p))),
        h('div', { class: 'btn-row' },
          h('button', { class: 'btn', onclick: () => open('resume') }, 'Résumé…'),
          h('button', { class: 'btn', onclick: () => open('photos') }, 'Photos…'),
          h('button', { class: 'btn primary', onclick: () => open('mail') }, 'Say hi…'),
        ),
      );
    },
  });

  // ---------------- Résumé (Finder-style) ----------------
  register({
    id: 'resume', title: 'Résumé', icon: 'resume', accent: 'var(--y)', dock: 2,
    w: 820, h: 580, fx: 0.55, fy: 0.25, minW: 360,
    render(body, w, args) {
      body.classList.add('finder');
      const now = new Date();
      const minY = 2010, maxY = now.getFullYear() + (now.getMonth() + 1) / 12;
      const pct = (y) => ((y - minY) / (maxY - minY)) * 100;
      const path = h('span', { class: 'f-path' });
      // The bars grow in proportion to each job's length but never shrink
      // below their label (flexbox does the fudging), and the year ticks
      // follow the bars, so a short stint like Fastly still reads.
      const timeline = h('div', { class: 'timeline', 'aria-label': 'Career timeline' });
      const knots = [];
      let at = minY;
      for (const j of [...C.jobs].sort((x, y) => x.start - y.start)) {
        const end = j.end ?? maxY;
        if (j.start > at + 0.01) timeline.append(h('i', { class: 'tl-gap', style: `flex-grow:${j.start - at}` }));
        const seg = h('button', {
          class: 'tl-seg', 'data-id': j.id, title: j.company,
          style: `flex-grow:${end - j.start};background:${j.color}`,
          onclick: () => show(j.id),
        }, h('span', {}, j.company));
        knots.push([j.start, seg, 'left'], [end, seg, 'right']);
        timeline.append(seg);
        at = end;
      }
      const ticks = h('div', { class: 'tl-ticks', 'aria-hidden': 'true' });
      const tickEls = [];
      for (let y = 2010; y <= now.getFullYear(); y += 2) {
        const t = h('span', { style: `left:${pct(y)}%` }, y);
        tickEls.push([y, t]);
        ticks.append(t);
      }
      const placeTicks = () => {
        const W = timeline.clientWidth;
        if (!W) return;
        const pts = [[minY, 0], ...knots.map(([y, el, side]) => [y, el.offsetLeft + (side === 'right' ? el.offsetWidth : 0)]), [maxY, W]];
        for (const [y, t] of tickEls) {
          const k = Math.max(1, pts.findIndex(([py]) => py >= y));
          const [y0, x0] = pts[k - 1], [y1, x1] = pts[k];
          t.style.left = `${x0 + ((y - y0) / (y1 - y0 || 1)) * (x1 - x0)}px`;
        }
      };
      const ro = new ResizeObserver(placeTicks);
      ro.observe(timeline);
      w.cleanup.push(() => ro.disconnect());

      const side = h('nav', { class: 'f-side', 'aria-label': 'Companies' },
        h('div', { class: 'f-head' }, 'Work history'),
        C.jobs.map((j) => h('button', { class: 'f-item', 'data-id': j.id, onclick: () => show(j.id) },
          h('i', { class: 'swatch', style: `background:${j.color}` }), j.company)),
        h('div', { class: 'f-head' }, 'Elsewhere'),
        h('a', { class: 'f-item', href: C.links.linkedin, target: '_blank', rel: 'noopener' }, h('i', { class: 'swatch', style: 'background:var(--B)' }), 'LinkedIn ↗'),
        h('button', { class: 'f-item', onclick: () => open('values') }, h('i', { class: 'swatch', style: 'background:var(--g)' }), 'Values'),
      );
      const main = h('article', { class: 'f-main', tabindex: '0' });
      body.append(
        h('div', { class: 'f-toolbar' }, path,
          h('a', { class: 'btn small tb-link', href: C.links.linkedin, target: '_blank', rel: 'noopener' }, Sprites.img('soc_linkedin', 1, ''), 'Full history on LinkedIn ↗')),
        h('div', { class: 'tl-wrap' }, timeline, ticks),
        h('div', { class: 'f-cols' }, side, main),
      );

      function show(id) {
        const j = C.jobs.find((x) => x.id === id) || C.jobs[0];
        path.textContent = `DanOSaur HD ▸ Résumé ▸ ${j.company}`;
        body.querySelectorAll('[data-id]').forEach((b) => b.classList.toggle('current', b.dataset.id === j.id));
        main.replaceChildren(
          h('header', { class: 'job-head' },
            h('div', { class: 'badge', style: `background:${j.color}` }, Sprites.defs[`co_${j.id}`] ? Sprites.img(`co_${j.id}`, 3, '') : j.mono),
            h('h2', {}, j.company)),
          ...j.roles.map((r) => h('section', { class: 'role' },
            h('h3', {}, r.title),
            h('div', { class: 'dates' }, r.dates),
            h('ul', {}, r.bullets.map((b) => h('li', {}, b))))),
        );
        main.scrollTop = 0;
      }
      w.show = show;
      show(args?.job);
    },
    onReopen(w, args) { if (args?.job) w.show(args.job); },
  });

  // ---------------- Values (System Preferences) ----------------
  register({
    id: 'values', title: 'Values', icon: 'shield', accent: 'var(--g)', dock: 6,
    w: 560, h: 440, fx: 0.4, fy: 0.3,
    render(body, w, args) {
      body.classList.add('prefs');
      const showAll = () => {
        body.replaceChildren(
          h('div', { class: 'prefs-bar' }, h('strong', {}, 'System Preferences'), h('span', { class: 'muted' }, 'How Dan works')),
          h('div', { class: 'prefs-grid' }, C.values.map((v) =>
            h('button', { class: 'pref', onclick: () => pane(v.id) }, Sprites.img(v.icon, 3, ''), h('span', {}, v.title)))),
        );
      };
      const pane = (id) => {
        const v = C.values.find((x) => x.id === id);
        body.replaceChildren(
          h('div', { class: 'prefs-bar' }, h('button', { class: 'btn small', onclick: showAll }, '◀ Show All'), h('strong', {}, v.title)),
          h('div', { class: 'pane' },
            h('div', { class: 'pane-head' }, Sprites.img(v.icon, 4, ''), h('h2', {}, v.title)),
            h('ul', { class: 'pane-list' }, v.bullets.map((b) => h('li', {}, b))),
            h('label', { class: 'managed' },
              h('input', { type: 'checkbox', checked: true, disabled: true }),
              h('span', {}, 'Enabled. 🔒 This setting is managed by Dan’s MDM profile.'))),
        );
      };
      w.pane = pane;
      if (args?.value) pane(args.value); else showAll();
    },
    onReopen(w, args) { if (args?.value) w.pane(args.value); },
  });

  // ---------------- Lightbox (photos) ----------------
  register({
    id: 'photos', title: 'Lightbox', icon: 'camera', accent: 'var(--o)', dock: 3,
    w: 980, h: 720, fx: 0.5, fy: 0.3, minW: 340,
    keepOnEsc: false,
    render(body, w, args) {
      body.classList.add('lightbox');
      const cats = ['all', 'people', 'places', 'things', 'space'];
      let cat = args?.cat || 'all';
      let list = [];
      const tabs = h('div', { class: 'seg', role: 'tablist' }, cats.map((c) =>
        h('button', { role: 'tab', 'data-cat': c, onclick: () => setCat(c) }, c[0].toUpperCase() + c.slice(1))));
      const count = h('span', { class: 'muted' });
      const grid = h('div', { class: 'thumbs' });
      const viewer = h('div', { class: 'viewer', hidden: true });
      const insta = h('a', { class: 'btn small tb-link', href: C.links.instagram, target: '_blank', rel: 'noopener' }, Sprites.img('soc_instagram', 1, ''), 'More on Instagram ↗');
      body.append(h('div', { class: 'lb-bar' }, tabs, h('span', { class: 'lb-right' }, count, insta)), grid, viewer);

      function setCat(c) {
        cat = c;
        list = C.photos.filter((p) => c === 'all' || p.cat === c);
        tabs.querySelectorAll('button').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.cat === c)));
        count.textContent = `${list.length} photos`;
        grid.replaceChildren(...list.map((p, i) =>
          h('button', { class: 'thumb', onclick: () => view(i), 'aria-label': `Open ${p.file}` },
            h('img', { src: thumbSrc(p), alt: '', loading: 'lazy' }),
            h('span', {}, p.file.replace('.jpg', '').toUpperCase()))));
        viewer.hidden = true;
      }
      function view(i) {
        i = (i + list.length) % list.length;
        const p = list[i];
        viewer.hidden = false;
        // The photo scales up to fill its frame (keeping its shape, so the
        // white border hugs the picture); --ar comes from the image itself.
        const img = h('img', { ...photoSet(p), alt: p.target ? `${p.target.split(' · ').pop()}, photographed by Dan Berman` : `${p.cat} photo by Dan Berman` });
        const fit = () => { if (img.naturalWidth) img.style.setProperty('--ar', img.naturalWidth / img.naturalHeight); };
        img.addEventListener('load', fit);
        fit();
        viewer.replaceChildren(
          h('div', { class: 'v-bar' },
            h('button', { class: 'btn small', onclick: () => { viewer.hidden = true; } }, '▦ Grid'),
            h('span', {}, `${p.file.toUpperCase()}  ·  ${i + 1} / ${list.length}`),
            h('span', { class: 'v-bar-pad', 'aria-hidden': 'true' })),
          h('div', { class: 'v-stage' },
            h('button', { class: 'btn v-nav', 'aria-label': 'Previous photo', onclick: () => view(i - 1) }, '◀'),
            h('div', { class: 'v-img' }, img),
            h('button', { class: 'btn v-nav', 'aria-label': 'Next photo', onclick: () => view(i + 1) }, '▶')),
        );
        w.viewIndex = i;
      }
      const onKey = (e) => {
        if (DanOS.activeId !== 'photos' || viewer.hidden) return;
        if (e.key === 'ArrowRight') view(w.viewIndex + 1);
        if (e.key === 'ArrowLeft') view(w.viewIndex - 1);
      };
      document.addEventListener('keydown', onKey);
      w.cleanup.push(() => document.removeEventListener('keydown', onKey));
      // Jump straight to one photo (e.g. `open people-1.jpg` in the terminal).
      const showFile = (file) => {
        const p = C.photos.find((x) => x.file === file);
        if (!p) return;
        if (!list.includes(p)) setCat(p.cat);
        view(list.indexOf(p));
      };
      w.setCat = setCat;
      w.showFile = showFile;
      setCat(cat);
      if (args?.file) showFile(args.file);
    },
    onReopen(w, args) {
      if (args?.file) w.showFile(args.file);
      else if (args?.cat) w.setCat(args.cat);
    },
  });

  // ---------------- Telescope (space photos) ----------------
  register({
    id: 'telescope', title: 'Telescope', icon: 'telescope', accent: 'var(--B)', dock: 4,
    w: 640, h: 600, fx: 0.7, fy: 0.2, bodyClass: 'dark', minW: 320,
    render(body, w, args) {
      body.classList.add('scope');
      const targets = C.photos.filter((p) => p.cat === 'space');
      let i = Math.max(0, targets.findIndex((p) => p.file === args?.file));
      let zoomed = false;
      const img = h('img', { alt: '' });
      const lens = h('div', { class: 'lens' }, img, h('div', { class: 'crosshair', 'aria-hidden': 'true' }), h('div', { class: 'static', 'aria-hidden': 'true' }));
      const hud = h('div', { class: 'hud', 'aria-live': 'polite' });
      const zoomBtn = h('button', { class: 'btn small', onclick: () => { zoomed = !zoomed; lens.classList.toggle('zoomed', zoomed); zoomBtn.textContent = zoomed ? 'ZOOM 2×' : 'ZOOM 1×'; } }, 'ZOOM 1×');
      body.append(
        lens, hud,
        h('div', { class: 'scope-ctl' },
          h('button', { class: 'btn small', onclick: () => slew(-1) }, '◀ SLEW'),
          zoomBtn,
          h('button', { class: 'btn small', onclick: () => slew(1) }, 'SLEW ▶')),
      );
      function render() {
        const t = targets[i];
        img.src = photoSrc(t);
        img.alt = t.target;
        hud.replaceChildren(
          h('div', {}, `TARGET  ${t.target}`),
          h('div', {}, `RA ${t.ra}   DEC ${t.dec}`),
          h('div', { class: 'hud-note' }, `> ${t.note}`),
        );
      }
      function slew(d) {
        lens.classList.remove('slewing');
        void lens.offsetWidth;
        lens.classList.add('slewing');
        setTimeout(() => { i = (i + d + targets.length) % targets.length; render(); }, 180);
      }
      w.aim = (file) => {
        const k = targets.findIndex((p) => p.file === file);
        if (k >= 0 && k !== i) slew(k - i);
      };
      render();
    },
    onReopen(w, args) { if (args?.file) w.aim(args.file); },
  });

  // ---------------- Music ----------------
  // Dan's favorite bands. Pick a tape, play 30-second iTunes previews.
  register({
    id: 'music', title: 'Tapedeck', icon: 'music', accent: 'var(--r)', dock: 5,
    w: 500, h: 640, fx: 0.62, fy: 0.2, minW: 320,
    render(body, w) {
      body.classList.add('tapedeck', 'pad');
      const P = Sprites.PAL;
      const label = h('div', { class: 'tape-label' }, 'INSERT A TAPE');
      const tape = h('div', { class: 'tape' },
        label,
        h('div', { class: 'reels' }, h('i', { class: 'reel' }), h('div', { class: 'tape-window' }), h('i', { class: 'reel' })));
      const art = h('canvas', { class: 'tape-art px', width: 32, height: 32, role: 'img', 'aria-label': 'No tape inserted' });
      const viz = h('canvas', { class: 'viz px', width: 64, height: 8, 'aria-hidden': 'true' });
      const bar = h('i');
      const playBtn = h('button', { class: 'btn', 'aria-label': 'Play' }, '▶');
      const store = h('a', { class: 'am-link', target: '_blank', rel: 'noopener', hidden: true }, ' Listen on Apple Music');
      const bandsEl = h('div', { class: 'bands', role: 'tablist', 'aria-label': 'Bands' });
      const list = h('ol', { class: 'tracks' });
      body.append(
        h('div', { class: 'deck-row' }, art, tape),
        viz,
        h('div', { class: 'tape-progress', 'aria-hidden': 'true' }, bar),
        h('div', { class: 'tape-ctl' },
          h('button', { class: 'btn', 'aria-label': 'Previous track', onclick: () => go(-1) }, '⏮'),
          playBtn,
          h('button', { class: 'btn', 'aria-label': 'Next track', onclick: () => go(1) }, '⏭')),
        store,
        h('div', { class: 'tape-h' }, 'Dan’s favorite bands'),
        bandsEl,
        list,
        h('p', { class: 'muted small center' }, '30-second previews provided courtesy of iTunes.'),
      );

      // Album art, posterized into the DanOSaur palette with a light ordered dither.
      const ax = art.getContext('2d', { willReadFrequently: true });
      const PALETTE = Object.values(P).map((c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)));
      const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
      const blank = () => {
        ax.fillStyle = P.d; ax.fillRect(0, 0, 32, 32);
        ax.fillStyle = P.G; ax.fillRect(10, 10, 12, 12);
        ax.fillStyle = P.d; ax.fillRect(14, 14, 4, 4);
      };
      blank();
      let artId = null;
      const pixelate = (img) => {
        ax.imageSmoothingEnabled = true;
        ax.imageSmoothingQuality = 'high';
        ax.drawImage(img, 0, 0, 32, 32);
        try {
          const d = ax.getImageData(0, 0, 32, 32);
          // Auto-contrast each channel (2%–98%), so dark covers keep their detail.
          const lo = [], span = [];
          for (let ch = 0; ch < 3; ch++) {
            const v = [];
            for (let i = ch; i < d.data.length; i += 4) v.push(d.data[i]);
            v.sort((x, y) => x - y);
            lo[ch] = v[Math.floor(v.length * 0.02)];
            span[ch] = Math.max(1, v[Math.floor(v.length * 0.98)] - lo[ch]);
          }
          const level = (i, ch) => Math.min(255, Math.max(0, ((d.data[i + ch] - lo[ch]) * 255) / span[ch]));
          for (let i = 0; i < d.data.length; i += 4) {
            const p = i / 4, bias = (BAYER[(p >> 5 & 3) * 4 + (p & 3)] / 16 - 0.47) * 12;
            const r = level(i, 0) + bias, g = level(i, 1) + bias, b = level(i, 2) + bias;
            let best = PALETTE[0], bd = Infinity;
            for (const c of PALETTE) {
              const dist = 2 * (r - c[0]) ** 2 + 4 * (g - c[1]) ** 2 + 3 * (b - c[2]) ** 2;
              if (dist < bd) { bd = dist; best = c; }
            }
            d.data[i] = best[0]; d.data[i + 1] = best[1]; d.data[i + 2] = best[2];
          }
          ax.putImageData(d, 0, 0);
        } catch { /* no CORS: keep the smooth-scaled art */ }
      };
      const showArt = (t) => {
        if (artId === t.id || !t.art) return;
        artId = t.id;
        art.setAttribute('aria-label', `${t.album} album art`);
        const load = (cors) => {
          const img = new Image();
          if (cors) img.crossOrigin = 'anonymous';
          img.onload = () => { if (artId === t.id) pixelate(img); };
          img.onerror = () => { if (cors) load(false); };
          img.src = t.art.replace(/\d+x\d+bb/, '64x64bb');
        };
        load(true);
      };

      let cat = null, band = Music.last.band, cur = -1;
      const tracksOf = (b) => Content.bands[b].tracks.map((id) => cat[id]).filter(Boolean);
      const sync = () => {
        const t = Music.track;
        if (t) showArt(t);
        label.textContent = t ? `SIDE A · ${t.artist} · ${t.title}` : 'INSERT A TAPE';
        playBtn.textContent = Music.playing ? '⏸' : '▶';
        playBtn.setAttribute('aria-label', Music.playing ? 'Pause' : 'Play');
        tape.classList.toggle('playing', Music.playing);
        if (t) { store.href = t.url; store.hidden = false; store.setAttribute('aria-label', `Listen to ${t.title} on Apple Music`); }
        bandsEl.querySelectorAll('button').forEach((b, k) => b.setAttribute('aria-selected', String(k === band)));
        list.querySelectorAll('li').forEach((li) => li.classList.toggle('current', +li.dataset.id === t?.id));
      };
      const showBand = (b) => {
        band = b;
        const ts = tracksOf(b);
        list.replaceChildren(...ts.map((t, k) => h('li', { 'data-id': t.id },
          h('button', { class: 'track', onclick: () => play(k) }, h('span', {}, t.title), h('span', { class: 'muted small' }, t.album)),
          h('a', { class: 'am-mini', href: t.url, target: '_blank', rel: 'noopener', title: 'Open in Apple Music', 'aria-label': `Open ${t.title} in Apple Music` }, '↗'))));
        sync();
      };
      const play = (k) => {
        const ts = tracksOf(band);
        if (!ts.length) return;
        cur = (k + ts.length) % ts.length;
        Music.last = { band, k: cur };
        Music.play(ts[cur]);
      };
      const go = (d) => { if (cat) play((cur < 0 ? Music.last.k : cur) + d); };
      playBtn.addEventListener('click', () => {
        if (!cat) return;
        if (Music.track) Music.toggle(); else play(0);
      });
      Content.bands.forEach((b, k) => bandsEl.append(h('button', {
        class: 'band', role: 'tab', style: `--band:var(--${b.color})`,
        onclick: () => { showBand(k); play(0); },
      }, b.name)));
      const off = Music.on((type) => {
        if (type === 'ended' && cat) {
          const n = tracksOf(band).length;
          if (cur >= 0 && cur < n - 1) { play(cur + 1); return; }
        }
        if (type === 'error') label.textContent = 'TAPE JAMMED · TRY ANOTHER';
        else sync();
      });
      w.cleanup.push(off);

      list.append(h('li', {}, h('p', { class: 'muted small center' }, 'Loading tapes…')));
      Music.catalog().then((c) => { cat = c; if (Music.track) cur = Music.last.k; showBand(band); })
        .catch(() => list.replaceChildren(h('li', {}, h('p', { class: 'muted small center' }, 'Couldn’t reach iTunes. Try again in a bit.'))));
      sync();

      // Equalizer + tape progress
      const vx = viz.getContext('2d');
      let raf;
      const draw = () => {
        vx.fillStyle = P.k;
        vx.fillRect(0, 0, 64, 8);
        Music.levels(16).forEach((v, k) => {
          const hgt = Math.round(v * 8);
          for (let y = 0; y < hgt; y++) {
            vx.fillStyle = y > 5 ? P.r : y > 3 ? P.y : P.l;
            vx.fillRect(k * 4, 7 - y, 3, 1);
          }
        });
        bar.style.width = `${Music.progress() * 100}%`;
        raf = requestAnimationFrame(draw);
      };
      draw();
      w.cleanup.push(() => cancelAnimationFrame(raf));
    },
    onClose() { Music.pause(); },
  });

  // ---------------- Mail ----------------
  register({
    id: 'mail', title: 'Mail', dockLabel: 'Contact', icon: 'mail', accent: 'var(--e)', dock: 8,
    w: 560, h: 520, fx: 0.5, fy: 0.3, minW: 320, fit: true,
    render(body, w) {
      body.classList.add('mail', 'pad');
      const field = (label, attrs) => h('label', {}, h('span', {}, label), h('input', attrs));
      const send = h('button', { class: 'btn primary', type: 'submit' }, 'Send ✉');
      const check = h('div', { class: 'captcha' });
      const form = h('form', { class: 'compose' },
        field('To:', { value: 'Dan Berman', readonly: true, tabindex: -1 }),
        field('Name:', { name: 'name', placeholder: 'Your name', autocomplete: 'name', required: true, maxlength: 100 }),
        field('From:', { name: 'email', type: 'email', placeholder: 'you@example.com', autocomplete: 'email', required: true, maxlength: 200 }),
        h('textarea', { name: 'message', rows: 7, placeholder: 'Say hello, ask a question, or tell me your best dad joke.', required: true, maxlength: 5000 }),
        // Honeypot: hidden from people, irresistible to bots.
        h('input', { name: 'website', class: 'hp', tabindex: -1, autocomplete: 'off', 'aria-hidden': 'true' }),
        h('div', { class: 'btn-row' }, check, send),
      );

      // Cloudflare Turnstile proves the sender is human. Its script loads only
      // when Mail opens. It usually passes without a click; when it does want
      // one, the box appears beside the Send button.
      const local = !/(^|\.)danosaur\.(com|pages\.dev)$/.test(location.hostname);
      const SITEKEY = local ? '1x00000000000000000000AA' : '0x4AAAAAAGe14p-L3jAMpX8i'; // test key always passes
      let widget = null, token = '', waiting = null;
      const gotToken = (t) => { token = t; waiting?.(t); waiting = null; };
      const mount = () => {
        if (!check.isConnected || widget !== null) return;
        widget = turnstile.render(check, {
          sitekey: SITEKEY, action: 'contact', theme: 'light', appearance: 'interaction-only',
          callback: gotToken, 'expired-callback': () => { token = ''; }, 'error-callback': () => { token = ''; },
        });
      };
      if (window.turnstile) mount();
      else {
        window.onTurnstileLoad = mount; // the newest Mail window, if it was reopened mid-load
        if (!document.getElementById('turnstile-js')) document.head.append(h('script', { id: 'turnstile-js', async: true, src: 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit&onload=onTurnstileLoad' }));
      }
      w.cleanup.push(() => { if (widget !== null) try { turnstile.remove(widget); } catch { /* gone */ } });
      // A token, waiting up to 20 s for Turnstile to finish if it hasn't yet.
      const getToken = () => token ? Promise.resolve(token) : new Promise((res, rej) => {
        waiting = res;
        setTimeout(() => rej(new Error('timeout')), 20000);
      });

      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const data = Object.fromEntries(new FormData(form));
        send.disabled = true;
        send.textContent = 'Sending…';
        let err = null;
        try {
          data.token = await getToken().catch(() => { throw new Error('The human check didn’t finish. Please try again.'); });
          const r = await fetch('/api/contact', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(data) });
          const j = await r.json().catch(() => ({ ok: false, error: 'The mail server is having a moment. Please try again later.' }));
          if (!j.ok) err = j.error;
        } catch (x) { err = x.message.startsWith('The') ? x.message : 'Couldn’t reach the mail server. Check your connection and try again.'; }
        // Tokens are single-use: get a fresh one for the next send.
        token = '';
        if (widget !== null) try { turnstile.reset(widget); } catch { /* gone */ }
        send.disabled = false;
        send.textContent = 'Send ✉';
        if (err) return dialog({ title: 'Not sent', icon: 'mail', text: err });
        form.reset();
        dialog({ title: 'Message sent', icon: 'mail', text: 'Thanks! Your message is on its way to Dan, and he’ll get back to you soon.' });
      });

      body.append(
        h('div', { class: 'socials' },
          ext(C.links.linkedin, 'LinkedIn ↗'),
          ext(C.links.instagram, 'Instagram ↗'),
          ext(C.links.github, 'GitHub ↗')),
        form,
      );
    },
  });

  // ---------------- Terminal ----------------
  register({
    id: 'terminal', title: 'Terminal', icon: 'terminal', accent: 'var(--l)', dock: 7,
    w: 640, h: 420, fx: 0.35, fy: 0.45, bodyClass: 'dark', keepOnEsc: true, minW: 320,
    render(body, w) {
      body.classList.add('term');
      const out = h('div', { class: 'term-out', role: 'log', 'aria-live': 'polite' });
      const input = h('input', { class: 'term-in', 'data-autofocus': '', 'aria-label': 'Terminal input', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false' });
      const promptEl = h('span', { class: 'term-prompt' });
      body.append(out, h('div', { class: 'term-line' }, promptEl, input));
      body.addEventListener('click', () => { if (!getSelection().toString()) input.focus(); });

      let cwd = '~';
      const hist = [];
      let hi = 0;
      const setPrompt = () => { promptEl.textContent = `guest@danosaur:${cwd}$ `; };
      const print = (text = '', cls) => { out.append(h('div', { class: 'term-row ' + (cls || '') }, text)); };
      const printLink = (label, fn) => { out.append(h('div', { class: 'term-row' }, h('button', { class: 'term-link', onclick: fn }, label))); };

      const cats = ['people', 'places', 'things', 'space'];
      const FS = {
        '~': ['README.txt', 'about.txt', 'resume/', 'photos/', 'values.txt', 'jokes.txt', 'contact.txt'],
        '~/resume': C.jobs.map((j) => `${j.id}.txt`),
        '~/photos': cats.map((c) => c + '/'),
      };
      cats.forEach((c) => { FS[`~/photos/${c}`] = C.photos.filter((p) => p.cat === c).map((p) => p.file); });

      const resolve = (p = '') => {
        if (!p || p === '~') return '~';
        let parts = (p.startsWith('~') ? p : `${cwd}/${p}`).split('/').filter(Boolean);
        const outp = [];
        for (const s of parts) {
          if (s === '.') continue;
          if (s === '..') { if (outp.length > 1) outp.pop(); continue; }
          outp.push(s);
        }
        return outp.join('/').replace(/\/$/, '') || '~';
      };
      const readFile = (path) => {
        const name = path.split('/').pop();
        const dir = path.slice(0, -(name.length + 1)) || '~';
        if (!FS[dir]?.includes(name)) return null;
        if (dir === '~/resume') {
          const j = C.jobs.find((x) => `${x.id}.txt` === name);
          return [`# ${j.company}`, ...j.roles.flatMap((r) => ['', `## ${r.title} (${r.dates})`, ...r.bullets.map((b) => `- ${b}`)])].join('\n');
        }
        if (dir.startsWith('~/photos')) return { photo: name };
        switch (name) {
          case 'README.txt': return 'Welcome to DanOSaur! Type `help` for commands, or `open about` to meet Dan.';
          case 'about.txt': return C.bio.join('\n\n');
          case 'values.txt': return C.values.map((v) => `* ${v.title}\n${v.bullets.map((b) => `  - ${b}`).join('\n')}`).join('\n\n');
          case 'jokes.txt': { const j = C.jokes[Math.floor(Math.random() * C.jokes.length)]; return `${j.q}\n${j.a}`; }
          case 'contact.txt': return `LinkedIn:  ${C.links.linkedin}\nInstagram: ${C.links.instagram}\nGitHub:    ${C.links.github}\nOr type: open mail`;
          default: return null;
        }
      };

      const appAliases = { about: 'about', resume: 'resume', photos: 'photos', lightbox: 'photos', telescope: 'telescope', music: 'music', tapedeck: 'music', mail: 'mail', contact: 'mail', values: 'values', prefs: 'values', terminal: 'terminal', dino: 'blaster', game: 'blaster', blaster: 'blaster', trash: 'trash', readme: 'readme', finder: 'finder' };

      const cmds = {
        help() {
          print('DanOSaur shell (dadsh). Commands:');
          [['ls [dir]', 'list files'], ['cd <dir>', 'change directory'], ['cat <file>', 'print a file'], ['open <app|file>', 'open an app (about, resume, photos, telescope, music, mail, values, game)'],
            ['whoami', 'who are you?'], ['neofetch', 'system info'], ['joke', 'a dad joke, freshly brewed'], ['clear', 'clear the screen'], ['history', 'command history']]
            .forEach(([c, d]) => print(`  ${c.padEnd(18)}${d}`));
          print('There are a few more. Chase rabbits.', 'dim');
        },
        ls(args) {
          const all = args.includes('-a') || args.includes('-la');
          const target = resolve(args.filter((a) => !a.startsWith('-'))[0] || '.');
          const items = FS[target];
          if (!items) return print(`ls: ${target}: No such file or directory`, 'err');
          print([...(all && target === '~' ? ['.', '..', '.secrets'] : []), ...items].join('   '));
        },
        cd(args) {
          const target = resolve(args[0] || '~');
          if (!FS[target]) return print(`cd: no such directory: ${args[0]}`, 'err');
          cwd = target;
          setPrompt();
        },
        pwd() { print(cwd.replace('~', '/home/guest')); },
        cat(args) {
          if (!args[0]) return print('cat: missing file. Meow?', 'err');
          if (args[0].includes('.secrets')) return print('cat: .secrets: Permission denied. Nice try though. 🔒', 'err');
          const f = readFile(resolve(args[0]));
          if (f == null) return print(`cat: ${args[0]}: No such file`, 'err');
          if (f.photo) { print(`cat: ${args[0]}: binary file. Try: open ${args[0]}`, 'err'); return; }
          f.split('\n').forEach((l) => print(l));
        },
        open(args) {
          const a = (args[0] || '').toLowerCase();
          if (!a) return print('open: what should I open? Try `open about`', 'err');
          if (appAliases[a]) { open(appAliases[a]); return print(`Opening ${DanOS.apps[appAliases[a]].title}…`); }
          const f = readFile(resolve(args[0]));
          // A photo path, or just a photo's name from any directory.
          const name = f?.photo || a.split('/').pop();
          const p = C.photos.find((x) => x.file === name || x.file === `${name}.jpg`);
          if (p) {
            open(p.cat === 'space' ? 'telescope' : 'photos', { cat: p.cat, file: p.file });
            return print(`Opening ${p.file}…`);
          }
          const job = C.jobs.find((j) => resolve(args[0]).endsWith(`${j.id}.txt`));
          if (job) { open('resume', { job: job.id }); return print(`Opening ${job.company}…`); }
          print(`open: can’t open ${args[0]}`, 'err');
        },
        whoami() { print('guest. But the person behind this machine is Dan Berman: IT leader, musician, photographer, space nerd, dad.'); },
        neofetch() {
          const years = yearsInIT();
          const art = [
            '               __   ',
            '              / _)  ',
            '     .-^^^-/ /     ',
            '  __/       /      ',
            ' <__.|_|-|_|       ',
            '                   ',
            '                   ',
            '                   ',
          ];
          const info = [
            'dan@danosaur', '------------', 'OS: DanOSaur 26.12 "Cretaceous"', 'Host: Dan Berman',
            'Kernel: Head of IT @ SandboxAQ', `Uptime: ${years} years in IT`, 'Shell: dadsh (jokes enabled)',
            'Packages: Okta, Jamf, Python, Ruby, ☕',
          ];
          art.forEach((l, k) => print(l + '  ' + (info[k] || ''), k < 5 ? 'green' : ''));
        },
        joke() {
          const j = C.jokes[Math.floor(Math.random() * C.jokes.length)];
          print(j.q);
          setTimeout(() => { print(j.a, 'green'); out.scrollTop = out.scrollHeight; }, 900);
        },
        clear() { out.replaceChildren(); },
        history() { hist.forEach((c, k) => print(`  ${String(k + 1).padStart(3)}  ${c}`)); },
        date() { print(new Date().toString()); },
        uptime() { print(`up ${yearsInIT()} years in IT, load average: coffee, coffee, coffee`); },
        echo(args) { print(args.join(' ')); },
        sudo(args) {
          if (args.join(' ').includes('make me a sandwich')) return print('Okay. 🥪');
          print('guest is not in the sudoers file. This incident will be reported (to Dan, who will laugh).', 'err');
        },
        rm(args) { print(args.includes('-rf') ? 'rm: Nice try. DanOSaur has backups. Dan is an IT person.' : 'rm: Permission denied', 'err'); },
        man(args) { if (args[0] === 'dan') { print('DAN(1)'); print('NAME:  dan - IT leader, musician, photographer, space nerd'); print('BUGS:  Tells dad jokes. Will not be fixed.'); } else print(`No manual entry for ${args[0] || 'nothing'}`); },
        ping(args) { const host = args[0] || 'dan'; print(`PING ${host}: 64 bytes, time=1 dad joke`); },
        coffee() { print('☕ Brewing… Error 418: I’m a teapot.'); },
        top() {
          if (!DanOS.dan) {
            print('  PID  COMMAND         %CPU  STATE');
            [['1', 'dadjokes', '99.9', 'running'], ['42', 'coffee', '87.3', 'brewing'], ['88', 'telescope', '12.0', 'waiting for clear skies'],
              ['404', 'motivation', '0.0', 'not found'], ['418', 'teapot', '0.0', 'short and stout']]
              .forEach(([pid, c, cpu, st]) => print(`  ${pid.padStart(3)}  ${c.padEnd(14)}  ${cpu.padStart(4)}  ${st}`));
            return;
          }
          // Dan mode: the real numbers (js/activity.js has the full picture).
          print('Fetching the last 7 days…', 'dim');
          fetch('/admin/stats?days=7', { redirect: 'manual', cache: 'no-store' })
            .then((r) => (r.ok ? r.json() : Promise.reject(new Error('session expired'))))
            .then((d) => {
              const apps = Array.isArray(d.apps) ? d.apps : [];
              const opens = apps.reduce((n, a) => n + a.opens, 0);
              print(`Visits: ${d.visits.error ? '?' : d.visits.total}   App opens: ${opens}   Messages: ${d.messages.inRange ?? '?'}`, 'green');
              print('  PID  APP              OPENS  %PHONE');
              apps.forEach((a, k) => print(`  ${String(k + 1).padStart(3)}  ${(DanOS.apps[a.app]?.title || a.app).padEnd(15)}  ${String(a.opens).padStart(5)}  ${String(Math.round((a.phone / a.opens) * 100)).padStart(5)}%`));
              printLink('  Open Activity Monitor', () => open('activity'));
              out.scrollTop = out.scrollHeight;
            })
            .catch((e) => print(`top: ${e.message}. Restart and log in as Dan again.`, 'err'));
        },
        play() { open('blaster'); print('Launching Ticket Blaster…'); },
        dino() { cmds.play(); },
        hire() { open('mail'); print('Excellent idea. Opening Mail…'); },
        exit() { DanOS.close('terminal'); },
        extinct() { print('Initiating extinction-level event… ☄️', 'err'); setTimeout(() => window.Extinction?.start(), 600); },
        apps() { Object.values(DanOS.apps).filter((a) => !a.secret || DanOS.dan).forEach((a) => printLink(`  ${a.title}`, () => open(a.id))); },
      };

      const run = (line) => {
        print(promptEl.textContent + line, 'echo');
        const trimmed = line.trim();
        if (!trimmed) return;
        hist.push(trimmed);
        hi = hist.length;
        const [cmd, ...args] = trimmed.split(/\s+/);
        if (cmd === 'hire' && args[0] === 'dan') return cmds.hire();
        const fn = cmds[cmd.toLowerCase()];
        if (fn) fn(args);
        else print(`dadsh: command not found: ${cmd}. Try \`help\`.`, 'err');
      };

      // Bash-style Tab completion: one Tab fills in as much as is unambiguous,
      // a second Tab lists the choices. Paths work from any directory.
      let tabbed = false;
      const ARGS = { man: ['dan'], hire: ['dan'], ping: ['dan', 'danosaur.com'] };
      const complete = () => {
        const v = input.value;
        const cut = v.search(/\S*$/);
        const word = v.slice(cut);
        const before = v.slice(0, cut).trim().split(/\s+/).filter(Boolean);
        const cmd = (before[0] || '').toLowerCase();
        const slash = word.lastIndexOf('/') + 1;
        const dirPart = word.slice(0, slash), base = word.slice(slash);
        let pool;
        if (!before.length) pool = Object.keys(cmds);
        else if (ARGS[cmd]) pool = ARGS[cmd];
        else {
          const dir = dirPart ? resolve(dirPart) : cwd;
          pool = [...(FS[dir] || [])];
          if (cmd === 'cd' || cmd === 'ls') pool = pool.filter((x) => x.endsWith('/'));
          if (cmd === 'cat' && dir === '~' && base.startsWith('.')) pool.push('.secrets');
          // open handles apps, photos and résumé files, not the text files in ~.
          if (cmd === 'open' && dir === '~') pool = pool.filter((x) => !x.endsWith('.txt'));
          if (cmd === 'open' && !dirPart) {
            const apps = Object.keys(appAliases);
            pool = [...pool.filter((x) => !apps.includes(x.replace(/\/$/, ''))), ...apps, ...C.photos.map((p) => p.file)];
          }
        }
        const matches = [...new Set(pool)].filter((x) => x.toLowerCase().startsWith(base.toLowerCase())).sort();
        if (!matches.length) return;
        if (matches.length === 1) {
          const m = matches[0];
          input.value = v.slice(0, cut) + dirPart + m + (m.endsWith('/') ? '' : ' ');
          return;
        }
        // Several matches: extend to their longest shared prefix...
        let n = 0;
        while (matches.every((m) => m[n] && m[n].toLowerCase() === matches[0][n].toLowerCase())) n++;
        if (n > base.length) { input.value = v.slice(0, cut) + dirPart + matches[0].slice(0, n); tabbed = true; return; }
        // ...and list them on the second Tab.
        if (tabbed) {
          print(promptEl.textContent + v, 'echo');
          print(matches.join('   '), 'dim');
          out.scrollTop = out.scrollHeight;
        }
        tabbed = true;
      };

      input.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') { run(input.value); input.value = ''; out.scrollTop = out.scrollHeight; }
        else if (e.key === 'ArrowUp') { if (hi > 0) input.value = hist[--hi]; e.preventDefault(); }
        else if (e.key === 'ArrowDown') { input.value = hi < hist.length - 1 ? hist[++hi] : (hi = hist.length, ''); e.preventDefault(); }
        else if (e.key === 'Tab') { e.preventDefault(); complete(); }
        else if (e.key === 'l' && e.ctrlKey) { e.preventDefault(); cmds.clear(); }
        if (e.key !== 'Tab') tabbed = false;
      });

      setPrompt();
      print('Last login: just now on ttys000');
      print('Welcome to DanOSaur. Type `help` to get started.', 'green');
    },
  });

  // ---------------- Trash (dad jokes) ----------------
  register({
    id: 'trash', title: 'Trash', icon: 'trash', accent: 'var(--G)', dock: 99,
    w: 480, h: 420, fx: 0.85, fy: 0.6,
    render(body) {
      body.classList.add('trashcan');
      const items = h('div', { class: 'files' }, C.jokes.map((j) =>
        h('button', {
          class: 'file',
          onclick: async () => {
            const ask = j.ask || 'Why?';
            const r = await dialog({ title: j.file, text: j.q, icon: 'readme', buttons: ['Close', ask] });
            if (r === ask) dialog({ title: j.file, text: j.a, icon: 'logoM', buttons: ['Groan'] });
          },
        }, Sprites.img('readme', 2, ''), h('span', {}, j.file))));
      body.append(
        h('div', { class: 'lb-bar' },
          h('span', { class: 'muted' }, `${C.jokes.length} items (dad jokes)`),
          h('button', { class: 'btn small', onclick: () => dialog({ title: 'Can’t empty Trash', text: 'These jokes are recyclable. Dan reuses them daily.', icon: 'trash' }) }, 'Empty Trash')),
        items,
      );
    },
  });

  // ---------------- dan.vcf (business card) ----------------
  register({
    id: 'card', title: 'dan.vcf', deskLabel: 'dan.vcf', icon: 'card', accent: 'var(--B)', desktop: 4,
    w: 520, h: 540, fx: 0.8, fy: 0.3, minW: 320,
    render(body, w, args) {
      body.classList.add('pad', 'vcard');
      if (typeof qrcode === 'undefined') { // the QR library loads on first open, not with the page
        body.append(h('p', { class: 'muted' }, 'Loading…'));
        const s = h('script', { src: 'js/vendor/qrcode.js' });
        s.onload = () => { if (!body.isConnected) return; body.replaceChildren(); this.render(body, w, args); };
        document.head.append(s);
        return;
      }
      const job = C.jobs.find((j) => j.end == null) || C.jobs[0];
      const title = job.roles[0].title;
      // Every code uses the same QR version, so they all render the same size.
      const build = (url, type) => { const q = qrcode(type, 'M'); q.addData(url); q.make(); return q; };
      const qrType = Math.max(...DanOS.socials().map((s) => {
        for (let t = 1; t <= 10; t++) { try { build(s.url, t); return t; } catch { /* too small */ } }
        return 10;
      }));
      const qr = (url) => {
        const q = build(url, qrType);
        const n = q.getModuleCount(), m = 2; // quiet zone
        const cv = h('canvas', { class: 'px qr', width: n + m * 2, height: n + m * 2, 'aria-hidden': 'true' });
        const x = cv.getContext('2d');
        x.fillStyle = Sprites.PAL.w;
        x.fillRect(0, 0, cv.width, cv.height);
        x.fillStyle = Sprites.PAL.k;
        for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) x.fillRect(c + m, r + m, 1, 1);
        cv.style.width = cv.style.height = `${(n + m * 2) * 3}px`;
        return cv;
      };
      const vcf = [
        'BEGIN:VCARD', 'VERSION:3.0', `N:${C.name.split(' ').slice(1).join(' ')};${C.name.split(' ')[0]};;;`, `FN:${C.name}`,
        `TITLE:${title}`, `ORG:${job.company}`, 'URL:https://www.danosaur.com/',
        ...DanOS.socials().map((s) => `X-SOCIALPROFILE;type=${s.key}:${s.url}`),
        'END:VCARD',
      ].join('\r\n');
      const save = () => {
        const a = h('a', { href: URL.createObjectURL(new Blob([vcf], { type: 'text/vcard' })), download: 'dan-berman.vcf' });
        document.body.append(a);
        a.click();
        setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
      };
      body.append(
        h('div', { class: 'biz' },
          h('div', { class: 'biz-top' },
            Sprites.img('logoM', 2, ''),
            h('div', {},
              h('div', { class: 'biz-name' }, C.name),
              h('div', {}, `${title}, ${job.company}`),
              h('div', { class: 'muted small' }, 'IT leader · musician · photographer · space nerd'))),
          h('div', { class: 'biz-links' }, DanOS.socials().map((s) =>
            h('a', { class: 'biz-link', href: s.url, target: '_blank', rel: 'noopener' },
              qr(s.url), h('span', {}, Sprites.img(s.icon, 2, ''), s.label))))),
        h('p', { class: 'muted small center' }, 'Scan a code with your phone, or click it.'),
        h('div', { class: 'btn-row center-row' },
          h('button', { class: 'btn primary', onclick: save }, 'Save contact (.vcf)'),
          h('button', { class: 'btn', onclick: () => open('mail') }, 'Send a message')),
      );
    },
  });

  // ---------------- Welcome sticky note ----------------
  register({
    id: 'readme', title: 'Welcome.txt', deskLabel: 'Welcome.txt', icon: 'readme', accent: 'var(--o)', desktop: 2,
    winClass: 'sticky', w: 340, h: 380, fit: true, fx: 0.92, fy: 0.08, minW: 260,
    render(body) {
      body.classList.add('note', 'pad');
      body.append(
        h('h2', {}, 'Welcome to DanOSaur!'),
        h('p', {}, 'Hi, I’m Dan. This is my corner of the internet, dressed up as a tiny pixel computer.'),
        h('ul', {},
          ...(DanOS.isMobile()
            ? [h('li', {}, 'Tap icons in the dock to open apps.')]
            : [h('li', {}, 'Click icons in the dock to open apps.'), h('li', {}, 'Drag windows by their title bars.')]),
          h('li', {}, 'Open the Terminal and type ', h('code', {}, 'help'), '.')),
        h('p', { class: 'note-links' },
          h('button', { class: 'linklike', onclick: () => open('about') }, 'About me'), ' · ',
          h('button', { class: 'linklike', onclick: () => open('resume') }, 'Résumé'), ' · ',
          h('button', { class: 'linklike', onclick: () => open('mail') }, 'Contact')),
      );
    },
  });

  // ---------------- DanOSaur HD (Finder of all apps) ----------------
  register({
    id: 'finder', title: 'DanOSaur HD', icon: 'hd', desktop: 1,
    w: 520, h: 360, fx: 0.5, fy: 0.4,
    render(body) {
      body.classList.add('pad');
      body.append(h('div', { class: 'files big' }, DanOS.order.filter((id) => id !== 'finder' && (!DanOS.apps[id].secret || DanOS.dan)).map((id) => {
        const a = DanOS.apps[id];
        return h('button', { class: 'file', onclick: () => open(id) }, Sprites.img(a.icon, 3, ''), h('span', {}, a.title));
      })));
    },
  });
})();
