const test = require('node:test');
const assert = require('node:assert/strict');
const { choose } = require('../tools/bot.js');
const { Engine, D, POWERS, SPECIALS, POWER_WORLD, SPECIAL_WORLD } = globalThis.MZ;

function board(colors, opts = {}, level = 1) {
  const e = new Engine(level, { seed: 4, ...opts });
  e.s.chains[0].rolled = true;
  row(e, colors);
  return e;
}

function row(e, colors, ci = 0, start = 1500) {
  return e.s.chains[ci].balls = colors.map((c, i) => ({ id: e.s.id++, c, w: 1, d: start + i * D, v: 0 }));
}

function match(e, i = 0, depth = 0) {
  return e.tryMatch(e.s.chains[0], e.tracks[0], i, { depth });
}

function run(e, seconds) {
  for (let i = 0; i < seconds * 120; i++) e.tick(1 / 120);
  return e.drain();
}

const disabled = Object.fromEntries([...POWERS, ...SPECIALS, 'fish', 'zoomies'].map(k => [k, false]));
const copy = s => JSON.parse(JSON.stringify(s));

test('each power and special can appear alone from its first world, with tutorial coordinates', () => {
  for (const [kind, world] of Object.entries({ ...POWER_WORLD, ...SPECIAL_WORLD })) {
    const settings = { ...disabled, [kind]: true, zoomies: true };
    const events = id => run(new Engine(id, { seed: 10, settings }), 10).filter(o => o.kind);
    if (world > 1) assert.deepEqual(events(3 * (world - 2)), [], kind);
    const ev = events(3 * (world - 1));
    assert.deepEqual(ev.map(o => o.kind), [kind], kind);
    assert.equal(ev[0].type, POWERS.includes(kind) ? 'powerShown' : 'special');
    assert.ok(Number.isFinite(ev[0].x + ev[0].y));
  }
});

test('power-ups and special markings never overlap, even across both tracks', () => {
  const e = new Engine(28, { seed: 23 });
  for (let i = 0; i < 50; i++) {
    run(e, 1);
    const balls = e.s.chains.flatMap(c => c.balls);
    assert.ok(balls.every(b => !b.special || !b.p));
    assert.ok(balls.filter(b => b.special).length <= 4);
    assert.ok(balls.filter(b => b.p).length <= 2);
    for (const b of balls.filter(b => b.special === 'linked')) {
      assert.equal(balls.filter(o => o.link === b.link).length, 2);
    }
  }
});

test('Paw Swipe takes the eight closest toys along one track and chains another power once', () => {
  const e = board([1, 1, 1, ...Array(10).fill(2)]);
  const balls = e.s.chains[0].balls;
  balls[0].p = 'swipe';
  balls[8].p = 'shield';
  assert.ok(match(e));
  assert.deepEqual(e.s.chains[0].balls, balls.slice(-2));
  assert.equal(e.s.shield, true);
  assert.deepEqual(e.drain().filter(o => o.type === 'power').map(o => o.kind), ['swipe', 'shield']);
});

test('Rainbow Burst uses the matched colour on both tracks and skips hidden toys', () => {
  const e = board([1, 1, 1, 2, 1], {}, 12);
  const other = row(e, [1, 2, 1], 1, 500);
  other[0].d = -D;
  e.s.chains[0].balls[1].p = 'rainbow';
  match(e);
  assert.deepEqual(e.s.chains.map(c => c.balls.map(b => b.c)), [[2], [1, 2]]);
  assert.equal(e.s.score, 50);
});

test('Tuna refills Zoomies, Super extends and doubles, a single Mega swipe clears nearby toys', () => {
  const e = board([]);
  e.usePower({ kind: 'tuna' });
  assert.equal(e.s.zoom, 6);
  e.s.zoom = 2;
  e.usePower({ kind: 'tuna' });
  assert.equal(e.s.zoom, 6);
  const pop = (depth = 0) => {
    row(e, [1, 1, 1, 3]);
    assert.ok(match(e, 0, depth));
  };
  for (let i = 0; i < 4; i++) pop();
  assert.equal(e.s.zoomStage, 2);
  assert.equal(e.s.zoomLimit, 9);
  assert.equal(e.s.zoom, 9);
  const before = e.s.score;
  pop(1);
  assert.equal(e.s.score - before, 260);
  pop(2);
  assert.equal(e.s.zoomStage, 3);
  assert.equal(e.s.chains[0].balls.length, 0);
  e.configure({ megaZoom: false });
  e.configure({ megaZoom: true });
  pop(2);
  assert.equal(e.s.chains[0].balls.length, 1);
  const ev = e.drain();
  for (const type of ['zoom', 'superZoom', 'megaZoom']) assert.equal(ev.filter(o => o.type === type).length, 1);
  run(e, 9.1);
  assert.equal(e.s.zoomStage, 0);
  assert.equal(e.s.zoom, 0);
  assert.equal(e.s.zoomLimit, 6);
});

