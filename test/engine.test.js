const test = require('node:test');
const assert = require('node:assert');
const { report } = require('../tools/check-tracks.js');
const { play } = require('../tools/bot.js');
const { Engine, LEVELS, D } = globalThis.MZ;

// An engine holding exactly these orbs: [colour, distance] pairs, back to front.
function board(orbs, level = 1) {
  const e = new Engine(level, { seed: 3 });
  e.s.full = true;
  e.s.powerIn = e.s.treatIn = 1e9;
  const c = e.s.chains[0];
  c.rolled = true;
  c.balls = orbs.map(([color, d]) => ({ id: e.s.id++, c: color, d, v: 0, w: 1 }));
  return e;
}
const row = (colors, from) => colors.map((c, i) => [c, from + i * D]);
const list = (e) => e.s.chains[0].balls.map((b) => b.c).join('');
const run = (e, sec) => { const ev = []; for (let t = 0; t < sec; t += 1 / 60) { e.update(1 / 60); ev.push(...e.drain()); } return ev; };
function fireAt(e, d, color) {
  const p = e.tracks[0].at(d);
  e.s.cur = color;
  e.aimAt(p.x, p.y);
  e.shoot();
}

test('every track fits the screen, keeps its lanes apart and leaves Kizzy room', () => {
  for (const r of report()) {
    // Woven tracks may come closer beside a crossing, but orbs never overlap.
    assert.ok(r.laneGap >= (LEVELS[r.id].weave ? 64 : 100), `${r.name} lanes are ${r.laneGap} apart`);
    assert.ok(r.kizzy >= 200, `${r.name} is ${r.kizzy} from Kizzy`);
    assert.ok(r.edge >= 52, `${r.name} is ${r.edge} from the edge`);
    assert.ok(r.chord >= 48, `${r.name} has a corner of ${r.chord}`);
  }
});

test('three of a colour clears, two does not', () => {
  const e = board(row([0, 1, 1, 2], 2400));
  fireAt(e, 2400 + 1.5 * D, 1);
  const ev = run(e, 0.8);
  assert.equal(list(e), '02');
  assert.equal(ev.find((x) => x.type === 'match').points, 30);

  const f = board(row([0, 1, 2, 3], 2400));
  fireAt(f, 2400 + D, 1);
  run(f, 0.8);
  assert.equal(f.s.chains[0].balls.length, 5);
});

test('a gap with matching ends pulls the front back and chains', () => {
  const e = board(row([0, 2, 2, 1, 1, 2, 3], 2400));
  const front = e.s.chains[0].balls[6].d;
  fireAt(e, 2400 + 3.5 * D, 1);
  const ev = run(e, 1.5);
  assert.equal(list(e), '03');
  const matches = ev.filter((x) => x.type === 'match');
  assert.deepEqual(matches.map((m) => m.depth), [0, 1]);
  assert.equal(matches[1].points, 130);
  assert.ok(e.s.chains[0].balls[1].d < front);
});

test('a gap with different ends stays open and the front waits', () => {
  const e = board(row([0, 1, 1, 2, 3], 2400));
  fireAt(e, 2400 + 1.5 * D, 1);
  run(e, 0.6);
  const waiting = e.s.chains[0].balls[1].d;
  run(e, 0.6);
  const balls = e.s.chains[0].balls;
  assert.equal(list(e), '023');
  assert.ok(Math.abs(balls[1].d - waiting) < 1);
  assert.ok(balls[1].d - balls[0].d > D + 5);
});

test('orbs never overlap or fall out of order, on any level', () => {
  for (const l of LEVELS) {
    play(l.id, {
      every: 0.5, error: 6, limit: 40, seed: 11,
      check(e) {
        for (const c of e.s.chains) {
          for (let i = 1; i < c.balls.length; i++) {
            const gap = c.balls[i].d - c.balls[i - 1].d;
            assert.ok(gap >= e.space(c.balls[i - 1], c.balls[i]) - 0.01, `${l.name}: gap ${gap}`);
          }
        }
        assert.ok(Number.isFinite(e.s.score));
      },
    });
  }
});

