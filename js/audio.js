// All sound is made on the spot with Web Audio, so there are no audio files.
(function (root) {
  const MZ = (root.MZ = root.MZ || {});
  const AC = root.AudioContext || root.webkitAudioContext;

  let ctx = null, fx = null, tune = null, noise = null;
  let stale = false; // the page was hidden, so iPhones may have cut the sound
  const on = { music: true, sfx: true };
  const freq = (n) => 440 * 2 ** ((n - 69) / 12);
  const SCALE = [0, 2, 4, 7, 9]; // major pentatonic: nothing clashes
  const step = (i) => 72 + SCALE[((i % 5) + 5) % 5] + 12 * Math.floor(i / 5);

  function build() {
    if (!AC) return;
    if (ctx) { try { ctx.close(); } catch (e) { /* already closed */ } }
    try { ctx = new AC(); } catch (e) { ctx = null; return; }
    const squash = ctx.createDynamicsCompressor();
    squash.connect(ctx.destination);
    fx = ctx.createGain();
    tune = ctx.createGain();
    fx.connect(squash);
    tune.connect(squash);
    levels();
    noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    nextNote = 0;
    stale = false;
  }

  function levels() {
    if (!ctx) return;
    fx.gain.value = on.sfx ? 0.75 : 0;
    tune.gain.value = on.music ? 0.3 : 0;
  }

  // Must run inside a real tap. Rebuilding is the dependable way back after an
  // iPhone has suspended the page.
  function unlock() {
    if (!ctx || stale || ctx.state === 'closed' || ctx.state === 'interrupted') build();
    if (ctx && ctx.state !== 'running') ctx.resume().catch(() => {});
  }

  function env(out, at, peak, attack, decay) {
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(peak, at + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, at + attack + decay);
    g.connect(out);
    return g;
  }

  function tone(o) {
    const at = ctx.currentTime + (o.wait || 0), len = o.len || 0.2;
    const osc = ctx.createOscillator();
    osc.type = o.type || 'sine';
    osc.frequency.setValueAtTime(o.from, at);
    if (o.to) osc.frequency.exponentialRampToValueAtTime(o.to, at + len);
    osc.connect(env(o.out || fx, at, o.vol || 0.3, o.attack || 0.005, len));
    osc.start(at);
    osc.stop(at + len + 0.1);
  }

  function hiss(o) {
    const at = ctx.currentTime + (o.wait || 0), len = o.len || 0.2;
    const src = ctx.createBufferSource(), f = ctx.createBiquadFilter();
    src.buffer = noise;
    f.type = o.type || 'lowpass';
    f.frequency.setValueAtTime(o.from, at);
    if (o.to) f.frequency.exponentialRampToValueAtTime(o.to, at + len);
    src.connect(f);
    f.connect(env(o.out || fx, at, o.vol || 0.3, 0.004, len));
    src.start(at, Math.random() * 0.5);
    src.stop(at + len + 0.1);
  }

  const bell = (note, wait, vol, len) => {
    tone({ from: freq(note), len: len || 0.5, vol: vol || 0.22, wait, type: 'triangle' });
    tone({ from: freq(note + 12), len: (len || 0.5) * 0.6, vol: (vol || 0.22) * 0.4, wait });
  };

  // A buzzing voice through two moving vowel filters.
  function meow(o) {
    o = o || {};
    const at = ctx.currentTime + (o.wait || 0), len = o.len || 0.5, p = o.pitch || 1;
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    const f = osc.frequency;
    f.setValueAtTime(430 * p, at);
    f.linearRampToValueAtTime(730 * p, at + len * 0.3);
    f.linearRampToValueAtTime((o.sad ? 300 : 460) * p, at + len);
    const out = env(fx, at, o.vol || 0.5, len * 0.18, len * 0.82);
    for (const [a, b, c, q, v] of [[500, 1100, 550, 5, 1], [1500, 2500, 1300, 7, 0.55]]) {
      const bp = ctx.createBiquadFilter(), g = ctx.createGain();
      bp.type = 'bandpass';
      bp.Q.value = q;
      bp.frequency.setValueAtTime(a, at);
      bp.frequency.linearRampToValueAtTime(b, at + len * 0.38);
      bp.frequency.linearRampToValueAtTime(c, at + len);
      g.gain.value = v;
      osc.connect(bp);
      bp.connect(g);
      g.connect(out);
    }
    osc.start(at);
    osc.stop(at + len + 0.1);
  }

  const SOUNDS = {
    tap: () => tone({ from: 620, to: 900, len: 0.08, vol: 0.2 }),
    shoot: () => {
      tone({ from: 300, to: 780, len: 0.1, vol: 0.2, type: 'triangle' });
      hiss({ from: 1800, to: 500, len: 0.07, vol: 0.1 });
    },
    swap: () => { tone({ from: 520, len: 0.07, vol: 0.18 }); tone({ from: 700, len: 0.09, vol: 0.18, wait: 0.06 }); },
    land: () => tone({ from: 980, to: 420, len: 0.06, vol: 0.2, type: 'triangle' }),
    knock: () => tone({ from: 560, to: 240, len: 0.06, vol: 0.13, type: 'triangle' }),
    match: (e) => {
      const base = Math.min(12, e.depth * 2);
      for (let i = 0; i < Math.min(6, e.n); i++) {
        bell(step(base + i), i * 0.045, 0.2, 0.34);
        tone({ from: 500 + i * 90, to: 1300 + i * 120, len: 0.05, vol: 0.12, wait: i * 0.035 });
      }
      if (e.depth >= 2) meow({ pitch: 1.15, len: 0.34, wait: 0.12, vol: 0.4 });
    },
    gap: () => { for (let i = 0; i < 8; i++) bell(step(5 + i), i * 0.03, 0.1, 0.2); },
    streak: () => [7, 9, 12].forEach((n, i) => bell(step(n), i * 0.07, 0.16, 0.3)),
    treat: () => { bell(88, 0, 0.26, 0.2); bell(93, 0.09, 0.28, 0.6); meow({ pitch: 1.3, len: 0.3, wait: 0.2, vol: 0.35 }); },
    treatShown: () => { bell(84, 0, 0.09, 0.3); bell(91, 0.1, 0.09, 0.4); },
    power: (e) => {
      if (e.kind === 'bomb') {
        hiss({ from: 2400, to: 90, len: 0.6, vol: 0.75 });
        tone({ from: 170, to: 38, len: 0.5, vol: 0.7 });
      } else if (e.kind === 'back') tone({ from: 1100, to: 220, len: 0.5, vol: 0.2, type: 'sawtooth' });
      else if (e.kind === 'slow') tone({ from: 700, to: 180, len: 0.7, vol: 0.26, type: 'triangle' });
      else tone({ from: 400, to: 1900, len: 0.35, vol: 0.2, type: 'triangle' });
    },
    full: () => { [0, 2, 4, 5, 7, 9, 10].forEach((n, i) => bell(step(n), i * 0.08, 0.24, 0.6)); meow({ wait: 0.55, vol: 0.5 }); },
    round: () => { [0, 2, 4, 7].forEach((n, i) => bell(step(n), i * 0.09, 0.24, 0.5)); },
    won: () => { [0, 2, 4, 5, 4, 5, 7, 10].forEach((n, i) => bell(step(n), i * 0.11, 0.24, 0.7)); meow({ pitch: 1.1, wait: 0.95, vol: 0.5 }); },
    lost: () => { [7, 5, 4, 2, 0].forEach((n, i) => bell(step(n) - 12, i * 0.13, 0.22, 0.5)); meow({ sad: true, len: 0.8, wait: 0.35, pitch: 0.85 }); },
    gulp: () => tone({ from: 420, to: 140, len: 0.07, vol: 0.16 }),
    life: () => { [4, 7, 9, 12].forEach((n, i) => bell(step(n), 0.1 + i * 0.08, 0.26, 0.6)); meow({ pitch: 1.25, wait: 0.4 }); },
    meow: () => meow({}),
    beat: () => { tone({ from: 92, to: 50, len: 0.13, vol: 0.7 }); tone({ from: 82, to: 46, len: 0.13, vol: 0.5, wait: 0.16 }); },
  };

  const last = {};
  function play(name, e) {
    if (!ctx || !on.sfx || ctx.state !== 'running' || !SOUNDS[name]) return;
    const now = ctx.currentTime;
    if (last[name] <= now && now - last[name] < 0.035) return;
    last[name] = now;
    SOUNDS[name](e || {});
  }

  // --- music: a soft, bouncy eight-bar loop ---------------------------------
  const CHORDS = [[0, 4, 7], [9, 12, 16], [5, 9, 12], [7, 11, 14], [0, 4, 7], [4, 7, 11], [5, 9, 12], [7, 11, 14]];
  const MELODY = [ // one row per bar, eight half-beats, null rests
    [7, null, 9, 7, null, 4, null, 7], [9, null, 12, 9, null, 7, 4, null],
    [5, null, 9, 12, null, 9, null, 7], [7, null, null, 11, 14, null, 11, null],
    [12, null, 16, 12, null, 7, null, 9], [11, null, 7, null, 4, null, 7, null],
    [9, null, 12, 14, null, 12, 9, null], [7, null, 11, null, 14, null, null, null],
  ];
  let nextNote = 0, beat = 0, key = 0, wanted = false, hurry = 0;

  function musicTick() {
    if (!ctx || !wanted || !on.music || ctx.state !== 'running') { nextNote = 0; return; }
    if (nextNote < ctx.currentTime) nextNote = ctx.currentTime + 0.06;
    while (nextNote < ctx.currentTime + 0.3) {
      const wait = nextNote - ctx.currentTime;
      const bar = Math.floor(beat / 8) % 8, i = beat % 8, chord = CHORDS[bar];
      const base = 60 + key;
      const again = Math.floor(beat / 64) % 2; // second time round is sparser
      const m = MELODY[bar][i];
      if (m != null && !(again && i % 4 === 3)) {
        tone({ out: tune, from: freq(base + 12 + m), len: 0.32, vol: 0.4, type: 'triangle', wait });
        tone({ out: tune, from: freq(base + 24 + m), len: 0.14, vol: 0.12, wait });
      }
      if (i % 4 === 0) tone({ out: tune, from: freq(base - 24 + chord[i ? 2 : 0]), len: 0.36, vol: 0.62, type: 'triangle', wait });
      if (i % 2 === 1) for (const n of chord) tone({ out: tune, from: freq(base + n), len: 0.12, vol: 0.13, wait });
      hiss({ out: tune, type: 'highpass', from: 7000, len: 0.035, vol: i % 2 ? 0.16 : 0.07, wait });
      nextNote += (60 / (104 * (1 + 0.28 * hurry)) / 2) * (i % 2 ? 0.88 : 1.12); // light swing
      beat++;
    }
  }
  setInterval(musicTick, 80);

  root.addEventListener('keydown', unlock);
  for (const type of ['pointerup', 'touchend', 'click']) root.addEventListener(type, unlock, { passive: true });
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) return;
    stale = true;
    if (ctx && ctx.state === 'running') ctx.suspend().catch(() => {});
  });

  MZ.audio = {
    play,
    music(yes, world) { wanted = yes; if (world != null) key = [0, 3, -2, 5, 2][world % 5]; },
    hurry(v) { hurry = v; },
    set(name, value) { on[name] = value; levels(); },
    get state() { return ctx ? ctx.state : 'none'; },
  };
})(window);
