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
      for (const [inst, n, vol] of song.notesAt(s, tick, 1)) {
        assert.ok(synth.tuned.includes(inst) || synth.names.includes(inst), inst);
        if (synth.tuned.includes(inst)) assert.ok(n >= 40 && n <= 100, `${s.name} plays ${inst} at ${n}`);
        assert.ok(vol > 0 && vol < 1);
      }
    }
  }
});

test('all ten worlds have a song, and neighbours differ', () => {
  for (let w = 0; w < 9; w++) assert.notEqual(song.forWorld(w), song.forWorld(w + 1));
});
