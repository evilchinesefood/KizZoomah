const test = require('node:test');
const assert = require('node:assert');
require('../js/synth.js');
require('../js/songs.js');
const { synth, SONGS, song } = globalThis.MZ;

const peak = (d) => d.reduce((m, v) => Math.max(m, Math.abs(v)), 0);

test('every sound is clean: no gaps, no clipping, no clicks at the ends', () => {
  const all = synth.names.map((n) => [n, synth.hit(n)]);
  for (const inst of synth.tuned) for (const n of [45, 60, 75, 90, 98]) all.push([inst + n, synth.note(inst, n).data]);
  for (const [name, d] of all) {
    assert.ok(d.every(Number.isFinite), `${name} is broken`);
    assert.ok(peak(d) > 0.3 && peak(d) <= 1, `${name} peaks at ${peak(d)}`);
    if (name !== 'roll') assert.ok(Math.abs(d[0]) < 0.02 && Math.abs(d[d.length - 1]) < 0.02, `${name} clicks`);
  }
});

test('songs keep time, stay in range, and land on their chords', () => {
  for (const s of SONGS) {
    const len = s.waltz ? 6 : 8;
    let good = 0, beats = 0;
    for (const part of [s.a, s.b]) {
      assert.equal(part.tune.length, 8, s.name);
      part.tune.forEach((bar, b) => {
        assert.equal(bar.length, len, `${s.name} bar ${b + 1}`);
        if (bar[0] == null) return;
        beats++;
        if ([0, 2, 4].includes((((bar[0] - part.chords[b]) % 7) + 7) % 7)) good++;
      });
    }
    assert.ok(good / beats > 0.8, `${s.name}: ${good} of ${beats} downbeats fit the chord`);
    for (let tick = 0; tick < len * 32; tick++) {
      for (const [inst, n, vol] of song.notesAt(s, tick, 1, 3)) {
        assert.ok(synth.tuned.includes(inst) || synth.names.includes(inst), inst);
        if (synth.tuned.includes(inst)) assert.ok(n >= 40 && n <= 100, `${s.name} plays ${inst} at ${n}`);
        assert.ok(vol > 0 && vol < 1);
      }
    }
  }
});

test('all ten worlds have unique themes and ambience, plus a separate home theme', () => {
  const themes = Array.from({ length: 11 }, (_, i) => song.forWorld(i - 1));
  assert.equal(new Set(themes.map((s) => JSON.stringify(s.a.tune))).size, 11);
  assert.equal(synth.ambience.length, 10);
  assert.equal(new Set(synth.ambience.map((name) => synth.hit(name))).size, 10);
});

test('each Zoomies stage adds a layer in time with the current theme', () => {
  for (const s of SONGS) {
    let previous = 0;
    for (let stage = 0; stage <= 3; stage++) {
      let voices = 0;
      for (let tick = 0; tick < (s.waltz ? 6 : 8); tick++) {
        const notes = song.notesAt(s, tick, 0, stage), base = song.notesAt(s, tick, 0);
        assert.deepStrictEqual(notes.slice(0, base.length), base);
        voices += notes.length;
      }
      assert.ok(voices > previous, s.name);
      previous = voices;
    }
  }
});

test('all powers have distinct synthesized effects', () => {
  const powers = ['back', 'slow', 'bomb', 'aim', 'swipe', 'tuna', 'rainbow', 'shield', 'feather', 'magnet'];
  assert.equal(new Set(powers.map((name) => synth.hit(name))).size, powers.length);
});

test('volume sliders isolate Kizzy, effects, music and ambience before and after unlock', () => {
  // Follow the direct audio path to the compressor. Skip the parallel reverb
  // send so this can run alongside the rules tests without a browser.
  const sources = [], events = {};
  const param = () => ({ value: 1, setTargetAtTime(v) { this.value = v; } });
  const node = (props) => ({ ...props, connect(to) { this.output ??= to; } });
  class AudioContext {
    currentTime = 0;
    sampleRate = 44100;
    state = 'running';
    createBuffer(channels, n, rate) {
      return { duration: n / rate, getChannelData: () => new Float32Array(n) };
    }
    createGain() { return node({ gain: param() }); }
    createBiquadFilter() { return node({ frequency: param() }); }
    createConvolver() { return node(); }
    createDynamicsCompressor() { return node({ threshold: {}, ratio: {}, attack: {}, release: {} }); }
    createBufferSource() {
      return node({ playbackRate: param(), start() { sources.push(this); } });
    }
  }
  const win = { MZ: { song, synth }, AudioContext, requestIdleCallback() {}, addEventListener(type, fn) { events[type] = fn; } };
  const js = require('node:fs').readFileSync(require.resolve('../js/audio.js'), 'utf8');
  require('node:vm').runInNewContext(js, { window: win, document: { addEventListener() {} }, setInterval(fn) { events.tick = fn; } });
  const a = win.MZ.audio;
  a.configure({ musicVolume: 0, effectsVolume: 0 });
  a.music(true, 0);
  events.click();
  a.play('chirp');
  a.play('shoot');
  events.tick();
  assert.equal(sources.length, 3);
  const [voice, effects, ambience] = sources;
  function level(src) {
    let v = 1;
    for (let n = src; n; n = n.output) if (n.gain) v *= n.gain.value;
    return v;
  }
  assert.ok(level(voice) > 0 && level(ambience) > 0);
  assert.equal(level(effects), 0);
  a.configure({ musicVolume: 100, voiceVolume: -1, ambienceVolume: 0, effectsVolume: 100 });
  events.tick();
  const music = sources[3];
  assert.ok(level(music) > 0 && level(effects) > 0);
  assert.equal(level(voice) + level(ambience), 0);
  const full = level(music);
  a.configure({ musicVolume: 50, voiceVolume: 80, ambienceVolume: 60 });
  assert.equal(level(music), full / 2);
  a.set('sfx', false);
  assert.equal(level(effects) + level(voice) + level(ambience), 0);
  assert.equal(level(music), full / 2);
  a.set('sfx', true);
  a.set('music', false);
  assert.ok([effects, voice, ambience].every((src) => level(src) > 0));
  assert.equal(level(music), 0);
});