test('power-ups do what they say', () => {
  const orbs = () => row([0, 1, 1, 2, 3, 0, 3, 0, 3, 0, 3], 2200);
  const use = (kind) => {
    const e = board(orbs());
    e.s.chains[0].balls[1].p = kind;
    e.s.chains[0].balls[1].pt = 9;
    fireAt(e, 2200 + 1.5 * D, 1);
    run(e, 0.5);
    return e;
  };
  assert.ok(use('slow').s.slow > 5);
  assert.ok(use('aim').s.aim > 9);
  assert.ok(use('bomb').s.chains[0].balls.length < 8);
  const e = use('back');
  const before = e.s.chains[0].balls[0].d;
  run(e, 1);
  assert.ok(e.s.chains[0].balls[0].d < before - 100);
});

test('reaching the hole loses, clearing a full meter wins', () => {
  const e = board([[0, 100]]);
  e.s.chains[0].balls[0].d = e.tracks[0].length - 5;
  const ev = run(e, 2.5);
  assert.ok(ev.some((x) => x.type === 'lost'));
  assert.ok(e.lostDone());

  const w = board(row([1, 1], 2400));
  fireAt(w, 2400 + D / 2, 1);
  assert.ok(run(w, 1).some((x) => x.type === 'won'));
});

test('tapping non-stop does not hold up the win', () => {
  const e = board(row([1, 1], 2400));
  fireAt(e, 2400 + D / 2, 1);
  const ev = [];
  for (let i = 0; i < 20; i++) {
    ev.push(...run(e, 0.2));
    e.aimAt(500, 0);
    e.shoot();
  }
  assert.ok(ev.some((x) => x.type === 'won'));
});

test('no orbs arrive once the meter is full', () => {
  const e = new Engine(0, { seed: 5 });
  run(e, 3);
  e.s.fill = 1e6;
  run(e, 0.1);
  const n = e.s.chains[0].balls.length;
  run(e, 4);
  assert.ok(e.s.full);
  assert.equal(e.s.chains[0].balls.length, n);
});

test('a saved game carries on exactly where it was', () => {
  const a = new Engine(4, { seed: 9 });
  run(a, 4);
  fireAt(a, 1500, 2);
  run(a, 0.05);
  const b = new Engine(4, { state: JSON.parse(JSON.stringify(a.s)) });
  b.acc = a.acc;
  run(a, 5);
  run(b, 5);
  assert.deepEqual(JSON.parse(JSON.stringify(b.s)), JSON.parse(JSON.stringify(a.s)));
});

test('every level can be won and none gets stuck', () => {
  for (const l of LEVELS) {
    const wins = [1, 2, 3].map((seed) => play(l.id, { every: 0.8, error: 1, seed }));
    assert.ok(wins.some((r) => r.won), `${l.name} was never won`);
    assert.ok(wins.every((r) => r.won || r.lost), `${l.name} got stuck`);
  }
});

test('preview agrees with real moving shots on all 30 levels and leaves the state untouched', () => {
  for (const l of LEVELS) {
    const e = new Engine(l.id, { seed: 1025 });
    run(e, 5);
    const c = e.s.chains[0];
    const visible = c.balls.filter(b => !e.hidden(e.tracks[0], b.d));
    const p = e.tracks[0].at(visible.at(-3).d);
    e.aimAt(p.x, p.y);
    if (l.id % 2) e.s.zoom = 3;
    const before = JSON.stringify(e.s);
    const prediction = e.preview();
    assert.equal(JSON.stringify(e.s), before);
    assert.deepEqual(e.drain(), []);
    assert.ok(prediction && prediction.slot, l.name);
    const id = e.s.id;
    assert.ok(e.shoot());
    let landed;
    for (let i = 0; i < 120 && !landed; i++) {
      e.tick(1 / 120);
      landed = e.drain().find(o => o.type === 'land');
    }
    assert.equal(landed.c, prediction.color);
    assert.equal(landed.x, prediction.x);
    assert.equal(landed.y, prediction.y);
    const ci = e.s.chains.findIndex(chain => chain.balls.some(b => b.id === id));
    assert.deepEqual(e.where(e.tracks[ci], e.s.chains[ci].balls.find(b => b.id === id).d), prediction.slot);
    const matched = run(e, 0.23).some(o => o.type === 'match' && o.depth === 0);
    assert.equal(prediction.match, matched, l.name);
  }
});

