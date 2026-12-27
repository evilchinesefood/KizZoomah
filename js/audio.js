// Plays the sounds from synth.js and the music from songs.js with Web Audio.
(function (root) {
  const MZ = (root.MZ = root.MZ || {});
  const AC = root.AudioContext || root.webkitAudioContext;
  const { synth, song: S } = MZ;

  let ctx = null, bus = null;
  let stale = false; // the page was hidden, so iPhones may have cut the sound
  const on = { music: true, sfx: true };
  const ready = {}; // finished AudioBuffers; these outlive any one context

  function buffer(key, data) {
    if (!ready[key]) {
      ready[key] = ctx.createBuffer(1, data.length, synth.SR);
      ready[key].getChannelData(0).set(data);
    }
    return ready[key];
  }

  // A small, bright room, so nothing sounds bone dry.
  function room() {
    const len = Math.floor(ctx.sampleRate * 0.95), b = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = b.getChannelData(c);
      let soft = 0;
      for (let i = 0; i < len; i++) {
        soft += 0.5 * (Math.random() * 2 - 1 - soft);
        d[i] = soft * Math.min(1, i / 300) * Math.exp((-6.2 * i) / len);
      }
    }
    return b;
  }

  function wire() {
    const g = (v, to) => { const n = ctx.createGain(); n.gain.value = v; n.connect(to); return n; };
    const squash = ctx.createDynamicsCompressor();
    squash.threshold.value = -14;
    squash.ratio.value = 5;
    squash.attack.value = 0.004;
    squash.release.value = 0.16;
    squash.connect(ctx.destination);
    const echo = ctx.createConvolver();
    echo.buffer = room();
    echo.connect(g(0.5, squash));
    const fx = g(0.85, squash), music = g(0.36, squash);
    fx.connect(g(0.22, echo));
    music.connect(g(0.2, echo));
    const duck = g(1, music); // steps aside for big moments
    const veil = ctx.createBiquadFilter(); // muffled while paused
    veil.type = 'lowpass';
    veil.frequency.value = 16000;
    veil.connect(duck);
    bus = { fx, music, duck, veil };
    levels();
  }

  function levels() {
    if (!bus) return;
    bus.fx.gain.value = on.sfx ? 0.85 : 0;
    bus.music.gain.value = on.music ? 0.36 : 0;
  }

  function build() {
    if (!AC) return;
    if (ctx) { try { ctx.close(); } catch (e) { /* already closed */ } }
    try { ctx = new AC(); } catch (e) { ctx = null; return; }
    roller = null;
    next = 0;
    stale = false;
    wire();
  }

  // Must run inside a real tap. Rebuilding is the dependable way back after an
  // iPhone has suspended the page.
  function unlock() {
    if (!ctx || stale || ctx.state === 'closed' || ctx.state === 'interrupted') build();
    if (ctx && ctx.state !== 'running') ctx.resume().catch(() => {});
  }

  // o: {to, wait, vol, rate, pan}
  function emit(buf, o) {
    const src = ctx.createBufferSource(), g = ctx.createGain();
    src.buffer = buf;
    src.playbackRate.value = o.rate || 1;
    g.gain.value = o.vol == null ? 0.5 : o.vol;
    src.connect(g);
    let out = g;
    if (o.pan && ctx.createStereoPanner) {
      out = ctx.createStereoPanner();
      out.pan.value = o.pan;
      g.connect(out);
    }
    out.connect(o.to || bus.fx);
    src.start(ctx.currentTime + (o.wait || 0));
    return src;
  }
  const hit = (name, o) => emit(buffer(name, synth.hit(name)), o || {});
  function note(inst, n, o) {
    const s = synth.note(inst, n);
    return emit(buffer(s.key, s.data), Object.assign({}, o, { rate: s.rate }));
  }

  const vary = (v) => 1 + (Math.random() * 2 - 1) * v;
  // Notes that fit the song playing now: pentatonic, so any mix sounds right.
  function chime(i) {
    const steps = song.scale[2] === 3 ? [0, 3, 5, 7, 10] : [0, 2, 4, 7, 9];
    return ((song.root + 5) % 12) + 67 + steps[((i % 5) + 5) % 5] + 12 * Math.floor(i / 5);
  }
  const run = (list, gap, inst, vol, wait) => list.forEach((n, i) => note(inst, chime(n), { wait: (wait || 0) + i * gap, vol }));

  const SOUNDS = {
    tap: () => hit('tap', { vol: 0.55 }),
    shoot: (e) => hit('shoot', { vol: 0.5, rate: vary(0.05), pan: e.pan }),
    swap: () => hit('swap', { vol: 0.5 }),
    land: (e) => hit('clack', { vol: 0.62, rate: vary(0.1), pan: e.pan }),
    knock: (e) => hit('knock', { vol: 0.6, rate: vary(0.08), pan: e.pan }),
    match(e) {
      const base = Math.min(11, e.depth * 2), n = Math.min(7, e.n);
      for (let i = 0; i < n; i++) {
        hit('pop', { wait: i * 0.042, vol: 0.5, rate: (0.92 + i * 0.07 + e.depth * 0.06) * vary(0.03), pan: (e.pan || 0) + (i - n / 2) * 0.05 });
        note(e.depth ? 'glass' : 'marimba', chime(base + i), { wait: i * 0.042 + 0.012, vol: 0.3, pan: e.pan });
      }
      if (e.depth) hit('sparkle', { wait: 0.1, vol: 0.16 + 0.05 * Math.min(4, e.depth), rate: 1 + 0.05 * e.depth });
      if (e.depth === 1) hit('mrrp', { wait: 0.14, vol: 0.34, rate: vary(0.05) });
      if (e.depth >= 2) hit('mew', { wait: 0.12, vol: 0.4, rate: 1 + 0.05 * Math.min(4, e.depth) });
    },
    gap: () => run([5, 6, 7, 8, 9, 10, 12], 0.028, 'glass', 0.15),
    streak: () => run([5, 7, 10], 0.07, 'musicbox', 0.3),
    treat(e) {
      run([10, 12], 0.08, 'glass', 0.34);
      hit('crunch', { wait: 0.1, vol: 0.5, pan: e.pan });
      hit('mrrp', { wait: 0.5, vol: 0.36, rate: 1.08 });
    },
    treatShown: () => hit('sparkle', { vol: 0.16 }),
    power(e) {
      hit(e.kind, { vol: { bomb: 0.85, back: 0.42, slow: 0.45, aim: 0.42 }[e.kind], pan: (e.pan || 0) * 0.5 });
      if (e.kind === 'bomb') dip(0.3, 0.7);
    },
    full() {
      dip(0.25, 1.5);
      run([0, 2, 4, 5, 7, 9, 10], 0.07, 'musicbox', 0.4);
      hit('sparkle', { wait: 0.45, vol: 0.35 });
      hit('meow', { wait: 0.6, vol: 0.5 });
    },
    round() {
      dip(0.4, 0.9);
      run([0, 4, 5, 9], 0.08, 'musicbox', 0.4);
      hit('mrrp', { wait: 0.35, vol: 0.4 });
    },
    won() {
      dip(0.04, 3.2);
      run([0, 2, 4, 5, 4, 5, 7, 10], 0.105, 'musicbox', 0.42);
      run([-5, -5, -3, 0], 0.21, 'bass', 0.4);
      for (const n of [0, 2, 4, 5]) note('pad', chime(n), { wait: 0.8, vol: 0.2 });
      hit('sparkle', { wait: 0.8, vol: 0.4 });
      hit('meow', { wait: 1.05, vol: 0.5, rate: 1.06 });
    },
    lost() {
      dip(0.04, 3);
      run([7, 5, 4, 2], 0.17, 'marimba', 0.4);
      note('bass', chime(0) - 24, { wait: 0.68, vol: 0.5 });
      hit('sad', { wait: 0.4, vol: 0.5 });
    },
    gulp: () => hit('gulp', { vol: 0.42, rate: vary(0.14) }),
    life() { run([4, 7, 9, 12], 0.08, 'glass', 0.36, 0.1); hit('mew', { wait: 0.45, vol: 0.45, rate: 1.1 }); },
    meow: () => hit(Math.random() < 0.6 ? 'meow' : 'mrrp', { vol: 0.5, rate: vary(0.06) }),
    worry: () => hit('worry', { vol: 0.42, rate: vary(0.05) }),
    purr: () => hit('purr', { vol: 0.6 }),
    beat: (e) => hit('beat', { vol: 0.3 + 0.35 * (e.danger || 0) }),
  };

  const last = {};
  function play(name, e) {
    if (!ctx || !on.sfx || ctx.state !== 'running' || !SOUNDS[name]) return;
    const now = ctx.currentTime;
    if (last[name] <= now && now - last[name] < 0.03) return;
    last[name] = now;
    SOUNDS[name](e || {});
  }

  function dip(to, sec) {
    const p = bus.duck.gain, t = ctx.currentTime;
    p.cancelScheduledValues(t);
    p.setTargetAtTime(to, t, 0.03);
    p.setTargetAtTime(1, t + sec, 0.35);
  }

  // Candy rattling along the track while the chain moves quickly.
  let roller = null;
  function rolling(speed) { // 0 still, 1 racing in
    if (!ctx || ctx.state !== 'running' || !bus) return;
    if (!roller) {
      if (speed < 0.02) return;
      const g = ctx.createGain();
      g.gain.value = 0;
      g.connect(bus.fx);
      const src = emit(buffer('roll', synth.hit('roll')), { to: g, vol: 1 });
      src.loop = true;
      roller = { g: g.gain, src };
    }
    roller.g.setTargetAtTime(speed * 0.26, ctx.currentTime, 0.08);
    roller.src.playbackRate.setTargetAtTime(0.7 + 0.45 * speed, ctx.currentTime, 0.08);
  }

  // --- music -------------------------------------------------------------------
  let song = S.forWorld(0), next = 0, tick = 0, wanted = false, tense = 0;

  function schedule(until) {
    if (next < ctx.currentTime) next = ctx.currentTime + 0.06;
    while (next < until) {
      const half = 60 / (song.bpm * (1 + 0.16 * tense)) / 2;
      for (const [inst, n, vol] of S.notesAt(song, tick, tense)) {
        const o = { to: bus.veil, wait: Math.max(0, next - ctx.currentTime) + Math.random() * 0.006, vol: vol * vary(0.08) };
        if (synth.tuned.includes(inst)) note(inst, n, o);
        else hit(inst, Object.assign(o, { rate: inst === 'block' ? 1 + n * 0.12 : vary(0.04) }));
      }
      next += half * (tick % 2 ? 1 - song.swing : 1 + song.swing);
      tick++;
    }
  }
  setInterval(() => {
    if (!ctx || !wanted || !on.music || ctx.state !== 'running') next = 0;
    else schedule(ctx.currentTime + 0.32);
  }, 90);

  // Work the sounds out ahead of time, a little at a time, so that neither the
  // first tap nor the first combo has to wait for them.
  const chores = synth.names.map((n) => () => synth.hit(n));
  for (const [inst, from, to] of [['musicbox', 63, 98], ['marimba', 56, 91], ['bass', 42, 63], ['glass', 70, 98], ['flute', 70, 98], ['pad', 56, 84]]) {
    for (let n = from; n <= to; n += 7) chores.push(() => synth.note(inst, n));
  }
  const idle = root.requestIdleCallback ? (f) => root.requestIdleCallback(f, { timeout: 400 }) : (f) => setTimeout(f, 30);
  (function work() { const job = chores.shift(); if (job) { job(); idle(work); } })();

  root.addEventListener('keydown', unlock);
  for (const type of ['pointerup', 'touchend', 'click']) root.addEventListener(type, unlock, { passive: true });
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) return;
    stale = true;
    if (ctx && ctx.state === 'running') ctx.suspend().catch(() => {});
  });

  MZ.audio = {
    play,
    rolling,
    music(yes, world) {
      wanted = yes;
      const s = S.forWorld(world || 0);
      if (s !== song) { song = s; tick = 0; }
    },
    hurry(v) { tense = v; },
    hush(yes) { if (bus) bus.veil.frequency.setTargetAtTime(yes ? 420 : 16000, ctx.currentTime, 0.12); },
    set(name, value) { on[name] = value; levels(); },
    get state() { return ctx ? ctx.state : 'none'; },

    // For tools/listen.js: renders `sec` seconds of whatever `act` starts.
    async record(sec, act, world) {
      const live = [ctx, bus, song, tick, next, wanted, roller];
      ctx = new OfflineAudioContext(2, sec * 44100, 44100);
      Object.defineProperty(ctx, 'state', { value: 'running' });
      if (world != null) song = S.forWorld(world);
      tick = next = 0;
      wanted = false; // keep the page's own music out of the recording
      wire();
      const own = ctx; // start a moment in, once the compressor has settled
      own.suspend(0.25).then(() => {
        act({ schedule, sound: (n, e) => (SOUNDS[n] ? SOUNDS[n](e || {}) : hit(n)), song });
        own.resume();
      });
      const out = await own.startRendering();
      [ctx, bus, song, tick, next, wanted, roller] = live;
      return out;
    },
  };
})(window);
