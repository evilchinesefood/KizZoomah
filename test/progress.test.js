const test = require('node:test');
const assert = require('node:assert/strict');
require('../tools/bot.js');
require('../js/progress.js');
const { total, restore, award, catalog } = globalThis.MZ.progress;

function clear(save, levelId, bestCombo, timeBonus, mode = 'adventure') {
  return award(save, { mode, phase: 'won', levelId, bestCombo, timeBonus });
}

test('old saves get one star per confirmed clear, including a completed campaign', () => {
  const save = { reached: 2, adv: { level: 8 }, accessory: 4, collar: 1 };
  restore(save);
  assert.equal(total(save), 8);
  assert.equal(save.stars[8], 0);
  assert.equal(save.collar, 1);
  assert.equal(save.accessory, 0);
  save.reached = 10;
  restore(save);
  assert.equal(total(save), 30);
});

test('stars measure a single run, never regress and never stack on repeat', () => {
  const save = { reached: 0 };
  restore(save);
  assert.equal(clear(save, 0, 1, 0).count, 1);
  assert.equal(clear(save, 0, 2, 0).count, 2);
  assert.equal(clear(save, 0, 1, 520, 'replay').count, 2);
  assert.equal(total(save), 2);
  assert.deepEqual(clear(save, 0, 2, 520, 'replay').unlocked, ['Bow']);
  assert.deepEqual(clear(save, 0, 2, 520).unlocked, []);
  assert.equal(clear(save, 0, 1, 0).best, 3);
  assert.equal(clear(save, 1, 3, 1200, 'endless'), null);
  assert.equal(award(save, { levelId: 2, mode: 'adventure', phase: 'lost' }), null);
  assert.equal(total(save), 3);
});

test('all star rewards unlock once, can be equipped, and never consume stars', () => {
  const save = { reached: 0 };
  restore(save);
  const unlocks = [];
  for (let i = 0; i < 30; i++) unlocks.push(...clear(save, i, 2, 500).unlocked);
  const items = Object.values(catalog).flat().filter(([, cost, metric]) => cost > 0 && !metric);
  const stars = items.map(([name]) => name);
  assert.deepEqual(unlocks.filter(name => stars.includes(name)).sort(), stars.sort());
  for (let collar = 0; collar < 5; collar++) for (let accessory = 0; accessory < 5; accessory++) {
    const s = { ...save, collar, accessory };
    restore(s);
    assert.equal(s.collar, collar);
    assert.equal(s.accessory, accessory);
    assert.equal(total(s), 90);
  }
});
