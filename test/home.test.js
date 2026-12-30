const test = require('node:test');
const assert = require('node:assert/strict');
require('../js/home.js');
const { HomeRing } = globalThis.MZ;

test('home aim follows the visible ring across the angle seam and multiple turns', () => {
  const ring = new HomeRing();
  for (let turn = 0; turn < 15; turn++) {
    for (let i = 0; i < ring.slots.length; i++) {
      const a = ring.angle(i);
      assert.equal(ring.target(Math.atan2(Math.sin(a), Math.cos(a))), i);
    }
    ring.update(5, false);
  }
});

test('a shot pops its matching pair, reloads once and refills without a level', () => {
  const ring = new HomeRing();
  assert.ok(ring.fire(0));
  assert.equal(ring.current, 1);
  assert.equal(ring.shot.color, 0);
  assert.equal(ring.fire(Math.PI), false);
  assert.equal(ring.update(0.08, false), undefined);
  const hits = ring.update(0.08, false);
  assert.deepEqual(hits.map(hit => hit.color), [0, 0]);
  assert.equal(ring.shot, null);
  assert.equal(ring.slots.filter(slot => slot.refill).length, 2);
  ring.update(0.25, false);
  assert.ok(ring.slots.every(slot => slot.refill === 0));
  assert.ok(ring.slots.slice(0, 2).every(slot => slot.color !== 0));
});

test('quiet play gives instant feedback and wraps a matching group across slot zero', () => {
  const ring = new HomeRing();
  ring.slots.at(-1).color = 0;
  ring.fire(0);
  assert.equal(ring.update(0.01, true).length, 3);
  assert.equal(ring.rotation, 0);
  assert.equal(ring.shot, null);
  assert.ok(ring.slots.every(slot => slot.refill === 0));
  ring.fire(ring.angle(3));
  assert.equal(ring.update(0.01, true).length, 1);
});

test('even an entirely matching ring pops each slot exactly once', () => {
  const ring = new HomeRing();
  for (const slot of ring.slots) slot.color = ring.current;
  ring.fire(-Math.PI);
  const hits = ring.update(0.2, false);
  assert.equal(new Set(hits.map(hit => hit.angle)).size, ring.slots.length);
});
