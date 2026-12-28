// Integration checks for the 2.2 settings and the separate Cozy save.
// URL may point to staging or a hosted game. Each run gets a temporary profile.
const { chromium, webkit, devices } = require('playwright');
const assert = require('node:assert/strict');
const url = process.env.URL || 'http://127.0.0.1:8123/';

async function check(type) {
  const browser = await type.launch();
  try {
    const page = await browser.newPage({ ...devices['iPhone 14 Pro'], serviceWorkers: 'block' });
    const errors = [];
    page.setDefaultTimeout(10000);
    page.on('pageerror', e => errors.push(e.message));
    page.on('response', r => { if (r.status() >= 400) errors.push(r.status() + ' ' + r.url()); });
    await page.goto(url);
    const tap = selector => page.tap(selector);
    const button = name => page.locator('#prefs').getByRole('button', { name, exact: true }).tap();
    const read = () => page.evaluate(() => JSON.parse(localStorage.getItem('mariazuma.v1')));
    await tap('#settings');
    await button('2.0 rules');
    let s = (await read()).settings;
    for (const k of ['back', 'slow', 'bomb', 'aim', 'zoomies', 'fish', 'rapid']) assert.equal(s[k], true, k);
    const powers = await page.evaluate(() => MZ.POWERS);
    const special = await page.evaluate(() => MZ.SPECIALS);
    assert.equal(powers.length, 10);
    assert.equal(special.length, 6);
    for (const k of [...powers.slice(4), ...special, 'superZoom', 'megaZoom']) assert.equal(s[k], false, k);
    await button('All features');
    await tap('#pref-zoomies');
    assert.ok(await page.isDisabled('#pref-superZoom'));
    await button('Powers');
    assert.ok(await page.isDisabled('#pref-tuna'));
    await button('Play');
    await tap('#pref-zoomies');
    for (const [name, keys] of [['Powers', powers], ['Pom-poms', special]]) {
      await button(name);
      assert.equal(await page.locator('#options canvas').count(), keys.length);
      await button('All off');
      for (const key of keys) {
        assert.equal((await read()).settings[key], false);
        await tap('#pref-' + key);
        assert.equal((await read()).settings[key], true);
      }
    }
    await button('Display');
    await tap('#pref-reduced');
    await tap('#pref-contrast');
    await page.selectOption('#pref-particles', 'off');
    await button('Sound');
    for (const k of ['effects', 'voice', 'music', 'ambience']) await page.fill('#pref-' + k + 'Volume', '35');
    await tap('#done');
    await page.reload();
    s = await page.evaluate(() => MZ.debug.save.settings);
    assert.ok(s.reduced && s.contrast);
    assert.equal(s.particles, 'off');
    assert.deepEqual([s.effectsVolume, s.voiceVolume, s.musicVolume, s.ambienceVolume], [35, 35, 35, 35]);
    await tap('#continue');
    await tap('#dialog-buttons button');
    await page.waitForFunction(() => MZ.debug.engine.s.t > 0.8);
    await tap('#pause');
    const t = (await read()).runs.adventure.t;
    // Simulate active effects just before the player changes their preferences.
    await page.evaluate(() => {
      const s = MZ.debug.engine.s;
      Object.assign(s, { shield: true, feather: 5, zoom: 3, zoomStage: 2 });
      s.chains[0].balls[0].special = 'tangled';
      s.chains[0].balls[1].p = 'swipe';
    });
    await tap('#pause-settings');
    await button('2.0 rules');
    await tap('#pref-zoomies');
    await tap('#done');
    const run = (await read()).runs.adventure;
    assert.equal(run.t, t);
    assert.equal(run.shield, false);
    assert.equal(run.feather + run.zoom, 0);
    assert.ok(!run.chains[0].balls.some(b => b.special || b.p));
    assert.ok(await page.isHidden('#zoom-label'));
    await tap('#dialog-buttons button:last-child');
    const before = await read();
    await tap('#cozy');
    await tap('#index button:last-child');
    await page.waitForFunction(() => document.getElementById('world-number').textContent === 'World 10 of 10');
    await tap('#mode-adventure');
    assert.ok(await page.isDisabled('#go'));
    await tap('#mode-cozy');
    assert.ok(await page.isEnabled('#go'));
    await tap('#go');
    await page.waitForFunction(() => MZ.debug.engine.s.t > 0.5);
    assert.equal(await page.textContent('#lives'), '∞');
    assert.ok(await page.isHidden('#star-time'));
    await tap('#pause');
    const cozy = (await read()).runs.cozy;
    await page.reload();
    await tap('#continue');
    assert.equal(await page.evaluate(() => MZ.debug.engine.s.t), cozy.t);
    await tap('#dialog-buttons button');
    await page.evaluate(() => {
      const s = MZ.debug.engine.s;
      s.full = true;
      for (const c of s.chains) c.balls = [];
    });
    await page.waitForSelector('#dialog-title:visible');
    assert.equal(await page.textContent('#dialog-title'), 'Cozy clear!');
    await tap('#dialog-buttons button:last-child');
    const after = await read();
    assert.deepEqual(after.adv, before.adv);
    assert.deepEqual(after.runs.adventure, before.runs.adventure);
    assert.deepEqual(after.stars, before.stars);
    assert.equal(after.reached, 0);
    assert.ok(after.cozyWins[27]);
    await tap('#book');
    for (const name of ['paws', 'stats', 'badges']) await tap('[data-page=' + name + ']');
    await tap('#close-book');
    await tap('#wardrobe');
    await tap('#collar-choices button:nth-child(8)');
    await tap('#wear');
    assert.equal((await read()).collar, 7);
    await page.reload();
    assert.equal(await page.evaluate(() => MZ.debug.view.collar), 7);
    assert.deepEqual(errors, []);
    console.log(type.name(), 'OK: presets, individual controls, audio, pause changes, saves, Cozy, rewards, wardrobe');
  } finally {
    await browser.close();
  }
}

(async () => {
  for (const type of [chromium, webkit]) await check(type);
})().catch(err => { console.error(err); process.exitCode = 1; });