test('disabling Mega preserves Super and turning Super off returns to base Zoomies', () => {
  const e = board([], { settings: { megaZoom: false } });
  e.usePower({ kind: 'tuna' });
  for (let i = 0; i < 6; i++) {
    row(e, [1, 1, 1, 2]);
    match(e, 0, 2);
  }
  assert.equal(e.s.zoomStage, 2);
  assert.equal(e.s.chains[0].balls.length, 1);
  e.configure({ superZoom: false });
  assert.equal(e.s.zoomStage, 1);
  assert.equal(e.s.zoom, 6);
});

test('one Bubble Shield rescues a crossing even with back power disabled', () => {
  const e = board([0], { settings: { back: false } });
  e.s.full = true;
  e.usePower({ kind: 'shield' });
  e.s.chains[0].balls[0].d = e.tracks[0].length;
  const ev = run(e, 1);
  assert.ok(ev.some(o => o.type === 'rewind' && o.shield));
  assert.equal(e.s.shield, false);
  assert.equal(e.s.phase, 'play');
  assert.ok(e.s.chains[0].balls.at(-1).d < e.tracks[0].length - 2 * D);
  e.s.chains[0].balls.at(-1).d = e.tracks[0].length;
  e.checkEnd();
  assert.equal(e.s.phase, 'lost');
});

test('Magnetic Collar closes a matching gap faster, without attracting a different colour', () => {
  const pull = (color, active) => {
    const e = board([1, color]);
    if (active) e.usePower({ kind: 'magnet' });
    const lead = e.s.chains[0].balls[1];
    lead.d = 2400;
    run(e, 0.4);
    return lead.d;
  };
  assert.ok(pull(1, true) < pull(1, false));
  assert.equal(pull(0, true), 2400);
});

test('Feather shots spread, preserve preview and serialize while in flight', () => {
  const e = board([0, 1, 1, 2]);
  e.s.full = true;
  e.s.cur = 1;
  e.usePower({ kind: 'feather' });
  const p = e.tracks[0].at(1500 + D * 1.5);
  e.aimAt(p.x, p.y);
  const before = copy(e.s);
  const preview = e.preview();
  assert.deepEqual(e.s, before);
  assert.ok(preview.slot);
  e.shoot();
  assert.deepEqual(e.s.shots.map(o => o.side), [false, true, true]);
  assert.equal(new Set(e.s.shots.map(o => o.vx)).size, 3);
  const resumed = new Engine(1, { state: copy(e.s) });
  const ev = run(e, 1);
  run(resumed, 1);
  assert.deepEqual(resumed.s, e.s);
  const hit = ev.find(o => o.type === 'land' && !o.side);
  assert.equal(hit.x, preview.x);
  assert.equal(hit.y, preview.y);
  assert.equal(hit.c, preview.color);
  assert.equal(ev.filter(o => o.type === 'shoot').length, 1);
  assert.equal(ev.filter(o => ['land', 'miss'].includes(o.type)).length, 3);
});

test('the guide detects a Feather match even when a side shot clears the centre shot first', () => {
  const e = new Engine(0, { seed: 1 });
  run(e, 6);
  const pick = choose(e, () => 0);
  if (pick.swap) e.swap();
  e.s.angle = pick.angle;
  e.usePower({ kind: 'feather' });
  e.usePower({ kind: 'tuna' });
  assert.equal(e.preview().match, true);
  e.shoot();
  assert.ok(run(e, 0.5).some(o => o.type === 'match'));
});

test('Wild matches either side of a gap but never joins unrelated colours in one match', () => {
  const e = board([0, 0, 2, 1]);
  e.s.chains[0].balls[2].special = 'wild';
  assert.ok(match(e, 2));
  assert.deepEqual(e.s.chains[0].balls.map(b => b.c), [1]);
  const f = board([0, 0, 2, 1]);
  f.s.full = true;
  const balls = f.s.chains[0].balls;
  balls[2].special = 'wild';
  balls[2].d += 500;
  balls[3].d += 500;
  assert.ok(run(f, 1).some(o => o.type === 'match' && o.c === 0));
  assert.deepEqual(f.s.chains[0].balls.map(b => b.c), [1]);
});

test('Tangled unwraps on a match, frozen thaws and mystery reveals next to a pop', () => {
  const e = board([2, 1, 1, 1, 3]);
  const balls = e.s.chains[0].balls;
  balls[0].special = 'frozen';
  balls[1].special = 'tangled';
  balls[4].special = 'mystery';
  assert.ok(match(e, 2));
  assert.deepEqual(e.s.chains[0].balls.map(b => b.c), [2, 1, 3]);
  assert.ok(e.s.chains[0].balls.every(b => !b.special));
  assert.deepEqual(e.drain().filter(o => o.type === 'free').map(o => o.kind), ['frozen', 'tangled', 'mystery']);
});

