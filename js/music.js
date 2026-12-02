// Tiny Web Audio chiptune player. Notes are written as "C5:2 r:1 ..."
// where the number is a length in eighth notes (8 per bar).
window.Music = (() => {
  let ctx, master, analyser, timer;
  const voicesState = [];
  const api = { tracks: [], current: 0, playing: false };

  const NOTE = { C: 0, 'C#': 1, D: 2, 'D#': 3, E: 4, F: 5, 'F#': 6, G: 7, 'G#': 8, A: 9, 'A#': 10, B: 11 };
  const freq = (n) => {
    const m = /^([A-G]#?)(\d)$/.exec(n);
    return 440 * Math.pow(2, (12 * (+m[2] + 1) + NOTE[m[1]] - 69) / 12);
  };
  const parse = (s) => s.trim().split(/\s+/).map((t) => { const [n, l] = t.split(':'); return [n, +(l || 1)]; });
  const rep = (s, n) => Array(n).fill(s).join(' ');

  function ensure() {
    if (ctx) return;
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain();
    master.gain.value = 0.5;
    analyser = ctx.createAnalyser();
    analyser.fftSize = 64;
    master.connect(analyser);
    analyser.connect(ctx.destination);
  }

  let noiseBuf;
  function noise() {
    if (!noiseBuf) {
      noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 0.2, ctx.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    const s = ctx.createBufferSource();
    s.buffer = noiseBuf;
    return s;
  }

  function tone(f, t, dur, wave, vol) {
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = wave;
    o.frequency.value = f;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.005);
    g.gain.setValueAtTime(vol * 0.7, t + Math.min(0.05, dur * 0.3));
    g.gain.linearRampToValueAtTime(0, t + dur * 0.95);
    o.connect(g).connect(master);
    o.start(t);
    o.stop(t + dur);
  }

  function drum(kind, t) {
    if (kind === 'k') {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.frequency.setValueAtTime(150, t);
      o.frequency.exponentialRampToValueAtTime(40, t + 0.12);
      g.gain.setValueAtTime(0.5, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
      o.connect(g).connect(master);
      o.start(t); o.stop(t + 0.16);
    } else {
      const s = noise(), g = ctx.createGain(), f = ctx.createBiquadFilter();
      f.type = 'highpass';
      f.frequency.value = kind === 'h' ? 7000 : 1500;
      const len = kind === 'h' ? 0.04 : 0.12;
      g.gain.setValueAtTime(kind === 'h' ? 0.12 : 0.25, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + len);
      s.connect(f).connect(g).connect(master);
      s.start(t); s.stop(t + len);
    }
  }

  function schedule() {
    const t = api.tracks[api.current];
    const eighth = 30 / t.bpm;
    const ahead = ctx.currentTime + 0.15;
    for (const v of voicesState) {
      while (v.next < ahead) {
        const [n, len] = v.notes[v.i];
        const dur = len * eighth;
        if (n !== 'r') {
          if (v.wave === 'drums') drum(n, v.next);
          else tone(freq(n), v.next, dur, v.wave, v.vol);
        }
        v.next += dur;
        v.i = (v.i + 1) % v.notes.length;
      }
    }
  }

  api.play = (k = api.current) => {
    ensure();
    ctx.resume();
    api.pause();
    api.current = k;
    const t = api.tracks[k];
    const start = ctx.currentTime + 0.05;
    voicesState.length = 0;
    for (const v of t.voices) voicesState.push({ ...v, notes: parse(v.notes), i: 0, next: start });
    api.playing = true;
    timer = setInterval(schedule, 40);
    schedule();
  };

  api.pause = () => {
    clearInterval(timer);
    api.playing = false;
    if (master) {
      // Cut any already-scheduled notes.
      const old = master;
      old.gain.setValueAtTime(0, ctx.currentTime);
      master = ctx.createGain();
      master.gain.value = 0.5;
      master.connect(analyser);
      setTimeout(() => old.disconnect(), 400);
    }
  };

  api.levels = (n) => {
    if (!analyser || !api.playing) return Array(n).fill(0);
    const data = new Uint8Array(analyser.frequencyBinCount);
    analyser.getByteFrequencyData(data);
    return Array.from({ length: n }, (_, i) => data[i + 1] / 255);
  };

  // Boot chime: a warm major arpeggio.
  api.chime = () => {
    try {
      ensure();
      ctx.resume();
      const t = ctx.currentTime + 0.05;
      ['C4', 'E4', 'G4', 'C5', 'E5'].forEach((n, i) => tone(freq(n), t + i * 0.06, 1.6 - i * 0.1, 'triangle', 0.18));
      tone(freq('C3'), t, 1.8, 'square', 0.05);
    } catch { /* no audio */ }
  };

  // ---- Tracks ----
  const bassBar = (root) => rep(`${root}2:2 ${root}3:2`, 2);
  api.tracks = [
    {
      title: 'Boot Sequence', length: '0:15', bpm: 132,
      voices: [
        { wave: 'square', vol: 0.09, notes: 'C5:2 E5:2 G5:2 E5:2  F5:2 A5:2 C6:4  B5:2 G5:2 D5:2 G5:2  C6:6 r:2  A5:2 F5:2 C5:2 F5:2  G5:2 E5:2 C5:4  D5:2 F5:2 A5:2 B5:2  C6:6 r:2' },
        { wave: 'triangle', vol: 0.22, notes: ['C', 'F', 'G', 'C', 'F', 'C', 'G', 'C'].map(bassBar).join(' ') },
        { wave: 'drums', notes: rep('k:2 h:2 s:2 h:2', 8) },
      ],
    },
    {
      title: 'Andromeda Lullaby', length: '0:23', bpm: 84,
      voices: [
        { wave: 'square', vol: 0.04, notes: rep('A4 C5 E5 C5 A4 C5 E5 C5  F4 A4 C5 A4 F4 A4 C5 A4  G4 C5 E5 C5 G4 C5 E5 C5  G4 B4 D5 B4 G4 B4 D5 B4', 2) },
        { wave: 'triangle', vol: 0.2, notes: 'E5:8 F5:8 E5:4 G5:4 D5:8 A5:8 F5:6 E5:2 E5:4 C5:4 B4:8' },
        { wave: 'triangle', vol: 0.18, notes: rep('A2:8 F2:8 C3:8 G2:8', 2) },
      ],
    },
    {
      title: 'Dad Joke Blues', length: '0:24', bpm: 120,
      voices: (() => {
        const walk = { C: 'C3 E3 G3 A3 A#3 A3 G3 E3', F: 'F3 A3 C4 D4 D#4 D4 C4 A3', G: 'G3 B3 D4 E4 F4 E4 D4 B3' };
        const riff = { C: 'C5 D#5 E5:2 G5:2 r:2', F: 'F5 G#5 A5:2 C6:2 r:2', G: 'G5 A#5 B5:2 D6:2 r:2' };
        const form = ['C', 'C', 'C', 'C', 'F', 'F', 'C', 'C', 'G', 'F', 'C', 'G'];
        return [
          { wave: 'square', vol: 0.07, notes: form.map((c) => riff[c]).join(' ') },
          { wave: 'triangle', vol: 0.22, notes: form.map((c) => walk[c]).join(' ') },
          { wave: 'drums', notes: rep('k:2 h:1 h:1 s:2 h:2', 12) },
        ];
      })(),
    },
  ];

  return api;
})();
