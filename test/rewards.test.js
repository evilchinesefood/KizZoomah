const test = require('node:test');
const assert = require('node:assert/strict');
require('../tools/bot.js');
require('../js/progress.js');
const { LEVELS, POWERS, progress } = globalThis.MZ;
const { award, badges, catalog, challenge, metrics, owned, pet, price, requirement, restore, track } = progress;

function start(data = {}) {
  restore(data);
  return data;
}
function run(levelId, mode = 'adventure', changes) {
  return { levelId, t: 40, score: 7500, bestCombo: 4, timeBonus: 200, mode, phase: 'won', ...changes };
}
const repeat = (n, type, data) => Array.from({ length: n }, () => ({ type, ...data }));

test('track records keep independent personal bests, with Cozy wins separate', () => {
  const save = start();
  const cozy = run(0, 'cozy');
  track(save, cozy, [{ type: 'shoot' }, { type: 'land' }]);
  assert.equal(award(save, cozy).count, 0);
  assert.deepEqual(save.cozyRecords[0], { time: 40, score: 7500, combo: 4 });
  assert.equal(save.cozyWins[0], true);
  assert.equal(save.records[0].score, 0);
  assert.equal(save.stars[0], 0);
  assert.equal(save.paws[0], false);
  assert.equal(owned(save, 'collar', 7), true);
  assert.equal(requirement(save, 'accessory', 5), 'Clear 2 more Cozy tracks');
  award(save, run(0, 'adventure', { score: 5100, bestCombo: 2 }));
  award(save, run(0, 'replay', { t: 50, score: 6200, bestCombo: 1 }));
  award(save, run(0, 'replay', { t: 38, score: 4900, bestCombo: 3 }));
  assert.deepEqual(save.records[0], { time: 38, score: 6200, combo: 3 });
  assert.equal(save.stats.wins, 4);
  assert.equal(save.stats.improved, 1);
  assert.equal(award(save, run(0, 'endless', { phase: 'lost' })), null);
  assert.equal(save.stats.wins, 4);
});

test('resume counts only new actions, including misses, fish and feather side shots', () => {
  const save = start({ runs: { adventure: run(0, 'adventure', { t: 0 }) } });
  const s = save.runs.adventure;
  s.t = 10;
  track(save, s, [{ type: 'swap' }, { type: 'shoot', count: 3 }, { type: 'land' },
    { type: 'miss', side: true }, { type: 'treat', side: true }, { type: 'power', kind: 'swipe' }]);
  const next = start(JSON.parse(JSON.stringify(save))), resumed = next.runs.adventure;
  resumed.t = 15;
  track(next, resumed, []);
  resumed.t = 16;
  track(next, resumed, [{ type: 'shoot' }, { type: 'treat' }, { type: 'shoot' }, { type: 'miss' }]);
  assert.equal(award(next, resumed).paw, false);
  const { shots, hits, misses, fish, seconds, powers } = next.stats;
  assert.deepEqual({ shots, hits, misses, fish, seconds, powers }, {
    shots: 3, hits: 2, misses: 1, fish: 2, seconds: 16, powers: { swipe: 1 },
  });
});

test('a legacy mid-level save keeps its rewards and earns stars without credit for unknown shots', () => {
  const s = run(0, 'replay', { t: 30 });
  const save = start({ reached: 2, runs: { replay: s }, collar: 1, accessory: 1, endless: { 7: 9900 } });
  assert.equal(save.stats.wins, 6);
  assert.equal(save.stats.high, 9900);
  assert.equal(save.collar, 1);
  assert.equal(save.accessory, 1);
  s.t++;
  track(save, s, [{ type: 'shoot' }, { type: 'land' }]);
  const result = award(save, s);
  assert.equal(result.paw, false);
  assert.equal(result.count, 3);
  assert.equal(save.stats.seconds, 1);
  assert.equal(save.badges[27], false);
});

test('paw thresholds require a win and remain earned when replaying or missing the target', () => {
  const save = start();
  function attempt(hits, phase = 'won') {
    const s = run(5, 'replay', { phase });
    track(save, s, [...repeat(hits + 1, 'shoot'), ...repeat(hits, 'land'), { type: 'miss' }]);
    return award(save, s);
  }
  assert.equal(attempt(9, 'lost'), null);
  assert.equal(save.paws[5], false);
  assert.equal(attempt(8).paw, false);
  assert.equal(attempt(9).paw, true);
  assert.equal(attempt(9).paw, false);
  assert.equal(attempt(8).paw, false);
  assert.equal(save.paws[5], true);
  assert.equal(metrics(save).paws, 1);
});

test('all 30 goals, badges and 24 unlockable wardrobe items are reachable once and survive reload', () => {
  const save = start();
  assert.equal(price(save, 'collar', 1), '★ 1');
  assert.equal(requirement(save, 'accessory', 7), 'Earn 1 more golden paw');
  assert.equal(catalog.collar.length, 13);
  assert.equal(catalog.accessory.length, 13);
  assert.equal(new Set(LEVELS.map(l => challenge(l.id))).size, 30);
  assert.equal(badges.length, 30);
  const rewards = [];
  for (let i = 0; i < 30; i++) rewards.push(...pet(save, i === 1));
  for (const l of LEVELS) {
    const s = run(l.id, 'adventure', { streak: 9 });
    const events = [...repeat(35, 'shoot'), ...repeat(33, 'land'), ...repeat(2, 'treat'),
      ...repeat(25, 'match', { n: 6 }), ...repeat(100, 'pop'), ...repeat(3, 'gap'),
      ...repeat(3, 'zoom'), { type: 'superZoom' }, { type: 'megaZoom' }];
    if (l.id !== 2) events.push(...POWERS.map(kind => ({ type: 'power', kind })));
    rewards.push(...track(save, s, events));
    const prize = award(save, s);
    assert.ok(prize.paw, challenge(l.id));
    rewards.push(...prize.unlocked);
    if (l.id < 10) {
      const cozy = run(l.id, 'cozy');
      rewards.push(...track(save, cozy, []), ...award(save, cozy).unlocked);
    }
  }
  rewards.push(...award(save, run(0, 'replay', { score: 8000 })).unlocked);
  rewards.push(...track(save, run(0, 'endless', { phase: 'play' }), repeat(7000, 'pop')));
  assert.deepEqual(metrics(save), { stars: 90, paws: 30, cozy: 10, badges: 30 });
  const expected = badges.map(([name]) => name).concat(Object.values(catalog).flat().filter(([, n]) => n).map(([name]) => name));
  assert.deepEqual(rewards.sort(), expected.sort());
  for (let i = 0; i < 13; i++) {
    const clone = start(JSON.parse(JSON.stringify({ ...save, collar: i, accessory: i })));
    for (const part of Object.keys(catalog)) {
      assert.equal(clone[part], i);
      assert.equal(price(clone, part, i), 'Owned');
      assert.equal(requirement(clone, part, i), '');
    }
    assert.deepEqual(pet(clone, true), []);
    assert.deepEqual(metrics(clone), metrics(save));
  }
});
