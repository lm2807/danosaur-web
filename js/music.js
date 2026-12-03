// DanOSaur audio: the boot chime (Web Audio) and the Tapedeck player, which
// streams Apple's 30-second iTunes previews of Dan's favorite bands.
// Apple's rules for previews: stream them from Apple (never download or
// re-host), credit iTunes, and link each track to its store page.
window.Music = (() => {
  let ctx, analyser, audio, live = false;
  const api = { playing: false, track: null, last: { band: 0, k: 0 } };
  const listeners = new Set();
  const emit = (type) => listeners.forEach((f) => f(type));
  api.on = (f) => { listeners.add(f); return () => listeners.delete(f); };

  function ensure() {
    if (ctx) return;
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    analyser = ctx.createAnalyser();
    analyser.fftSize = 256;
    analyser.smoothingTimeConstant = 0.55;
    analyser.minDecibels = -90; // a wide window, so loud masters don't pin every bar
    analyser.maxDecibels = -10;
    analyser.connect(ctx.destination);
  }

  // ---------- Boot chime ----------
  const NOTE = { C: 0, 'C#': 1, D: 2, 'D#': 3, E: 4, F: 5, 'F#': 6, G: 7, 'G#': 8, A: 9, 'A#': 10, B: 11 };
  const freq = (n) => {
    const m = /^([A-G]#?)(\d)$/.exec(n);
    return 440 * Math.pow(2, (12 * (+m[2] + 1) + NOTE[m[1]] - 69) / 12);
  };
  function tone(f, t, dur, wave, vol) {
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = wave;
    o.frequency.value = f;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.005);
    g.gain.setValueAtTime(vol * 0.7, t + Math.min(0.05, dur * 0.3));
    g.gain.linearRampToValueAtTime(0, t + dur * 0.95);
    o.connect(g).connect(ctx.destination);
    o.start(t);
    o.stop(t + dur);
  }
  api.chime = () => {
    try {
      ensure();
      ctx.resume();
      const t = ctx.currentTime + 0.05;
      ['C4', 'E4', 'G4', 'C5', 'E5'].forEach((n, i) => tone(freq(n), t + i * 0.06, 1.6 - i * 0.1, 'triangle', 0.18));
      tone(freq('C3'), t, 1.8, 'square', 0.05);
    } catch { /* no audio */ }
  };

  // ---------- Catalog (iTunes lookup) ----------
  let catalog = null;
  api.catalog = () => catalog || (catalog = (async () => {
    const KEY = 'danos.music.catalog';
    try {
      const c = JSON.parse(sessionStorage.getItem(KEY));
      if (c && Date.now() - c.at < 6 * 3600e3) return c.data;
    } catch { /* no cache */ }
    const ids = Content.bands.flatMap((b) => b.tracks);
    const r = await fetch(`https://itunes.apple.com/lookup?id=${ids.join(',')}&entity=song&country=US`);
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    const data = {};
    for (const t of (await r.json()).results) {
      if (!t.previewUrl) continue;
      data[t.trackId] = {
        id: t.trackId, title: t.trackName, artist: t.artistName, album: t.collectionName,
        preview: t.previewUrl, url: t.trackViewUrl, art: t.artworkUrl100,
      };
    }
    try { sessionStorage.setItem(KEY, JSON.stringify({ at: Date.now(), data })); } catch { /* private mode */ }
    return data;
  })().catch((e) => { catalog = null; throw e; }));

  // ---------- Playback ----------
  // Previews are CORS-enabled, so they normally run through an analyser and
  // the equalizer shows the real music. If that ever fails, fall back to a
  // plain <audio> element and a pretend equalizer.
  function makeAudio(withAnalyser) {
    audio?.pause();
    const a = new Audio();
    a.preload = 'auto';
    live = false;
    if (withAnalyser) {
      try {
        ensure();
        a.crossOrigin = 'anonymous';
        ctx.createMediaElementSource(a).connect(analyser);
        live = true;
      } catch { a.removeAttribute('crossorigin'); }
    }
    const sync = (type) => { api.playing = !a.paused && !a.ended; emit(type); };
    a.addEventListener('play', () => sync('play'));
    a.addEventListener('pause', () => sync('pause'));
    a.addEventListener('ended', () => sync('ended'));
    a.addEventListener('error', () => {
      if (live && api.track) { // retry without the analyser
        makeAudio(false);
        start(api.track);
      } else sync('error');
    });
    audio = a;
    return a;
  }
  function start(track) {
    api.track = track;
    peak = 0.3;
    audio.src = track.preview;
    audio.play().catch(() => {});
    emit('track');
  }
  api.play = (track) => {
    if (!audio) makeAudio(true);
    if (ctx) ctx.resume();
    start(track);
  };
  api.toggle = () => {
    if (!audio || !api.track) return;
    if (audio.paused) { ctx?.resume(); audio.play().catch(() => {}); } else audio.pause();
  };
  api.pause = () => audio?.pause();
  api.progress = () => (audio && audio.duration ? audio.currentTime / audio.duration : 0);

  // Equalizer levels, 0–1, spread over a roughly logarithmic frequency scale.
  let fake = [], peak = 0.3;
  api.levels = (n) => {
    if (!api.playing) return Array(n).fill(0);
    if (live) {
      const data = new Uint8Array(analyser.frequencyBinCount);
      analyser.getByteFrequencyData(data);
      // Bar edges on a log scale from bin 1 up, each bar at least one bin wide.
      const top = data.length * 0.75, edges = [1];
      for (let i = 1; i <= n; i++) edges.push(Math.max(edges[i - 1] + 1, Math.round(Math.pow(top, i / n))));
      const raw = Array.from({ length: n }, (_, i) => {
        let sum = 0;
        for (let j = edges[i]; j < edges[i + 1]; j++) sum += data[j] || 0;
        return sum / (edges[i + 1] - edges[i]) / 255 + (i / n) * 0.1; // lift the treble a little
      });
      // Auto-level: follow the recent peak, so loud and quiet songs both use
      // the whole meter and only the loudest moments reach the top.
      peak = Math.max(peak * 0.997, ...raw, 0.3);
      const ceil = peak + 0.02, floor = peak - 0.5; // only real peaks light the top row
      return raw.map((v) => Math.min(1, Math.max(0, (v - floor) / (ceil - floor))) ** 2.2);
    }
    fake = Array.from({ length: n }, (_, i) => {
      const target = Math.random() * (0.9 - (i / n) * 0.5);
      return (fake[i] || 0) * 0.7 + target * 0.3;
    });
    return fake;
  };

  return api;
})();