test('Linked toys stay together until both halves are freed, including simultaneous hits', () => {
  for (const simultaneous of [false, true]) {
    const e = board(simultaneous ? [1, 1, 1] : [1, 1, 1, 2, 2, 2]);
    const balls = e.s.chains[0].balls;
    for (const b of [balls[0], balls.at(-1)]) Object.assign(b, { special: 'linked', link: 12 });
    assert.ok(match(e));
    if (!simultaneous) {
      assert.equal(balls[0].freed, true);
      assert.equal(e.s.chains[0].balls.length, 4);
      assert.ok(match(e, 2));
    }
    assert.equal(e.s.chains[0].balls.length, 0);
  }
});

test('Diamond earns its bonus only during a combo', () => {
  for (const [depth, points] of [[0, 30], [1, 330]]) {
    const e = board([0, 0, 0]);
    e.s.chains[0].balls[1].special = 'diamond';
    match(e, 1, depth);
    assert.equal(e.s.score, points);
  }
});

test('final cleanup releases stranded blockers and never spawns more', () => {
  const e = board([1, 1, 1, 1, 1, 1, 1, 1, 1], {}, 24);
  const balls = e.s.chains[0].balls;
  balls[0].d = -D;
  balls[0].special = balls[1].special = 'linked';
  balls[0].link = balls[1].link = 20;
  balls[2].special = 'frozen';
  balls[3].special = 'mystery';
  balls[4].special = 'tangled';
  e.s.fill = e.target();
  e.checkMeter();
  e.s.specialIn = 0;
  e.tickPowers(1);
  assert.ok(e.s.chains[0].balls.every(b => !b.special));
  assert.ok(match(e));
  e.checkEnd();
  assert.equal(e.s.phase, 'won');
});

test('Cozy rescues repeatedly and clears without a time bonus, hard blockers or sixth colour', () => {
  const e = new Engine(28, { seed: 51, mode: 'cozy' });
  assert.equal(e.speed(), e.level.speed * 0.65);
  assert.equal(e.colors(), 5);
  const ev = run(e, 26);
  assert.ok(ev.filter(o => o.type === 'powerShown').length >= 3);
  assert.ok(ev.filter(o => o.type === 'special').every(o => ['wild', 'diamond'].includes(o.kind)));
  assert.ok(e.s.chains.every(c => c.balls.every(b => b.c < 5)));
  for (let i = 0; i < 3; i++) {
    e.s.chains[0].balls.at(-1).d = e.tracks[0].length;
    e.checkEnd();
    assert.equal(e.s.phase, 'play');
    assert.ok(e.drain().some(o => o.type === 'rewind' && !o.shield));
  }
  e.s.full = true;
  for (const c of e.s.chains) c.balls = [];
  e.checkEnd();
  assert.equal(e.s.phase, 'won');
  assert.equal(e.s.timeBonus, 0);
});

test('live settings and restored saves remove disabled pickups, effects and queued feather shots', () => {
  const e = board(Array(18).fill(0), {}, 24);
  const balls = e.s.chains[0].balls;
  POWERS.forEach((kind, i) => { balls[i].p = kind; balls[i].pt = 9; });
  SPECIALS.forEach((kind, i) => { balls[i + POWERS.length].special = kind; });
  for (const kind of ['back', 'slow', 'aim', 'tuna', 'feather', 'magnet', 'shield']) e.usePower({ kind });
  e.s.treat = { x: 100, y: 200, t: 10 };
  e.shoot();
  const restored = new Engine(24, { state: copy(e.s), settings: disabled });
  e.configure(disabled);
  assert.deepEqual(e.s, restored.s);
  assert.ok(balls.every(b => !b.p && !b.special));
  assert.equal(e.s.treat, null);
  assert.equal(e.s.shield, false);
  assert.equal(e.s.shots.length, 1);
  assert.equal(e.s.shots[0].rainbow, false);
  for (const key of ['back', 'slow', 'aim', 'magnet', 'feather', 'zoom', 'charge', 'zoomStage']) assert.equal(e.s[key], 0);
  const off = new Engine(27, { seed: 1, settings: disabled });
  assert.ok(!run(off, 28).some(o => ['powerShown', 'special', 'treatShown', 'zoom'].includes(o.type)));
  for (let i = 0; i < 10; i++) {
    row(off, [0, 0, 0]);
    match(off);
  }
  assert.equal(off.s.charge, 0);
  assert.equal(off.s.zoom, 0);
});

test('old saves preserve active Zoomies and current colours with new features initially inactive', () => {
  const e = new Engine(6, { seed: 83 });
  run(e, 5);
  e.s.zoom = 3;
  for (const k of ['feather', 'magnet', 'shield', 'retreat', 'zoomStage', 'zoomMatches', 'megaUsed', 'zoomLimit', 'specialIn', 'firstPower', 'firstSpecial']) delete e.s[k];
  const restored = new Engine(6, { state: copy(e.s) });
  assert.equal(restored.s.zoomStage, 1);
  assert.equal(restored.s.zoom, 3);
  assert.equal(restored.s.cur, e.s.cur);
  assert.equal(restored.s.next, e.s.next);
  assert.equal(restored.s.shield, false);
  assert.equal(restored.s.feather + restored.s.magnet + restored.s.retreat, 0);
  assert.ok(run(restored, 7).some(o => o.type === 'special'));
});
