// Every instrument and effect, computed as raw samples. No browser APIs here,
// so tools/listen.js and the tests can inspect the sounds too.
//
// iPhone speakers fade out below about 250 Hz. Anything meant to feel low
// therefore carries strong overtones above that, or it would not be heard.
(function (root) {
  const MZ = (root.MZ = root.MZ || {});
  const SR = 32000;
  const TAU = Math.PI * 2;

  let seed = 1;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const blank = (sec) => new Float32Array(Math.ceil(sec * SR));

  // Value on a line through [time, value] points.
  function curve(points) {
    return (t) => {
      let i = 1;
      while (i < points.length - 1 && t > points[i][0]) i++;
      const [a, x] = points[i - 1], [b, y] = points[i];
      return x + (y - x) * Math.max(0, Math.min(1, (t - a) / (b - a)));
    };
  }

  // Struck objects: a few ringing partials, each [frequency, level, decay].
  function strike(out, partials, at) {
    const from = Math.floor((at || 0) * SR);
    for (const [f, level, decay] of partials) {
      if (f > SR * 0.46) continue;
      const w = (TAU * f) / SR, k = Math.exp(-1 / (decay * SR));
      const c = 2 * k * Math.cos(w), kk = k * k;
      let y1 = 0, y0 = level * Math.sin(w);
      const n = Math.min(out.length, from + Math.ceil(decay * 8 * SR));
      for (let i = from; i < n; i++) {
        out[i] += y0;
        const y = c * y0 - kk * y1;
        y1 = y0;
        y0 = y;
      }
    }
    return out;
  }

  // A gliding tone. o: {f, amp, at, len, bend (0 pure, more = richer)}
  function glide(out, o) {
    const from = Math.floor((o.at || 0) * SR), n = Math.floor(o.len * SR);
    const f = typeof o.f === 'function' ? o.f : curve(o.f), a = curve(o.amp);
    let p = 0;
    for (let i = 0; i < n && from + i < out.length; i++) {
      const t = i / SR;
      p += (TAU * f(t)) / SR;
      const s = Math.sin(p);
      out[from + i] += a(t) * (o.bend ? Math.tanh(s * (1 + o.bend)) : s);
    }
    return out;
  }

  // Noise through a moving band. o: {f, q, amp, at, len, low}
  function wind(out, o) {
    const from = Math.floor((o.at || 0) * SR), n = Math.floor(o.len * SR);
    const f = curve(o.f), a = curve(o.amp);
    let low = 0, band = 0, g = 0;
    const damp = 1 / (o.q || 1);
    for (let i = 0; i < n && from + i < out.length; i++) {
      const t = i / SR;
      if (i % 16 === 0) g = 2 * Math.sin((Math.PI * Math.min(f(t), SR / 6.5)) / SR);
      const high = rnd() * 2 - 1 - low - damp * band;
      band += g * high;
      low += g * band;
      out[from + i] += a(t) * (o.low ? low : band * damp);
    }
    return out;
  }

  // Centres the wave, softens both ends so nothing clicks, and sets the peak.
  function finish(out, peak, tail) {
    let mean = 0, max = 0;
    for (const v of out) mean += v;
    mean /= out.length;
    const a = Math.floor(0.0012 * SR), z = Math.floor((tail || 0.012) * SR), n = out.length;
    for (let i = 0; i < n; i++) {
      out[i] = (out[i] - mean) * Math.min(1, i / a, (n - 1 - i) / z);
      max = Math.max(max, Math.abs(out[i]));
    }
    if (max) for (let i = 0; i < n; i++) out[i] *= peak / max;
    return out;
  }

  // Kizzy. A buzzing throat shaped by three moving mouth resonances.
  function voice(o) {
    const out = blank(o.len), n = out.length;
    const pitch = curve(o.pitch), amp = curve(o.amp), mouth = o.mouth.map(curve);
    const q = [4, 7, 9], gain = [0.75, 1.15, 0.8]; // cats ring brightest well above the note itself
    const st = mouth.map(() => [0, 0, 0]);
    let p = 0, drift = 0, soft = 0;
    for (let i = 0; i < n; i++) {
      const t = i / SR;
      drift += (rnd() - 0.5) * 0.004 - drift * 0.002;
      const f = pitch(t) * (1 + drift + 0.012 * Math.sin(TAU * 6.2 * t));
      const step = f / SR;
      p = (p + step) % 1;
      let s = 2 * p - 1; // band-limited sawtooth
      if (p < step) { const x = p / step; s -= 2 * x - x * x - 1; } else if (p > 1 - step) { const x = (p - 1) / step; s -= x * x + 2 * x + 1; }
      soft += 0.75 * (s + (rnd() - 0.5) * (o.breath || 0.25) - soft);
      let y = 0;
      for (let k = 0; k < 3; k++) {
        const m = st[k];
        if (i % 16 === 0) m[2] = 2 * Math.sin((Math.PI * mouth[k](t)) / SR);
        const high = soft - m[0] - m[1] / q[k];
        m[1] += m[2] * high;
        m[0] += m[2] * m[1];
        y += (m[1] / q[k]) * gain[k] * 3;
      }
      y += soft * 0.04;
      if (o.trill) y *= 1 - 0.8 * (0.5 + 0.5 * Math.sin(TAU * o.trill * t)) ** 2;
      out[i] = y * amp(t);
    }
    return finish(out, 0.9, 0.03);
  }

  const hz = (note) => 440 * 2 ** ((note - 69) / 12);
  const lin = (list, f) => list.map(([m, a, d]) => [m * f, a, d]);

  // --- pitched instruments: note number in, samples out ----------------------
  const TUNED = {
    marimba(n) {
      const f = hz(n), o = blank(0.9);
      strike(o, lin([[1, 1, 0.24], [3.93, 0.3, 0.07], [9.4, 0.12, 0.025]], f));
      wind(o, { f: [[0, 1800], [0.02, 700]], amp: [[0, 0.5], [0.02, 0]], len: 0.02 });
      return finish(o, 0.8, 0.05);
    },
    musicbox(n) {
      const f = hz(n), o = blank(1.6);
      strike(o, lin([[1, 1, 0.5], [2.002, 0.3, 0.34], [3.01, 0.12, 0.18], [5.41, 0.2, 0.07], [8.6, 0.09, 0.03]], f));
      strike(o, [[f * 1.003, 0.4, 0.45]]);
      return finish(o, 0.7, 0.1);
    },
    glass(n) {
      const f = hz(n), o = blank(1.3);
      strike(o, lin([[1, 1, 0.36], [2.32, 0.45, 0.2], [4.25, 0.3, 0.1], [6.63, 0.16, 0.05]], f));
      return finish(o, 0.7, 0.1);
    },
    flute(n) {
      const f = hz(n), o = blank(0.95);
      const amp = [[0, 0], [0.05, 1], [0.35, 0.8], [0.95, 0]];
      const sway = (m) => (t) => f * m * (1 + 0.006 * Math.min(1, t * 5) * Math.sin(TAU * 5.3 * t));
      glide(o, { f: sway(1), amp, len: 0.95 });
      glide(o, { f: sway(2), amp: amp.map(([t, a]) => [t, a * 0.24]), len: 0.95 });
      glide(o, { f: sway(3), amp: amp.map(([t, a]) => [t, a * 0.09]), len: 0.95 });
      wind(o, { f: [[0, f * 2], [0.95, f * 2]], q: 3, amp: [[0, 0], [0.03, 0.2], [0.12, 0.05], [0.9, 0]], len: 0.95 });
      return finish(o, 0.62, 0.05);
    },
    bass(n) { // plucked, with plenty of overtones for small speakers
      const f = hz(n), o = blank(0.75), parts = [];
      for (let k = 1; k <= 9; k++) parts.push([f * k * (1 + 0.0004 * k * k), (k === 1 ? 0.8 : 1.15) / k ** 0.85, 0.3 / k ** 0.6]);
      return finish(strike(o, parts), 0.85, 0.05);
    },
    pad(n) {
      const f = hz(n), o = blank(2.6), amp = curve([[0, 0], [0.5, 1], [1.5, 0.8], [2.6, 0]]);
      strike(o, [[0.997, 1], [1.003, 1], [2.001, 0.4], [2.996, 0.16]].map(([m, a]) => [f * m, a, 1e4]));
      for (let i = 0; i < o.length; i++) o[i] *= amp(i / SR);
      return finish(o, 0.5, 0.1);
    },
  };

  const click = (o, at, f, v) => strike(o, [[f, 0.9 * v, 0.011], [f * 1.62, 0.6 * v, 0.008], [f * 2.55, 0.3 * v, 0.005], [f * 0.4, 0.5 * v, 0.02]], at);

  // Environmental cues play at irregular intervals. The common bed is soft
  // filtered noise. Details such as drips and bird calls sit above it.
  const environments = [
    ['birds', 2100, 1240], ['waves', 380, 910], ['pebbles', 720, 340],
    ['fizz', 1900, 3250], ['bells', 1200, 2400], ['splash', 800, 1450],
    ['ice', 540, 960], ['crickets', 1250, 940], ['breeze', 380, 540], ['stars', 1700, 760],
  ];
  function ambience(name, from, to) {
    const o = blank(2.6);
    wind(o, { len: 2.6, f: [[0, from], [1.4, to], [2.6, from]], q: 1.9,
      amp: [[0, 0], [0.7, 0.5], [1.5, 0.3], [1.9, 0.45], [2.6, 0]] });
    if (name === 'birds' || name === 'crickets') {
      const bird = name === 'birds';
      for (const at of bird ? [0.3, 0.48, 1.4] : [0.2, 0.28, 0.36, 1.3, 1.38, 1.46]) {
        glide(o, { at, len: 0.16, f: bird ? [[0, 1550], [0.06, 2630], [0.16, 1980]] : [[0, 3650], [0.06, 4000]],
          amp: [[0, 0], [0.025, bird ? 0.43 : 0.16], [bird ? 0.16 : 0.06, 0]] });
      }
    }
    if (name === 'pebbles' || name === 'fizz' || name === 'splash') {
      const count = name === 'pebbles' ? 7 : name === 'fizz' ? 90 : 18;
      for (let i = 0; i < count; i++) {
        const at = 0.35 + rnd() * 1.6;
        if (name === 'pebbles') click(o, at, 600 + rnd() * 650, 0.24);
        else {
          const f = (name === 'fizz' ? 1950 : 400) * (1 + rnd());
          glide(o, { at, len: 0.04, f: [[0, f], [0.04, f * 1.8]], amp: [[0, 0], [0.006, 0.24], [0.04, 0]] });
        }
      }
    }
    if (name === 'ice' || name === 'bells' || name === 'stars') {
      const f = { ice: 1960, bells: 1244, stars: 2093 }[name];
      [1, 1.5, 2].forEach((m, i) => strike(o, [[m * f, 0.26, 0.29], [m * f * 2.04, 0.08, 0.13]], 0.3 + i * 0.43));
    }
    return finish(o, 0.65, 0.22);
  }

  // --- one-shot sounds -------------------------------------------------------
  const HITS = {
    pop() { // a soap bubble with a sugar-glass edge
      const o = blank(0.22);
      glide(o, { f: [[0, 420], [0.05, 1500]], amp: [[0, 0], [0.004, 1], [0.055, 0]], len: 0.055 });
      strike(o, [[2100, 0.16, 0.05], [3480, 0.1, 0.03]], 0.028);
      wind(o, { f: [[0, 5200], [0.012, 3000]], amp: [[0, 0.7], [0.012, 0]], len: 0.012 });
      return finish(o, 0.85);
    },
    clack() { // the squish of a pom-pom, followed by a rustle of tinsel
      const o = blank(0.17);
      glide(o, { f: [[0, 580], [0.09, 240]], amp: [[0, 0], [0.006, 1], [0.1, 0]], len: 0.1 });
      wind(o, { f: [[0, 2700], [0.15, 950]], amp: [[0, 0.75], [0.15, 0]], len: 0.15 });
      return finish(o, 0.8);
    },
    swipe() {
      return finish(wind(blank(0.4), { f: [[0, 600], [0.15, 4100], [0.4, 800]], q: 2,
        amp: [[0, 0], [0.15, 1], [0.4, 0]], len: 0.4 }), 0.78);
    },
    rainbow() {
      const o = blank(0.95);
      for (let i = 0; i < 7; i++) strike(o, [[690 * 2 ** (i / 3), 0.64, 0.16]], i * 0.062);
      return finish(o, 0.7);
    },
    tuna() {
      const o = blank(0.65);
      click(o, 0, 1250, 0.5);
      strike(o, [[830, 1, 0.13], [1960, 0.43, 0.15]], 0.08);
      wind(o, { at: 0.1, f: [[0, 3200], [0.4, 1400]], amp: [[0, 0.7], [0.4, 0]], len: 0.4 });
      return finish(o, 0.8);
    },
    shield() {
      const o = blank(0.88);
      for (const f of [440, 660, 880]) strike(o, [[f, 1, 0.22], [2.71 * f, 0.3, 0.12]]);
      return finish(o, 0.68);
    },
    feather() {
      const o = blank(0.82);
      for (const at of [0, 0.13, 0.3, 0.52]) wind(o, { at, f: [[0, 2700], [0.26, 650]], q: 2,
        amp: [[0, 0], [0.055, 1 - at], [0.26, 0]], len: 0.26 });
      return finish(o, 0.68);
    },
    magnet() {
      const o = blank(0.75);
      for (const d of [-1, 1]) glide(o, { f: [[0, 660 + 340 * d], [0.59, 660]],
        amp: [[0, 0], [0.56, 1], [0.72, 0]], len: 0.72, bend: 0.3 });
      click(o, 0.6, 1320, 0.8);
      return finish(o, 0.7);
    },
    knock() { const o = blank(0.2); click(o, 0, 1650, 1); click(o, 0.03, 1900, 0.55); click(o, 0.055, 2100, 0.3); return finish(o, 0.8); },
    shoot() {
      const o = blank(0.16);
      glide(o, { f: [[0, 260], [0.07, 720]], amp: [[0, 0], [0.006, 1], [0.08, 0]], len: 0.08, bend: 0.4 });
      wind(o, { f: [[0, 900], [0.11, 3400]], q: 1.6, amp: [[0, 0], [0.02, 0.8], [0.13, 0]], len: 0.13 });
      return finish(o, 0.7);
    },
    swap() {
      const o = blank(0.24);
      strike(o, [[784, 0.8, 0.05], [2900, 0.2, 0.015]], 0);
      strike(o, [[1175, 0.8, 0.06], [4300, 0.2, 0.015]], 0.075);
      return finish(o, 0.6);
    },
    tap() { const o = blank(0.1); strike(o, [[1046, 0.9, 0.022], [2790, 0.35, 0.01]]); return finish(o, 0.6); },
    back() { // tape rewinding
      const o = blank(0.8);
      wind(o, { f: [[0, 500], [0.6, 4200], [0.8, 1200]], q: 2.2, amp: [[0, 0], [0.45, 0.9], [0.8, 0]], len: 0.8 });
      glide(o, { f: (t) => 1250 - 1050 * (t / 0.8) + 90 * Math.sin(TAU * 17 * t), amp: [[0, 0], [0.04, 0.5], [0.8, 0]], len: 0.8, bend: 0.8 });
      return finish(o, 0.7);
    },
    slow() {
      const o = blank(1);
      glide(o, { f: (t) => 760 * Math.pow(0.28, t) * (1 + 0.035 * Math.sin(TAU * 6 * t)), amp: [[0, 0], [0.03, 0.8], [1, 0]], len: 1, bend: 0.7 });
      strike(o, [[1568, 0.2, 0.25]], 0);
      strike(o, [[1175, 0.2, 0.25]], 0.18);
      strike(o, [[784, 0.25, 0.3]], 0.36);
      return finish(o, 0.7);
    },
    aim() {
      const o = blank(0.75);
      glide(o, { f: [[0, 330], [0.32, 1760], [0.7, 1760]], amp: [[0, 0], [0.05, 0.6], [0.34, 0.5], [0.7, 0]], len: 0.7, bend: 0.5 });
      [1760, 2217, 2637, 3520].forEach((f, i) => strike(o, [[f, 0.26, 0.12]], 0.24 + i * 0.06));
      return finish(o, 0.65);
    },
    bomb() {
      const o = blank(1.2);
      wind(o, { f: [[0, 4600], [0.12, 1700], [1.1, 420]], q: 0.8, amp: [[0, 1.5], [0.1, 1.3], [1.1, 0]], len: 1.1 });
      glide(o, { f: [[0, 420], [0.1, 190], [0.5, 95]], amp: [[0, 0.9], [0.5, 0]], len: 0.5, bend: 2 });
      for (let i = 0; i < 26; i++) click(o, 0.12 + rnd() * 0.7, 1500 + rnd() * 2600, 0.14 * rnd());
      for (let i = 0; i < o.length; i++) o[i] = Math.tanh(o[i] * 1.2);
      return finish(o, 0.95, 0.05);
    },
    gulp() {
      const o = blank(0.16);
      glide(o, { f: [[0, 520], [0.05, 210], [0.12, 390]], amp: [[0, 0], [0.01, 1], [0.13, 0]], len: 0.13, bend: 0.8 });
      return finish(o, 0.7);
    },
    beat() { // heartbeat, pitched where a phone can play it
      const o = blank(0.42);
      for (const [at, v] of [[0, 1], [0.17, 0.7]]) glide(o, { at, f: [[0, 290], [0.09, 135]], amp: [[0, 0], [0.008, v], [0.13, 0]], len: 0.13, bend: 1.6 });
      return finish(o, 0.75);
    },
    crunch() { // Kizzy and her cracker
      const o = blank(0.5);
      [0, 0.13, 0.27].forEach((at, i) => {
        for (let k = 0; k < 7; k++) wind(o, { at: at + rnd() * 0.05, f: [[0, 2100 + rnd() * 2600], [0.02, 1500]], q: 2.5, amp: [[0, 0.9 - i * 0.2], [0.02, 0]], len: 0.02 });
      });
      return finish(o, 0.7);
    },
    sparkle() {
      const o = blank(1.1);
      for (let i = 0; i < 13; i++) strike(o, [[[2093, 2637, 3136, 4186, 5274][Math.floor(rnd() * 5)], 0.2 + 0.2 * rnd(), 0.12]], i * 0.05 + rnd() * 0.03);
      return finish(o, 0.5, 0.05);
    },
    roll() { // candy rattling down a chute; loops without a seam
      const n = Math.floor(1.4 * SR), o = new Float32Array(n), one = blank(0.05);
      for (let i = 0; i < 95; i++) {
        one.fill(0);
        click(one, 0, 1300 + rnd() * 1700, 0.25 + 0.75 * rnd());
        const at = Math.floor(rnd() * n);
        for (let k = 0; k < one.length; k++) o[(at + k) % n] += one[k];
      }
      let max = 0;
      for (const v of o) max = Math.max(max, Math.abs(v));
      return o.map((v) => (v * 0.6) / max);
    },
    // drums
    kick() { const o = blank(0.22); glide(o, { f: [[0, 420], [0.035, 160], [0.2, 85]], amp: [[0, 1], [0.2, 0]], len: 0.2, bend: 1.4 }); return finish(o, 0.8); },
    snap() { const o = blank(0.16); wind(o, { f: [[0, 2300], [0.1, 1700]], q: 2.4, amp: [[0, 0.3], [0.008, 0.1], [0.012, 1], [0.12, 0]], len: 0.12 }); return finish(o, 0.6); },
    shaker() { const o = blank(0.09); wind(o, { f: [[0, 4900], [0.08, 4900]], q: 1.4, amp: [[0, 0], [0.02, 1], [0.08, 0]], len: 0.08 }); return finish(o, 0.5); },
    block() { const o = blank(0.09); strike(o, [[1180, 1, 0.018], [2240, 0.4, 0.01]]); return finish(o, 0.6); },

    // Kizzy
    chirp: () => voice({
      len: 0.23, trill: 34, pitch: [[0, 520], [0.16, 960], [0.23, 880]], amp: [[0, 0], [0.04, 1], [0.23, 0]],
      mouth: [[[0, 760], [0.23, 1360]], [[0, 1820], [0.23, 2600]], [[0, 3200], [0.23, 4200]]],
    }),
    yawn: () => voice({
      len: 1.52, breath: 0.75, pitch: [[0, 310], [0.52, 535], [0.93, 490], [1.52, 250]], amp: [[0, 0], [0.42, 0.8], [0.8, 1], [1.52, 0]],
      mouth: [[[0, 530], [0.65, 1330], [1.52, 460]], [[0, 1500], [0.65, 2140], [1.52, 1200]], [[0, 2950], [1.52, 2400]]],
    }),
    grumble: () => voice({
      len: 0.46, trill: 21, breath: 0.42, pitch: [[0, 440], [0.19, 395], [0.46, 255]], amp: [[0, 0], [0.08, 1], [0.46, 0]],
      mouth: [[[0, 710], [0.46, 410]], [[0, 1700], [0.46, 1100]], [[0, 3100], [0.46, 2300]]],
    }),
    meow: () => voice({
      len: 0.72, pitch: [[0, 470], [0.18, 690], [0.36, 640], [0.72, 400]], amp: [[0, 0], [0.05, 0.35], [0.17, 1], [0.45, 0.8], [0.72, 0]],
      mouth: [[[0, 520], [0.2, 1450], [0.42, 1250], [0.72, 620]], [[0, 2500], [0.2, 2350], [0.45, 1900], [0.72, 1250]], [[0, 3700], [0.72, 3300]]],
    }),
    mew: () => voice({
      len: 0.36, pitch: [[0, 700], [0.1, 910], [0.36, 690]], amp: [[0, 0], [0.04, 0.6], [0.12, 1], [0.36, 0]],
      mouth: [[[0, 750], [0.14, 1700], [0.36, 950]], [[0, 2900], [0.14, 2700], [0.36, 2000]], [[0, 4200], [0.36, 3800]]],
    }),
    mrrp: () => voice({ // the happy trill cats greet you with
      len: 0.38, trill: 27, breath: 0.35, pitch: [[0, 390], [0.2, 520], [0.38, 860]], amp: [[0, 0], [0.04, 0.8], [0.26, 1], [0.38, 0]],
      mouth: [[[0, 480], [0.38, 780]], [[0, 1500], [0.38, 2200]], [[0, 3000], [0.38, 3400]]],
    }),
    worry: () => voice({
      len: 0.5, pitch: [[0, 430], [0.3, 560], [0.5, 760]], amp: [[0, 0], [0.06, 0.7], [0.32, 1], [0.5, 0]],
      mouth: [[[0, 600], [0.3, 1250], [0.5, 1150]], [[0, 2400], [0.3, 2100], [0.5, 2300]], [[0, 3500], [0.5, 3500]]],
    }),
    sad: () => voice({
      len: 1.15, breath: 0.4, pitch: [[0, 560], [0.2, 640], [0.6, 480], [1.15, 300]], amp: [[0, 0], [0.08, 0.6], [0.25, 1], [0.7, 0.7], [1.15, 0]],
      mouth: [[[0, 560], [0.3, 1300], [0.8, 950], [1.15, 520]], [[0, 2400], [0.3, 2050], [1.15, 1150]], [[0, 3500], [1.15, 3000]]],
    }),
    purr() {
      const o = blank(2.2);
      for (let i = 0, t = 0.02; t < 2.1; i++, t += 1 / (25 + 2 * Math.sin(t * 3))) {
        const breath = 0.45 + 0.55 * Math.abs(Math.sin(t * 2.9));
        wind(o, { at: t, f: [[0, 640], [0.03, 330]], q: 1.3, amp: [[0, 0], [0.004, breath], [0.03, 0]], len: 0.03 });
      }
      return finish(o, 0.6, 0.25);
    },
  };

  for (const [name, from, to] of environments) HITS[name] = () => ambience(name, from, to);

  // Results are kept: each sound is only ever worked out once.
  const made = {};
  MZ.synth = {
    SR,
    names: Object.keys(HITS),
    ambience: environments.map(([name]) => name),
    tuned: Object.keys(TUNED),
    hit(name) {
      if (!made[name]) { seed = 7 + name.length * 131; made[name] = HITS[name](); }
      return made[name];
    },
    // Nearest of a few recorded pitches, and how far to shift it.
    note(name, n) {
      const base = Math.round(n / 7) * 7, key = name + base;
      if (!made[key]) { seed = 11; made[key] = TUNED[name](base); }
      return { data: made[key], key, rate: 2 ** ((n - base) / 12) };
    },
  };
})(typeof window !== 'undefined' ? window : globalThis);
