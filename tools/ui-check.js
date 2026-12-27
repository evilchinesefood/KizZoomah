// Drives the real page with touches at iPhone size and checks what happens.
// Usage: serve the folder on port 8123, then: node tools/ui-check.js
const { chromium, devices } = require('playwright');
const assert = require('assert');
const URL = process.env.URL || 'http://localhost:8123/';
const PHONE = devices['iPhone 14 Pro'];

(async () => {
  const browser = await chromium.launch({ args: ['--autoplay-policy=user-gesture-required'] });
  const errors = [];
  async function open(saved, phone) {
    const context = await browser.newContext({ ...(phone || PHONE), serviceWorkers: 'block' });
    const page = await context.newPage();
    page.on('pageerror', (e) => errors.push(e.stack));
    page.on('console', (m) => m.type() === 'error' && !/service|script/i.test(m.text()) && errors.push(m.text()));
    await context.addInitScript((s) => { if (!localStorage.getItem('mariazuma.v1')) localStorage.setItem('mariazuma.v1', JSON.stringify(s)); }, { seen: true, ...saved });
    await page.goto(URL);
    await page.waitForTimeout(300);
    const cdp = await context.newCDPSession(page);
    const touch = (type, at) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: at ? [{ x: at[0], y: at[1] }] : [] });
    const at = (x, y) => page.evaluate(([a, b]) => { const v = MZ.debug.view.view, p = v.toScreen(a, b); return [p[0] / v.dpr, p[1] / v.dpr]; }, [x, y]);
    const state = () => page.evaluate(() => { const s = MZ.debug.engine.s; return { shots: s.id, cur: s.cur, next: s.next, angle: s.angle, aim: MZ.debug.view.showAim, t: s.t, score: s.score }; });
    return { context, page, cdp, touch, at, state };
  }
  const checks = {
    async 'tap, hold, swap and cancel'() {
      const { page, touch, at, state } = await open();
      await page.tap('#adventure');
      await page.tap('.tile');
      await page.waitForTimeout(2600);
      const kizzy = await at(500, 800);
      const right = await at(700, 800);
      const shots = () => page.evaluate(() => MZ.debug.engine.s.shots.length);

      await touch('touchStart', right);
      await touch('touchEnd');
      assert.equal(await shots(), 1, 'a tap fires');
      assert.ok(Math.abs((await state()).angle) < 0.05, 'toward the tap');
      await page.waitForTimeout(700);

      await touch('touchStart', right);
      await touch('touchMove', await at(500, 1200));
      await page.waitForTimeout(60);
      let s = await state();
      assert.ok(s.aim && Math.abs(s.angle - Math.PI / 2) < 0.05, 'sliding aims');
      assert.equal(await shots(), 0, 'and does not fire yet');
      await touch('touchEnd');
      assert.equal(await shots(), 1, 'letting go fires');
      await page.waitForTimeout(700);

      s = await state();
      await touch('touchStart', kizzy);
      await touch('touchEnd');
      const t = await state();
      assert.deepEqual([t.cur, t.next], [s.next, s.cur], 'tapping Kizzy swaps');

      await touch('touchStart', right);
      await touch('touchMove', kizzy);
      await touch('touchEnd');
      assert.equal(await shots(), 0, 'sliding back onto Kizzy calls it off');
    },
    async 'turning the phone keeps the game going'() {
      const { page, touch, at, state } = await open({ reached: 4 });
      await page.evaluate(() => { MZ.debug.save.adv = { level: 4, score: 0, lives: 3 }; MZ.debug.start(4, 'adventure'); });
      await page.waitForTimeout(1500);
      const before = await state();
      await page.setViewportSize({ width: 852, height: 340 });
      await page.waitForTimeout(500);
      const wide = await page.evaluate(() => MZ.debug.view.view.wide);
      assert.ok(wide, 'the board turns sideways');
      assert.ok((await state()).t > before.t, 'without restarting');
      for (const [x, y] of [[900, 760], [540, 1300], [200, 700]]) {
        const p = await at(x, y);
        assert.ok(p[0] > 0 && p[0] < 852 && p[1] > 0 && p[1] < 340, 'and stays on screen');
        await touch('touchStart', p);
        await touch('touchEnd');
        const want = Math.atan2(y - 760, x - 500);
        assert.ok(Math.abs((await state()).angle - want) < 0.05, 'touches still land where they should');
        await page.waitForTimeout(250);
      }
    },
    async 'closing the page keeps the game'() {
      const { page, state } = await open({ adv: { level: 6, score: 9000, lives: 2 }, reached: 2 });
      await page.tap('#continue');
      await page.waitForTimeout(3000);
      await page.evaluate(() => { MZ.debug.engine.score(340); });
      const before = await state();
      await page.reload();
      await page.waitForTimeout(400);
      await page.tap('#continue');
      await page.waitForTimeout(200);
      const after = await state();
      assert.ok(after.t >= before.t && after.t < before.t + 1 && after.score === before.score, 'same moment, same score');
      assert.equal(await page.textContent('#dialog-title'), 'Welcome back');
      await page.tap('#dialog-buttons button');
      await page.waitForTimeout(400);
      assert.ok((await state()).t > after.t, 'and it plays on');
      assert.equal(await page.textContent('#score'), '9,340');
    },
    async 'lives run out, then back to the start of the world'() {
      const { page } = await open({ adv: { level: 5, score: 4000, lives: 2 }, reached: 1 });
      const lose = async () => {
        await page.waitForTimeout(700);
        await page.evaluate(() => { const e = MZ.debug.engine; e.s.chains[0].balls.at(-1).d = e.tracks[0].length; });
        await page.waitForSelector('#veil:not([hidden])', { timeout: 9000 });
      };
      await page.tap('#continue');
      await lose();
      assert.equal(await page.textContent('#dialog-text'), 'One life left.');
      await page.tap('#dialog-buttons button');
      await lose();
      assert.equal(await page.textContent('#dialog-title'), 'Game over');
      await page.tap('#dialog-buttons button');
      assert.equal(await page.textContent('#level'), 'Level 2-1');
      assert.equal(await page.textContent('#lives'), '3');
    },
    async 'a whole level can be won by touch'() {
      const { page, touch } = await open();
      await page.tap('#adventure');
      await page.tap('.tile');
      const end = Date.now() + 75000;
      while (Date.now() < end && (await page.evaluate(() => MZ.debug.engine.s.phase)) === 'play') {
        const p = await page.evaluate(() => { // the best visible orb for the loaded colour
          const e = MZ.debug.engine, s = e.s, t = e.tracks[0], b = s.chains[0].balls, v = MZ.debug.view.view, keep = s.angle;
          let best = null;
          b.forEach((o, i) => {
            if (o.c !== s.cur || e.hidden(t, o.d)) return;
            const q = t.at(o.d);
            e.aimAt(q.x, q.y);
            const h = e.trace(3000).hit;
            if (!h || Math.hypot(h.x - q.x, h.y - q.y) > 3) return;
            const pair = (b[i + 1] && b[i + 1].c === o.c) || (b[i - 1] && b[i - 1].c === o.c);
            const value = (pair ? 10 : 0) + o.d / t.length;
            if (!best || value > best.value) best = { value, q };
          });
          s.angle = keep;
          const w = best ? best.q : { x: 200 + Math.random() * 600, y: 300 };
          const a = v.toScreen(w.x, w.y);
          return [a[0] / v.dpr, a[1] / v.dpr];
        });
        await touch('touchStart', p);
        await touch('touchEnd');
        await page.waitForTimeout(260);
      }
      await page.waitForSelector('#veil:not([hidden])', { timeout: 9000 });
      assert.equal(await page.textContent('#dialog-title'), 'Level cleared!');
      await page.tap('#dialog-buttons button');
      assert.equal(await page.textContent('#level'), 'Level 1-2');
      const sound = await page.evaluate(() => MZ.audio.state);
      assert.equal(sound, 'running', 'sound was unlocked by touch');
    },
    async 'nothing spills off small screens'() {
      await Promise.all([[320, 568], [375, 547], [430, 932], [568, 320], [667, 331], [932, 430], [720, 900]].map(async ([width, height]) => {
        const { page } = await open({ adv: { level: 6, score: 9000, lives: 2 }, reached: 4, best: 12345 }, { ...PHONE, viewport: { width, height } });
        const spill = (sel) => page.evaluate((q) => [...document.querySelectorAll(q)].filter((e) => e.offsetParent !== null || getComputedStyle(e).position === 'fixed')
          .map((e) => [e.id || e.tagName, e.getBoundingClientRect()]).filter(([, r]) => r.width && (r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1)).map(([n]) => n), sel);
        assert.deepEqual(await spill('#title h1, #title button, #best'), [], `title at ${width}x${height}`);
        const art = await page.evaluate(() => document.getElementById('art').getBoundingClientRect().height);
        assert.ok(art > 90, `Kizzy has room at ${width}x${height}: ${art}`);
        await page.tap('#continue');
        await page.waitForTimeout(200);
        assert.deepEqual(await spill('#hud, #hud *, #stage'), [], `game at ${width}x${height}`);
        await page.tap('#pause');
        assert.deepEqual(await spill('#dialog, #dialog-buttons button'), [], `pause at ${width}x${height}`);
      }));
    },
  };
  const results = await Promise.allSettled(Object.values(checks).map((f) => f()));
  Object.keys(checks).forEach((name, i) => console.log(results[i].status === 'fulfilled' ? 'ok     ' : 'FAILED ', name, results[i].reason ? '\n        ' + results[i].reason.message.split('\n').slice(0, 6).join('\n        ') : ''));

  // Frame cost on the busiest level, with the processor slowed four times.
  const { page, cdp } = await open({ reached: 4, adv: { level: 14, score: 0, lives: 3 } });
  await page.evaluate(() => MZ.debug.start(14, 'adventure'));
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  const cost = await page.evaluate(() => {
    const { engine, view } = MZ.debug, times = [];
    for (let i = 0; i < 240; i++) {
      const a = performance.now();
      engine.update(1 / 60);
      view.drawFrame(1 / 60, engine);
      times.push(performance.now() - a);
    }
    times.sort((x, y) => x - y);
    return { typical: times[120].toFixed(1), slow: times[228].toFixed(1) };
  });
  console.log(`frame cost at 4x slowdown: ${cost.typical} ms typical, ${cost.slow} ms at the 95th percentile (16.7 is the budget)`);
  if (errors.length) console.log('PAGE ERRORS', [...new Set(errors)]);
  await browser.close();
  process.exit(results.some((r) => r.status === 'rejected') || errors.length ? 1 : 0);
})();
