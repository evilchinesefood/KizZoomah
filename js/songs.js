// The music, written as scale steps: 1 is the home note, 8 the one above it.
// Each bar is a row of half-beats, and a dot is a rest. Chords are the scale
// step they are built on. Every song has two parts, played A A B A.
(function (root) {
  const MZ = (root.MZ = root.MZ || {});
  const MAJOR = [0, 2, 4, 5, 7, 9, 11];
  const SNEAKY = [0, 2, 3, 5, 7, 8, 11]; // harmonic minor

  const SONGS = [
    {
      name: 'Garden', root: 60, scale: MAJOR, bpm: 108, swing: 0.14, bass: 'bounce', lead: 'musicbox', second: 'flute',
      a: { chords: [1, 6, 4, 5, 1, 3, 4, 5], tune: ['5 . 6 5 . 3 . 5', '6 . 8 6 . 5 3 .', '4 . 6 8 . 6 . 5', '5 . . 7 9 . 7 .', '8 . 10 8 . 5 . 6', '7 . 5 . 3 . 5 .', '6 . 8 9 . 8 6 .', '5 . 7 . 9 . . .'] },
      b: { chords: [4, 5, 3, 6, 2, 5, 1, 1], tune: ['8 . . 6 8 . 9 .', '9 . . 7 9 . 10 .', '10 . 9 7 . 5 . 7', '8 . . . 6 . 5 .', '6 . 4 6 . 8 . 6', '7 . 5 7 . 9 . 7', '8 . 5 3 . 5 . 8', '8 . . . . . . .'] },
    },
    {
      name: 'Lagoon', root: 65, scale: MAJOR, bpm: 98, swing: 0, bass: 'bossa', lead: 'marimba', second: 'flute',
      a: { chords: [1, 2, 5, 1, 4, 3, 2, 5], tune: ['3 . . 5 . . 8 .', '6 . . 4 . 6 . .', '5 . . 7 . . 9 .', '8 . 7 . 5 . . .', '6 . . 8 . . 10 .', '7 . . 5 . 7 . .', '6 . 5 . 4 . 6 .', '5 . . . 7 . . .'] },
      b: { chords: [6, 3, 4, 1, 2, 3, 4, 5], tune: ['8 . 8 . 6 . 8 .', '7 . . . 5 . . .', '6 . 6 . 4 . 6 .', '5 . . . 3 . . .', '4 . 6 . 8 . 6 .', '5 . 7 . 9 . 7 .', '8 . 10 . 11 . 10 .', '9 . . . 7 . 5 .'] },
    },
    {
      name: 'Canyon', root: 62, scale: MAJOR, bpm: 118, swing: 0.05, bass: 'bounce', lead: 'marimba', second: 'musicbox',
      a: { chords: [1, 1, 4, 1, 5, 4, 1, 5], tune: ['1 3 5 3 8 . 5 .', '6 5 3 5 1 . . .', '4 6 8 6 11 . 8 .', '8 6 5 3 5 . . .', '7 . 7 9 . 7 5 .', '6 . 6 8 . 6 4 .', '5 3 1 3 5 8 . .', '7 . 6 . 5 . . .'] },
      b: { chords: [6, 3, 4, 5, 6, 2, 5, 5], tune: ['8 . 6 8 . 10 . 8', '7 . 5 7 . 10 . 7', '6 . 4 6 . 8 . 6', '5 . 7 . 9 . . .', '10 . 8 10 . 13 . 10', '9 . 8 6 . 4 . 6', '7 . 5 . 7 . 9 .', '5 . . . . . . .'] },
    },
    {
      name: 'Skies', root: 58, scale: MAJOR, bpm: 126, swing: 0, waltz: true, bass: 'waltz', lead: 'flute', second: 'musicbox',
      a: { chords: [1, 5, 6, 3, 4, 1, 2, 5], tune: ['5 . 8 . 10 .', '9 . . 7 5 .', '8 . 10 . 8 .', '7 . . . 5 .', '6 . 8 . 11 .', '10 . . 8 5 .', '6 . 8 . 9 .', '7 . . . . .'] },
      b: { chords: [4, 5, 3, 6, 2, 5, 1, 1], tune: ['11 . 10 . 8 .', '9 . . 7 9 .', '10 . 9 . 7 .', '8 . . 6 . .', '6 . 8 . 11 .', '9 . 11 . 12 .', '12 . 10 . 8 .', '8 . . . . .'] },
    },
    {
      name: 'Tiptoe', root: 57, scale: SNEAKY, bpm: 104, swing: 0.16, bass: 'walk', lead: 'marimba', second: 'glass',
      a: { chords: [1, 1, 4, 5, 1, 6, 4, 5], tune: ['1 . 3 . 5 . 3 .', '1 . 3 . 5 . . .', '4 . 6 . 8 . 6 .', '5 . 4 . 2 . . .', '8 . 5 . 3 . 5 .', '6 . 8 . 10 . 8 .', '6 . 4 . 6 . 4 .', '5 . 7 . 5 . . .'] },
      b: { chords: [4, 1, 4, 1, 6, 4, 5, 5], tune: ['8 . 8 6 . 4 . .', '8 . 8 5 . 3 . .', '8 . 8 6 . 4 . 6', '5 . 3 . 1 . . .', '6 . 8 . 10 . 8 .', '8 . 6 . 4 . 6 .', '7 . 9 . 7 . 5 .', '5 . . . . . . .'] },
    },
    {
      name: 'Palace', root: 63, scale: MAJOR, bpm: 124, swing: 0, bass: 'drive', lead: 'musicbox', second: 'flute',
      a: { chords: [1, 5, 6, 4, 1, 5, 4, 5], tune: ['8 . 8 7 8 . 10 .', '9 . 9 8 7 . 5 .', '8 . 8 7 6 . 8 .', '6 . 5 4 6 . . .', '5 . 8 . 10 . 12 .', '11 . 9 . 7 . 9 .', '8 . 6 . 4 . 6 .', '5 . 7 . 9 . . .'] },
      b: { chords: [4, 5, 3, 6, 4, 5, 1, 5], tune: ['8 6 8 . 11 . 10 .', '9 7 9 . 12 . 11 .', '10 9 7 . 5 . 7 .', '8 . 10 . 8 . 6 .', '4 . 6 . 8 . 11 .', '9 . 7 . 5 . 7 .', '8 . 5 . 3 . 5 .', '7 . . . 9 . . .'] },
    },
    {
      name: 'Citrus Skip', root: 64, scale: MAJOR, bpm: 121, swing: 0.09, bass: 'bossa', lead: 'marimba', second: 'glass',
      a: { chords: [4, 1, 2, 5, 4, 3, 6, 5], tune: ['6 8 . 6 . 4 . 3', '5 . . 8 5 . . .', '4 6 . 4 . 2 . 4', '7 . . 9 7 . 5 .', '8 11 . 8 . 6 . 8', '7 . . 10 7 . 5 .', '6 . 8 6 . 5 3 .', '5 . 7 . . 9 . .'] },
      b: { chords: [6, 2, 5, 1, 3, 4, 5, 1], tune: ['10 . 8 . 6 8 . 10', '9 . 6 . . 4 . .', '7 . 9 . 7 5 . 7', '8 . 5 . . 3 . .', '5 7 . 5 . 3 . 5', '6 . 8 . . 11 . 8', '9 . . 7 5 . 7 .', '8 . . 5 8 . . .'] },
    },
    {
      name: 'Frost Flowers', root: 59, scale: MAJOR, bpm: 96, swing: 0, waltz: true, bass: 'waltz', lead: 'glass', second: 'flute',
      a: { chords: [6, 4, 1, 5, 2, 6, 4, 5], tune: ['10 . . 8 6 .', '8 . . . 6 .', '5 . 3 5 8 .', '7 . . . . .', '9 . . 6 4 .', '6 . . . 3 .', '4 . 6 8 11 .', '9 . . 7 . .'] },
      b: { chords: [1, 3, 4, 2, 6, 5, 4, 3], tune: ['12 . . . 10 .', '7 . . . 5 7', '8 . . . 11 .', '9 . . . 6 .', '8 . 6 . 3 .', '5 . . 7 9 .', '8 . . 6 4 .', '5 . . . . .'] },
    },
    {
      name: 'Sugar Whisk', root: 61, scale: MAJOR, bpm: 102, swing: 0.19, bass: 'walk', lead: 'flute', second: 'marimba',
      a: { chords: [1, 4, 2, 5, 3, 6, 2, 5], tune: ['3 . . 5 6 . 8 .', '8 . 6 . . 4 . .', '4 . . 6 8 . 9 .', '9 . 7 . . 5 . .', '5 . . 7 8 . 10 .', '8 . 6 . . 5 3 .', '4 . . . 6 . 9 .', '7 . . . . 5 . .'] },
      b: { chords: [4, 3, 2, 1, 4, 6, 5, 1], tune: ['11 . 8 6 . 4 6 .', '10 . 7 5 . 3 5 .', '9 . 6 4 . 2 4 .', '5 . . 3 1 . . .', '4 . 6 . . 8 11 .', '10 . 8 . . 6 . .', '7 9 . 7 . 5 . 7', '8 . . . . . . .'] },
    },
    {
      name: 'Comet Cones', root: 60, scale: MAJOR, bpm: 132, swing: 0, bass: 'drive', lead: 'glass', second: 'musicbox',
      a: { chords: [6, 4, 2, 5, 6, 3, 4, 5], tune: ['6 . 10 8 . 6 . 5', '4 . 8 6 . 4 . 3', '2 . 6 4 . 2 . 4', '5 . . 7 9 . . .', '8 . 10 13 . 10 8 .', '7 . 10 12 . 10 7 .', '6 . 8 11 . 8 6 .', '7 . . . 9 7 5 .'] },
      b: { chords: [1, 2, 3, 4, 5, 6, 2, 5], tune: ['8 . . . 12 . 10 .', '9 . . . 6 . 4 .', '5 . . . 7 . 10 .', '11 . . . 8 . 6 .', '9 7 5 . 9 7 5 .', '10 8 6 . 10 8 6 .', '9 . 6 4 . 6 . 9', '12 . . . . 9 7 .'] },
    },
    {
      name: 'Kizzy at Home', root: 58, scale: MAJOR, bpm: 86, swing: 0.12, waltz: true, bass: 'waltz', lead: 'musicbox', second: 'marimba',
      a: { chords: [1, 2, 4, 1, 6, 3, 2, 5], tune: ['3 . 5 . . 6', '4 . . . 2 .', '6 . 8 . . 6', '5 . . . . .', '3 . 6 . . 8', '7 . . . 5 .', '4 . . 6 9 .', '7 . . . . .'] },
      b: { chords: [4, 1, 5, 6, 2, 5, 1, 1], tune: ['8 . 6 4 . .', '5 . . . 3 .', '7 . 5 2 . .', '3 . . . . .', '4 . 6 . . 8', '9 . . 7 5 .', '8 . 5 . 3 .', '1 . . . . .'] },
    },
  ];
  for (const s of SONGS) for (const part of [s.a, s.b]) part.tune = part.tune.map((bar) => bar.split(' ').map((n) => (n === '.' ? null : +n)));

  // Scale step to note number.
  const pitch = (song, step) => song.root + song.scale[(((step - 1) % 7) + 7) % 7] + 12 * Math.floor((step - 1) / 7);

  // Everything that sounds on one half-beat: [instrument, note, volume].
  // Zoomies builds on the current harmony, keeping the beat as stages change.
  function notesAt(song, tick, tense, zoom = 0) {
    const len = song.waltz ? 6 : 8, bar = Math.floor(tick / len), i = tick % len;
    const pass = Math.floor(bar / 8), spot = pass % 4, part = spot === 2 ? song.b : song.a;
    const chord = part.chords[bar % 8], step = part.tune[bar % 8][i], out = [];
    const tone = (n) => pitch(song, chord + n);
    let low = tone(0) - 12;
    while (low > 54) low -= 12;
    while (low < 43) low += 12;

    if (step != null) {
      const n = pitch(song, step) + 12;
      out.push([spot === 2 ? song.second : song.lead, n, i === 0 ? 0.5 : 0.42]);
      if (spot === 3 && i % 2 === 0) out.push([song.second, pitch(song, step - 2) + 12, 0.17]); // harmony
    }

    const fifth = low + (tone(4) - tone(0));
    if (song.bass === 'bounce' && i % 4 === 0) out.push(['bass', i ? fifth - 12 < 43 ? fifth : fifth - 12 : low, 0.5]);
    if (song.bass === 'bossa' && [0, 3, 4, 7].includes(i)) out.push(['bass', i === 3 || i === 4 ? (fifth > 54 ? fifth - 12 : fifth) : low, i % 4 ? 0.3 : 0.5]);
    if (song.bass === 'waltz' && i === 0) out.push(['bass', low, 0.55]);
    if (song.bass === 'walk' && i % 2 === 0) out.push(['bass', low + [0, tone(2) - tone(0), tone(4) - tone(0), tone(2) - tone(0)][i / 2], 0.45]);
    if (song.bass === 'drive') out.push(['bass', i % 4 === 3 ? low + 12 : low, i % 2 ? 0.26 : 0.44]);

    if (spot > 0) { // light chords
      const off = song.waltz ? i === 2 || i === 4 : song.bass === 'walk' ? i === 3 || i === 7 : i % 2 === 1;
      if (off) for (const n of [0, 2, 4]) out.push(['marimba', tone(n) + (tone(n) < 60 ? 12 : 0), 0.13]);
    }
    if (spot >= 2 && i === 0) for (const n of [0, 2, 4]) out.push(['pad', tone(n) + (tone(n) < 58 ? 12 : 0), 0.13]);

    if (!song.waltz) {
      out.push(['shaker', 0, i % 2 ? 0.2 : 0.09]);
      if (i % 4 === 0 && song.bass !== 'walk') out.push(['kick', 0, 0.36]);
      if (spot > 0 && i % 4 === 2 ) out.push(['snap', 0, 0.2]);
      if (bar % 8 === 7 && i > 4) out.push(['block', i - 5, 0.18]); // little fill
    } else if (i === 2 || i === 4) out.push(['shaker', 0, 0.16]);
    if (tense > 0) out.push(['block', i % 2 ? 0 : 3, 0.1 + 0.2 * tense]);
    if (zoom > 0 && i % 2) out.push(['glass', tone([0, 4, 2, 4][i >> 1]) + 12, 0.18]);
    if (zoom >= 2 && i % 2 === 0) out.push(['marimba', tone(i % 4 ? 2 : 0), 0.23]);
    if (zoom >= 3) out.push(i % 2 ? ['snap', 0, 0.17] : ['kick', 0, 0.24]);
    return out;
  }

  MZ.SONGS = SONGS;
  MZ.song = { notesAt, pitch, forWorld: (w) => SONGS[w === -1 ? 10 : [0, 1, 2, 3, 5, 6, 7, 4, 8, 9][w % 10]] };
})(typeof window !== 'undefined' ? window : globalThis);