test('the guide recognizes a golden fish that will intercept a shot, and open air', () => {
  const e = board(row([0, 1, 1, 2], 2400));
  e.aimAt(500, 0);
  e.s.treat = { x: 500, y: 630, t: 3 };
  assert.ok(e.preview().treat);
  e.s.treat = null;
  e.aimAt(500, 1600);
  assert.equal(e.preview(), null);
});

test('Zoomies charges from eight matches, expires, and cannot charge itself', () => {
  const e = board([]);
  e.configure({ superZoom: false }); // exercise the original six-second Zoomies
  const match = () => {
    const c = e.s.chains[0];
    c.balls = row([0, 1, 1, 1, 2], 2400).map(([color, d]) => ({ id: e.s.id++, c: color, d, v: 0, w: 1 }));
    assert.ok(e.tryMatch(c, e.tracks[0], 2, { depth: 0, shot: true }));
  };
  for (let i = 0; i < 7; i++) match();
  assert.equal(e.s.zoom, 0);
  assert.equal(e.s.charge, 7);
  match();
  assert.equal(e.s.zoom, 6);
  for (let i = 0; i < 9; i++) match();
  assert.equal(e.s.charge, 0);
  assert.equal(e.drain().filter(o => o.type === 'zoom').length, 1);
  run(e, 6.1);
  assert.equal(e.s.zoom, 0);
  match();
  assert.equal(e.s.charge, 1);
});

test('rainbow status survives save, expiry in flight and a different loaded color', () => {
  const e = board(row([0, 1, 1, 2], 2400));
  e.s.zoom = 0.01;
  e.s.cur = 0;
  e.s.next = 2;
  const target = e.tracks[0].at(2400 + D * 1.5);
  e.aimAt(target.x, target.y);
  assert.ok(e.preview().match);
  assert.ok(e.shoot());
  assert.equal(e.s.shots[0].rainbow, true);
  assert.ok(e.onBoard().includes(e.s.next));
  assert.equal(e.s.cur, 2);
  const resumed = new Engine(1, { state: JSON.parse(JSON.stringify(e.s)) });
  const ev = run(resumed, 1);
  assert.equal(resumed.s.zoom, 0);
  assert.equal(list(resumed), '02');
  assert.equal(ev.find(o => o.type === 'land').c, 1);
});

test('rapid fire reloads twice as fast and respects aim, cooldown and queued shots', () => {
  const e = board(row([0, 1, 1, 2], 2400));
  e.s.zoom = 4;
  e.s.aim = 2;
  fireAt(e, 2400, 0);
  assert.equal(e.s.reload, 0.08);
  assert.equal(e.shoot(), false);
  const copy = JSON.stringify(e.s);
  e.preview();
  assert.equal(JSON.stringify(e.s), copy);
  run(e, 0.09);
  assert.ok(e.shoot());
  e.s.zoom = 0;
  run(e, 0.09);
  assert.ok(e.shoot());
  assert.equal(e.s.reload, 0.16);
});

test('a v1 save retains live progress with no Zoomies fields', () => {
  const old = new Engine(8, { seed: 11 });
  run(old, 3);
  old.shoot();
  delete old.s.charge;
  delete old.s.zoom;
  delete old.s.shots[0].rainbow;
  const resumed = new Engine(8, { state: JSON.parse(JSON.stringify(old.s)) });
  assert.equal(resumed.s.charge, 0);
  assert.equal(resumed.s.zoom, 0);
  assert.deepEqual(resumed.s.chains, old.s.chains);
  assert.ok(run(resumed, 1).some(e => e.type === 'land' || e.type === 'miss'));
});

test('an unobstructed shot through a tunnel misses the hidden chain', () => {
  const e = new Engine(26, { seed: 1025 });
  run(e, 5);
  const d = e.s.chains[0].balls.at(-3).d;
  assert.ok(e.tracks[0].inTunnel(d));
  const p = e.tracks[0].at(d);
  e.aimAt(p.x, p.y);
  assert.equal(e.preview(), null);
  e.shoot();
  assert.ok(run(e, 1).some(o => o.type === 'miss'));
});
