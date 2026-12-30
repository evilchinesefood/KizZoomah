// Drives the real page with touches at iPhone size and checks what happens.
// Usage: serve the folder on port 8123, then: node tools/ui-check.js
const { chromium, devices } = require('playwright');
const assert = require('assert');
const URL = process.env.URL || 'http://localhost:8123/';
const PHONE = devices['iPhone 14 Pro'];

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN, args: ['--autoplay-policy=user-gesture-required'] });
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
    async 'home ring shoots by touch without starting a level or touching the save'() {
      const { page, at, touch } = await open({ adv: { level: 2, score: 1200, lives: 2 } });
      const saved = () => page.evaluate(() => localStorage.getItem('mariazuma.v1'));
      const before = await saved();
      const fire = async (x, y) => {
        const point = await at(x, y);
        await touch('touchStart', point);
        await touch('touchEnd');
      };
      const colors = () => page.evaluate(() => MZ.debug.ring.slots.map(slot => slot.color));
      const initial = await colors();
      await fire(875, 500);
      await page.waitForFunction(() => MZ.debug.ring.current === 1 && !MZ.debug.ring.shot);
      assert.notDeepEqual(await colors(), initial);
      await touch('touchStart', await at(500, 125));
      await touch('touchMove', await at(500, 500));
      await touch('touchEnd');
      assert.equal(await page.evaluate(() => MZ.debug.ring.current), 1, 'sliding back cancels');
      await page.setViewportSize({ width: 852, height: 393 });
      await page.waitForTimeout(350);
      await touch('touchStart', await at(500, 500));
      await touch('touchMove', await at(500, 875));
      await touch('touchEnd');
      await page.waitForFunction(() => MZ.debug.ring.current === 2 && !MZ.debug.ring.shot);
      await page.focus('#art');
      await page.keyboard.press('Space');
      await page.waitForFunction(() => MZ.debug.ring.current === 3 && !MZ.debug.ring.shot);
      assert.equal(await saved(), before);
      assert.ok(await page.evaluate(() => MZ.debug.engine === null && !document.getElementById('title').hidden));
      await fire(500, 500);
      assert.equal(await page.evaluate(() => MZ.debug.save.stats.pets), 1);
      await page.tap('#continue');
      assert.equal(await page.evaluate(() => MZ.debug.engine.s.levelId), 2);
    },
    async 'Kizzy renders in every outfit and keeps the loaded pom on the shot axis'() {
      const { page } = await open();
      const count = await page.evaluate(async () => {
        await Promise.all([...document.images].map(img => img.decode()));
        const canvas = MZ.makeCanvas(260, 260), g = canvas.getContext('2d', { willReadFrequently: true });
        g.translate(130, 130);
        const outfits = new Set();
        for (let collar = 0; collar < MZ.progress.catalog.collar.length; collar++) {
          for (let accessory = 0; accessory < MZ.progress.catalog.accessory.length; accessory++) {
            g.clearRect(-130, -130, 260, 260);
            const options = { t: 1, angle: -1.2, collar, accessory };
            MZ.drawKizzy(g, { ...options, portrait: true });
            if (!g.getImageData(130, 130, 1, 1).data[3]) throw Error('Missing face');
            outfits.add(canvas.toDataURL());
            const angle = accessory * Math.PI / 6;
            let loaded = false;
            MZ.drawKizzy(g, { ...options, angle, cur: 1, next: 2, aiming: true, hold: 1,
              orb(c, x, y) {
                if (c !== 1) return;
                loaded = true;
                if (Math.hypot(1.2 * x - MZ.HOLD * Math.cos(angle), 1.2 * y - MZ.HOLD * Math.sin(angle)) > 0.01)
                  throw Error('Pom-pom drifted out of position');
              },
            });
            if (!loaded) throw Error('Missing loaded pom-pom');
          }
        }
        return outfits.size;
      });
      assert.equal(count, 169);
    },
    async 'outfits preview, respect locks and persist across reloads'() {
      const { page } = await open({ reached: 1 });
      await page.tap('#wardrobe');
      assert.equal(await page.textContent('#closet-stars'), '★ 3 / 90');
      await page.tap('#accessory-choices button:nth-child(5)');
      assert.ok(await page.isDisabled('#wear'));
      assert.match(await page.textContent('#look'), /Moon hat/);
      await page.tap('#close-closet');
      assert.equal(await page.evaluate(() => MZ.debug.view.accessory), 0);
      await page.tap('#wardrobe');
      await page.tap('#accessory-choices button:nth-child(2)');
      await page.tap('#collar-choices button:nth-child(2)');
      await page.tap('#wear');
      await page.reload();
      assert.deepEqual(await page.evaluate(() => [MZ.debug.view.collar, MZ.debug.view.accessory]), [1, 1]);
      await page.tap('#adventure');
      await page.tap('#go');
      assert.deepEqual(await page.evaluate(() => [MZ.debug.view.collar, MZ.debug.view.accessory]), [1, 1]);
    },
    async 'the wardrobe fits portrait and landscape, including compact phones'() {
      const { page } = await open({ reached: 10, stars: Array(30).fill(3), paws: Array(30).fill(true), cozyWins: Array(30).fill(true), badges: Array(30).fill(true) });
      await page.tap('#wardrobe');
      for (const [width, height] of [[320, 568], [390, 800], [568, 320], [852, 393], [1366, 768]]) {
        await page.setViewportSize({ width, height });
        await page.waitForTimeout(100);
        const spill = await page.evaluate(() => [...document.querySelectorAll('#close-closet, #wear, #closet h2, #portrait, #look, .choices')].filter(el => {
          const r = el.getBoundingClientRect();
          return r.top < -1 || r.left < -1 || r.bottom > innerHeight + 1 || r.right > innerWidth + 1 || el.scrollWidth > el.clientWidth + 1;
        }).map(el => el.id || el.textContent));
        assert.deepEqual(spill, [], width + 'x' + height);
        const clipped = await page.evaluate(() => [...document.querySelectorAll('.choices button')].filter(b =>
          b.scrollWidth > b.clientWidth + 1 || b.scrollHeight > b.clientHeight + 1 || b.offsetHeight > b.parentNode.clientHeight + 1).map(b => b.textContent));
        assert.deepEqual(clipped, [], 'each outfit fits its scroll area at ' + width + 'x' + height);
      }
      for (const item of ['collar', 'accessory']) {
        for (const choice of await page.locator('#' + item + '-choices button').all()) {
          await choice.tap();
          assert.ok(await page.isEnabled('#wear'));
        }
      }
      await page.tap('#wear');
      assert.deepEqual(await page.evaluate(() => [MZ.debug.save.collar, MZ.debug.save.accessory]), [12, 12]);
    },
    async 'a matching touch triggers Zoomies, hold fires, release and pause stop it'() {
      const { page, touch, at } = await open({ adv: { level: 1, lives: 3, score: 0 } });
      await page.tap('#continue');
      const goal = await page.evaluate(() => {
        const e = MZ.debug.engine, s = e.s;
        // One match short of Zoomies, with a visible pair and enough toys left.
        s.charge = 7;
        s.cur = 1;
        s.chains[0].rolled = true;
        s.chains[0].balls = [0, 1, 1, 2, 2, 0, 0, 1, 3].map((c, i) => ({ c, d: 2400 + i * MZ.D, v: 0, w: 1, id: s.id++ }));
        const p = e.tracks[0].at(2400 + 1.5 * MZ.D);
        const shoot = e.shoot.bind(e);
        window.bursts = 0;
        e.shoot = () => { const ok = shoot(); if (ok && s.zoom) window.bursts++; return ok; };
        return [p.x, p.y];
      });
      await touch('touchStart', await at(...goal));
      assert.ok(await page.evaluate(() => MZ.debug.view.showAim && MZ.debug.engine.preview()?.match));
      await touch('touchEnd');
      await page.waitForSelector('#meters.active', { timeout: 4000 });
      await touch('touchStart', await at(900, 900));
      await page.waitForFunction(() => window.bursts >= 3, null, { timeout: 3000 });
      await touch('touchEnd');
      const n = await page.evaluate(() => window.bursts);
      await page.waitForTimeout(250);
      assert.equal(await page.evaluate(() => window.bursts), n);
      await page.tap('#pause');
      const remaining = await page.evaluate(() => MZ.debug.engine.s.zoom);
      assert.ok(remaining > 0 && remaining < 6);
      await page.reload();
      await page.tap('#continue');
      assert.equal(await page.evaluate(() => MZ.debug.engine.s.zoom), remaining);
      await page.tap('#dialog-buttons button');
      await page.waitForSelector('#meters:not(.active)', { timeout: 10000 });
    },
    async 'Replay after a world clear improves the record and keeps the next checkpoint'() {
      const { page } = await open({ adv: { level: 2, score: 1200, lives: 2 } });
      const tap = name => page.getByRole('button', { name, exact: true }).tap();
      const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem('mariazuma.v1')));
      const clear = async points => {
        await page.evaluate(points => {
          const s = MZ.debug.engine.s;
          s.score = points; s.full = true; s.bestCombo = 2;
          for (const c of s.chains) c.balls = [];
        }, points);
        await page.waitForSelector('#dialog.clear:visible', { timeout: 8000 });
      };
      await page.tap('#continue');
      await clear(2000);
      assert.equal(await page.textContent('#dialog-title'), 'World cleared!');
      const first = await saved();
      assert.equal(first.adv.level, 3);
      assert.equal(first.adv.score, 1200 + first.records[2].score);
      await tap('Replay');
      assert.deepEqual(await page.evaluate(() => {
        const { mode, levelId, score } = MZ.debug.engine.s;
        return [mode, levelId, score];
      }), ['replay', 2, 0]);
      await clear(8000);
      const better = await saved();
      assert.equal(await page.textContent('#dialog-title'), 'New level best!');
      assert.ok(better.records[2].score > first.records[2].score);
      assert.equal(await page.textContent('#dialog-stats dd'), better.records[2].score.toLocaleString('en-US'));
      await tap('Replay');
      await clear(500);
      const lower = await saved();
      assert.equal(lower.records[2].score, better.records[2].score);
      assert.deepEqual(lower.adv, first.adv);
      assert.equal(lower.best, first.best);
      await tap('Next level');
      assert.equal(await page.textContent('#level'), 'Level 2-1');
      assert.equal(await page.evaluate(() => MZ.debug.engine.s.mode), 'adventure');
    },
    async 'Replay is available after the final Adventure and Cozy clears'() {
      const { page } = await open({ adv: { level: 29, score: 2000, lives: 2 }, reached: 9 });
      await page.tap('#continue');
      for (const mode of ['replay', 'cozy']) {
        if (mode === 'cozy') await page.evaluate(() => MZ.debug.start(29, 'cozy'));
        await page.evaluate(() => {
          const s = MZ.debug.engine.s;
          s.score = 1000; s.full = true;
          for (const c of s.chains) c.balls = [];
        });
        await page.getByRole('button', { name: 'Replay', exact: true }).tap({ timeout: 8000 });
        assert.deepEqual(await page.evaluate(() => {
          const { engine, save } = MZ.debug;
          return [engine.s.mode, engine.s.levelId, engine.s.score, save.adv, save.reached];
        }), [mode, 29, 0, null, 10]);
      }
      const { records, cozyRecords } = await page.evaluate(() => MZ.debug.save);
      assert.ok(records[29].score > cozyRecords[29].score);
      assert.equal(cozyRecords[29].score, 1000);
    },
    async 'star replays improve a rating without risking either saved mode'() {
      const { page } = await open({ reached: 1, adv: { level: 4, lives: 2, score: 9450 }, endless: { 0: 5600 } });
      await page.tap('#continue');
      await page.waitForTimeout(700);
      await page.tap('#pause');
      await page.tap('#dialog-buttons button:last-child');
      const snapshot = () => page.evaluate(() => {
        const { adv, runs, endless, best, last } = MZ.debug.save;
        return { adv, runs, endless, best, last };
      });
      const before = await snapshot();
      await page.tap('#adventure');
      await page.tap('#stops button:first-child');
      assert.equal(await page.textContent('#go-what'), 'Replay level 1');
      await page.tap('#go');
      assert.equal(await page.evaluate(() => MZ.debug.engine.s.mode), 'replay');
      await page.evaluate(() => {
        const s = MZ.debug.engine.s;
        s.bestCombo = 2; s.full = true; s.chains[0].balls = [];
      });
      await page.waitForSelector('#rating:visible');
      assert.equal(await page.textContent('#rating'), '★★★');
      assert.deepEqual(await snapshot(), before);
      await page.tap('#dialog-buttons button:nth-child(2)');
      assert.equal(await page.textContent('#stops button:first-child span'), '★★★');
      await page.tap('#go');
      await page.waitForTimeout(600);
      await page.evaluate(() => { const e = MZ.debug.engine; e.s.chains[0].balls.at(-1).d = e.tracks[0].length; });
      await page.waitForSelector('#veil:not([hidden])');
      await page.reload();
      assert.deepEqual(await snapshot(), before);
      assert.equal(await page.evaluate(() => MZ.debug.save.stars[3]), 3);
    },
    async 'reduced motion limits pop effects and confetti'() {
      const { page } = await open();
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.tap('#continue');
      const counts = await page.evaluate(() => {
        const v = MZ.debug.view;
        v.bits = [];
        v.burst(40, 40, 0, 0);
        v.confetti();
        const quiet = v.bits.length;
        return [quiet, v.bits.filter(b => b.sprite || b.paper).length];
      });
      assert.deepEqual(counts, [1, 0]);
      await page.emulateMedia({ reducedMotion: 'no-preference' });
      assert.ok(await page.evaluate(() => {
        const v = MZ.debug.view;
        v.burst(40, 40, 0, 0);
        return v.bits.some(b => b.sprite && b.floor != null) && v.bits.some(b => b.sprite && b.floor == null);
      }));
    },
    async 'Safari artwork extends past the controls and Settings clears the status bar'() {
      const { page } = await open();
      await page.addStyleTag({ content: ':root { --safe-top: 59px; --top: calc(var(--safe-top) + 24px); --bottom: 34px; --bleed: 128px; }' });
      const checkGround = () => page.waitForFunction(() => {
        const ground = document.getElementById('ground'), game = document.getElementById('game');
        const { dpr } = MZ.debug.view.view;
        return game.clientHeight === innerHeight && ground.clientHeight === game.clientHeight + 128 &&
          ground.height === Math.round(ground.clientHeight * dpr) && game.height === Math.round(game.clientHeight * dpr) &&
          ground.getContext('2d').getImageData(0, ground.height - 1, 1, 1).data[3] === 255;
      }, null, { timeout: 3000 });
      await checkGround();
      await page.tap('#settings');
      const prefs = await page.locator('#prefs').boundingBox();
      assert.ok(prefs.y >= 59 + 24 && prefs.y + prefs.height <= page.viewportSize().height - 34);
      await page.tap('#done');
      await page.tap('#continue');
      await checkGround();
      const hud = await page.locator('#hud').boundingBox();
      assert.ok(hud.y >= 59 + 24);
      await page.setViewportSize({ width: 393, height: 720 });
      await checkGround();
      const stage = await page.locator('#stage').boundingBox();
      assert.ok(stage.y + stage.height <= 720 - 34);
    },
    async 'offline reload resumes the same level'() {
      const context = await browser.newContext(PHONE);
      try {
        const page = await context.newPage();
        await page.goto(URL);
        await page.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 15000 });
        await page.tap('#continue');
        await page.waitForSelector('#help:visible');
        await page.tap('#dialog-buttons button');
        await page.waitForFunction(() => MZ.debug.engine.s.t > 1);
        const before = await page.evaluate(() => MZ.debug.engine.s.t);
        await context.setOffline(true);
        await page.reload();
        await page.evaluate(() => Promise.all([...document.images].map(img => img.decode())));
        const iconSizes = await page.evaluate(async () => {
          const manifest = await (await fetch(document.querySelector('link[rel=manifest]').href)).json();
          const urls = [...document.querySelectorAll('link[rel=icon], link[rel=apple-touch-icon]')].map(link => link.href);
          return Promise.all([...urls, ...manifest.icons.map(icon => icon.src)].map(async src => {
            const img = new Image();
            img.src = src;
            await img.decode();
            return img.naturalWidth;
          }));
        });
        assert.deepEqual(iconSizes, [64, 180, 192, 512, 512]);
        await page.tap('#continue');
        await page.waitForSelector('#dialog-buttons button');
        assert.equal(await page.textContent('#dialog-title'), 'Welcome back');
        assert.ok(await page.evaluate((t) => MZ.debug.engine.s.t >= t, before));
        await page.tap('#dialog-buttons button');
        await page.waitForFunction((t) => MZ.debug.engine.s.t > t, before);
      } finally {
        await context.close();
      }
    },
    async 'tap, hold, swap and cancel'() {
      const { page, touch, at, state } = await open();
      await page.tap('#adventure');
      await page.tap('#go');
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
    async 'closing the game early does not undo a win or a loss'() {
      const over = async (adv, how) => {
        const { page } = await open({ adv, reached: 9 });
        await page.tap('#continue');
        await page.waitForTimeout(500);
        await page.evaluate(how);
        await page.waitForTimeout(150);
        await page.reload();
        await page.waitForTimeout(300);
        return page;
      };
      const read = (page) => page.evaluate(() => MZ.debug.save);
      const win = () => { const s = MZ.debug.engine.s; s.full = true; s.chains.forEach((c) => (c.balls = [])); };
      const lose = () => { const e = MZ.debug.engine; e.s.chains[0].balls.at(-1).d = e.tracks[0].length; };
      const [a, b, c] = await Promise.all([
        over({ level: 2, score: 500, lives: 3 }, win),
        over({ level: 2, score: 500, lives: 3 }, lose),
        over({ level: 29, score: 500, lives: 3 }, win),
      ]);
      assert.equal((await read(a)).adv.level, 3);
      assert.equal((await read(b)).adv.lives, 2);
      const done = await read(c);
      assert.ok(done.adv === null && done.best > 500, 'finishing the last level counts');
      assert.equal(await c.textContent('#continue-what'), 'Play', 'with nothing left to continue');
    },
    async 'an endless game leaves the adventure alone'() {
      const { page } = await open({ adv: { level: 7, score: 9000, lives: 2 }, reached: 2 });
      await page.tap('#continue');
      await page.waitForTimeout(600);
      await page.evaluate(() => MZ.debug.engine.score(50));
      await page.tap('#pause');
      await page.tap('#dialog-buttons button:last-child');
      await page.tap('#endless');
      await page.tap('#go');
      await page.waitForTimeout(400);
      await page.tap('#pause');
      await page.tap('#dialog-buttons button:last-child');
      assert.match(await page.textContent('#continue-where'), /^Endless/);
      await page.tap('#adventure');
      await page.tap('#restart');
      assert.equal(await page.textContent('#dialog-title'), 'Start over?');
      await page.tap('#dialog-buttons button');
      assert.equal(await page.textContent('#level'), 'Level 3-2');
      assert.equal(await page.textContent('#score'), '9,050', 'right where it was left');
    },
    async 'each extra life is given once'() {
      const { page } = await open({ adv: { level: 2, score: 49900, lives: 2 } });
      await page.tap('#continue');
      const seen = [];
      for (let i = 0; i < 2; i++) {
        await page.waitForTimeout(500);
        await page.evaluate(() => MZ.debug.engine.score(200));
        await page.waitForTimeout(120);
        seen.push(await page.textContent('#lives'));
        await page.evaluate(() => { const e = MZ.debug.engine; e.s.chains[0].balls.at(-1).d = e.tracks[0].length; });
        await page.waitForSelector('#veil:not([hidden])', { timeout: 9000 });
        await page.tap('#dialog-buttons button');
      }
      assert.deepEqual(seen, ['3', '2']);
    },
    async 'saves from the first version still load'() {
      const old = await open({ adv: { level: 4, score: 7000, lives: 2 }, reached: 1, best: 7000 });
      await old.page.tap('#continue');
      await old.page.waitForTimeout(500);
      const run = await old.page.evaluate(() => JSON.parse(JSON.stringify(MZ.debug.engine.s)));
      const mid = await open({ music: true, sfx: false, reached: 1, best: 7000, endless: { 3: 900 }, adv: { level: 4, score: 7000, lives: 2 }, run });
      assert.equal(await mid.page.textContent('#continue-where'), 'Lollipop Lagoon 2');
      await mid.page.tap('#continue');
      assert.equal(await mid.page.textContent('#dialog-title'), 'Welcome back');
      const beaten = await open({ music: true, sfx: true, reached: 4, best: 60000, endless: {}, adv: null, run: null });
      await beaten.page.tap('#adventure');
      const open6 = await beaten.page.evaluate(() => [...document.querySelectorAll('#index button')].map((b) => b.className !== 'locked'));
      assert.deepEqual(open6, [true, true, true, true, true, true, false, false, false, false], 'finishing the old game opens the sixth world');
    },
    async 'browsing worlds and levels'() {
      const { page, touch } = await open({ reached: 3, adv: { level: 7, score: 9000, lives: 2, earned: 0 }, endless: { 4: 12300 } });
      const text = (q) => page.textContent(q);
      await page.tap('#adventure');
      await page.waitForTimeout(500);
      assert.equal(await text('#world-name'), 'Cupcake Canyon', 'opens on the world being played');
      assert.equal(await text('#go-where'), 'Level 2, 2 lives left');
      const swipe = async (x) => {
        const b = await page.locator('#worlds').boundingBox();
        const left = () => page.evaluate(() => document.getElementById('worlds').scrollLeft), from = await left();
        const cx = b.x + b.width / 2 - x / 2, cy = b.y + b.height / 2;
        await touch('touchStart', [cx, cy]);
        for (let i = 1; i <= 12; i++) { await touch('touchMove', [cx + (x * i) / 12, cy]); await page.waitForTimeout(16); }
        await page.waitForTimeout(150);
        const gone = (await left()) - from;
        assert.ok(Math.abs(gone + x) < 25, `the page follows the finger: ${gone} for ${-x}`);
        await touch('touchEnd');
        await page.waitForTimeout(900);
      };
      await swipe(-40);
      assert.equal(await text('#world-name'), 'Cupcake Canyon', 'a small nudge springs back');
      await swipe(-150);
      assert.equal(await text('#world-name'), 'Soda Pop Skies', 'a swipe turns the page');
      assert.equal(await text('#go-what'), 'Play');
      assert.ok(await page.evaluate(() => document.querySelectorAll('.poster')[3].querySelector('canvas').width > 100), 'and its picture is drawn');
      await swipe(-150);
      assert.equal(await text('#world-name'), 'Rainbow Palace');
      assert.ok(await page.isDisabled('#go'), 'a locked world cannot be started');
      await page.tap('#mode-endless');
      await page.tap('#index button:nth-child(2)');
      await page.waitForTimeout(900);
      assert.equal(await text('#world-name'), 'Lollipop Lagoon');
      await page.tap('.stop:nth-child(2)');
      assert.equal(await text('.stop:nth-child(2) span'), '12,300');
      await page.setViewportSize({ width: 852, height: 360 });
      await page.waitForTimeout(500);
      assert.equal(await text('#world-name'), 'Lollipop Lagoon', 'turning the phone keeps the place');
      const off = await page.evaluate(() => { const b = document.getElementById('worlds').getBoundingClientRect(), p = document.querySelectorAll('.poster')[1].getBoundingClientRect(); return Math.abs(b.left + b.width / 2 - p.left - p.width / 2); });
      assert.ok(off < 3, `and stays centred: ${off}`);
      await page.tap('#go');
      assert.equal(await page.evaluate(() => MZ.debug.engine.s.levelId), 4);
      assert.equal(await page.evaluate(() => MZ.debug.engine.s.mode), 'endless');
    },
    async 'the score bar does not fire'() {
      const { page } = await open({ adv: { level: 0, score: 0, lives: 3 } });
      await page.tap('#continue');
      await page.waitForTimeout(400);
      await page.tap('#score');
      assert.equal(await page.evaluate(() => MZ.debug.engine.s.shots.length), 0);
    },
    async 'a whole level can be won by touch'() {
      const { page, touch } = await open();
      await page.tap('#continue'); // a first game is one tap away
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
        await page.tap('#adventure');
        await page.waitForTimeout(500);
        assert.deepEqual(await spill('#pick header, #pick header *, #about, #about *, #index button, .poster[aria-label="Cupcake Canyon"]'), [], `levels at ${width}x${height}`);
        const fits = await page.evaluate(() => [...document.querySelectorAll('#about b, #about span, #about h2')].filter((e) => e.scrollWidth > e.parentElement.clientWidth + 1).map((e) => e.textContent));
        assert.deepEqual(fits, [], `words fit at ${width}x${height}`);
        await page.tap('#back');
        await page.tap('#continue');
        await page.waitForTimeout(200);
        assert.deepEqual(await spill('#hud, #hud *, #stage'), [], `game at ${width}x${height}`);
        await page.tap('#pause');
        assert.deepEqual(await spill('#dialog, #dialog-buttons button'), [], `pause at ${width}x${height}`);
      }));
    },
  };
  // Optional argument: only the checks whose names contain it, or "speed".
  const only = process.argv[2] || '';
  const names = Object.keys(checks).filter((n) => n.includes(only));
  // Hundreds of simultaneous asset requests can exhaust a local server.
  // Close finished boards so their frame loops don't affect the next batch.
  const results = [];
  for (let i = 0; i < names.length; i += 4) {
    results.push(...await Promise.allSettled(names.slice(i, i + 4).map((n) => checks[n]())));
    await Promise.all(browser.contexts().map(context => context.close()));
  }
  names.forEach((name, i) => console.log(results[i].status === 'fulfilled' ? 'ok     ' : 'FAILED ', name, results[i].reason ? '\n        ' + results[i].reason.message.split('\n').slice(0, 6).join('\n        ') : ''));

  // Work per frame on a busy level, with the processor slowed four times.
  if (!only || only === 'speed') {
    const { page, cdp } = await open({ reached: 9, adv: { level: 26, score: 0, lives: 3 } });
    await page.evaluate(() => MZ.debug.start(26, 'adventure'));
    await page.waitForTimeout(3000);
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
    const cost = await page.evaluate(async () => {
      const { engine, view } = MZ.debug, times = [];
      const draw = view.drawFrame, tick = engine.update;
      let spent = 0;
      engine.update = function (dt) { const a = performance.now(); tick.call(engine, dt); spent = performance.now() - a; };
      view.drawFrame = function (...args) { const a = performance.now(); draw.apply(view, args); times.push(spent + performance.now() - a); };
      for (let i = 0; i < 12; i++) { // a lively game: shots, combos and confetti
        await new Promise((r) => setTimeout(r, 500));
        engine.aimAt(Math.random() * 1000, Math.random() * 1600);
        engine.shoot();
        view.showAim = true;
        if (i % 4 === 0) view.confetti();
      }
      times.sort((x, y) => x - y);
      return { n: times.length, typical: times[times.length >> 1].toFixed(1), slow: times[Math.floor(times.length * 0.95)].toFixed(1) };
    });
    console.log(`work per frame at 4x slowdown: ${cost.typical} ms typical, ${cost.slow} ms at the 95th percentile, over ${cost.n} frames (16.7 is the budget)`);
  }
  if (errors.length) console.log('PAGE ERRORS', [...new Set(errors)]);
  await browser.close();
  process.exit(results.some((r) => r.status === 'rejected') || errors.length ? 1 : 0);
})();
