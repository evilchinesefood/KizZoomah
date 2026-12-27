// Screens, touch input, saving, and the frame loop.
(function (root) {
  const MZ = root.MZ;
  const $ = (id) => document.getElementById(id);
  const { WORLDS, LEVELS, Engine, EXTRA_LIFE } = MZ;
  const KEY = 'mariazuma.v1';
  const LIVES = 3;

  // --- saved progress ------------------------------------------------------
  const save = {
    music: true, sfx: true,
    reached: 0, // furthest world opened
    best: 0, // best adventure score
    endless: {}, // best score per track
    adv: null, // {level, score, lives} at the start of the current level
    run: null, // a game in progress, exactly as it was
    seen: false,
  };
  try { Object.assign(save, JSON.parse(localStorage.getItem(KEY)) || {}); } catch (e) { /* start fresh */ }
  const store = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch (e) { /* private mode */ } };

  const view = new MZ.Renderer($('ground'), $('game'));
  const audio = MZ.audio;
  let screen = 'title';
  let engine = null;
  let paused = false;
  let ended = 0; // counts up after a win or loss, before the results show
  let beatIn = 0;

  const num = (n) => Math.round(n).toLocaleString('en-US');
  const total = () => (engine.s.mode === 'adventure' ? save.adv.score : 0) + engine.s.score;

  // --- screens -------------------------------------------------------------
  function show(name) {
    screen = name;
    for (const s of ['title', 'pick', 'play']) $(s).hidden = s !== name;
    document.body.dataset.screen = name;
    relayout();
  }

  function relayout() {
    if (screen === 'play' && engine) view.layout(engine.level, engine.tracks, $('stage').getBoundingClientRect());
    else view.layout(MZ.TITLE, MZ.titleTracks(), $(screen === 'title' ? 'art' : 'pick').getBoundingClientRect());
  }

  function dialog(o) {
    $('dialog').className = o.kind || '';
    $('dialog-title').textContent = o.title;
    $('dialog-text').textContent = o.text || '';
    $('dialog-text').hidden = !o.text;
    $('dialog-stats').replaceChildren(...(o.stats || []).flatMap(([k, v]) => {
      const dt = document.createElement('dt'), dd = document.createElement('dd');
      dt.textContent = k;
      dd.textContent = v;
      return [dt, dd];
    }));
    $('dialog-stats').hidden = !o.stats;
    $('help').hidden = !o.help;
    $('dialog-sound').hidden = !o.sound;
    $('dialog-buttons').replaceChildren(...o.buttons.map(([label, act, minor]) => {
      const b = document.createElement('button');
      b.textContent = label;
      if (minor) b.className = 'minor';
      b.onclick = () => { audio.play('tap'); $('veil').hidden = true; act(); };
      return b;
    }));
    $('veil').hidden = false;
    $('dialog').scrollTop = 0;
    $('dialog').focus({ preventScroll: true });
  }
  const nothing = () => {};

  function goTitle() {
    if (engine) keepRun();
    engine = null;
    audio.hurry(0);
    audio.music(true, 0);
    view.banners = [];
    const r = save.run, a = save.adv;
    const label = r && r.mode === 'endless' ? `Endless: ${LEVELS[r.levelId].name}` : a ? LEVELS[a.level].name : '';
    $('continue').hidden = !label;
    $('continue-where').textContent = label;
    $('adventure').className = label ? 'minor' : '';
    $('best').textContent = save.best ? `Best adventure score: ${num(save.best)}` : '';
    show('title');
  }

  // Track shapes double as the pictures on the picker tiles.
  function thumb(id) {
    const look = WORLDS[LEVELS[id].world].look, [kx, ky] = LEVELS[id].kizzy;
    const paths = MZ.tracksFor(id).map((t) => 'M' + t.pts.filter((_, i) => i % 14 === 0).map((p) => `${p[0] | 0} ${p[1] | 0}`).join('L'));
    const line = (w, c) => paths.map((d) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"/>`).join('');
    return `<svg viewBox="0 0 1000 1600" aria-hidden="true" style="background:${look.bg[1]}">` +
      `${line(116, '#fff')}${line(78, look.groove[1])}<path fill="#241d2e" d="M${kx - 105} ${ky + 20}L${kx - 95} ${ky - 130}L${kx - 40} ${ky - 90}H${kx + 40}L${kx + 95} ${ky - 130}L${kx + 105} ${ky + 20}A105 95 0 0 1 ${kx - 105} ${ky + 20}Z"/>` +
      `<circle cx="${kx - 42}" cy="${ky}" r="19" fill="#b8d92b"/><circle cx="${kx + 42}" cy="${ky}" r="19" fill="#b8d92b"/></svg>`;
  }

  function goPick(mode) {
    const endless = mode === 'endless';
    $('pick-title').textContent = endless ? 'Endless' : 'Adventure';
    $('pick-text').textContent = endless
      ? 'One life. It gets faster every round. Pick a track.'
      : 'Three lives. Lose them all and you go back to the start of that world.';
    const items = endless ? LEVELS.map((l) => l.id) : WORLDS.map((_, i) => i * 3);
    $('tiles').className = endless ? 'many' : '';
    $('tiles').replaceChildren(...items.map((id) => {
      const l = LEVELS[id], open = l.world <= save.reached;
      const b = document.createElement('button');
      b.className = 'tile';
      b.disabled = !open;
      b.innerHTML = thumb(id) + '<b></b><span></span>';
      b.querySelector('b').textContent = endless ? l.name : WORLDS[l.world].name;
      const best = save.endless[id];
      b.querySelector('span').textContent = !open ? 'Locked' : endless ? (best ? `Best ${num(best)}` : 'Not played yet') : 'Levels 1 to 3';
      b.onclick = () => {
        audio.play('tap');
        if (endless) start(id, 'endless');
        else {
          save.adv = { level: id, score: 0, lives: LIVES };
          start(id, 'adventure');
        }
      };
      return b;
    }));
    show('pick');
    $('pick').scrollTop = 0;
  }

  // --- playing -------------------------------------------------------------
  function start(id, mode, state) {
    engine = new Engine(id, { mode, state });
    ended = 0;
    beatIn = 0;
    view.sweep = null;
    view.joy = 0;
    view.gape = 0;
    view.showAim = false;
    if (!state) save.run = null;
    if (mode === 'adventure') save.reached = Math.max(save.reached, engine.level.world);
    store();
    paused = false;
    audio.music(true, engine.level.world);
    show('play');
    hud();
    if (state) pause('Welcome back');
    else {
      view.banner(engine.level.name, WORLDS[engine.level.world].look.accent, 2);
      audio.play('meow');
      if (!save.seen) { save.seen = true; store(); paused = true; help(() => { paused = false; }); }
    }
  }

  function keepRun() {
    save.run = engine && engine.s.phase === 'play' ? JSON.parse(JSON.stringify(engine.s)) : null;
    store();
  }

  function resume() {
    const r = save.run;
    if (r && LEVELS[r.levelId]) start(r.levelId, r.mode, r);
    else if (save.adv) start(save.adv.level, 'adventure');
  }

  function pause(title) {
    if (screen !== 'play' || paused || !engine || engine.s.phase !== 'play') return;
    paused = true;
    keepRun();
    dialog({
      title: title || 'Paused', sound: true, text: engine.level.name,
      buttons: [
        ['Keep playing', () => { paused = false; }],
        ['How to play', () => help(() => { paused = false; pause(); }), true],
        ['Save and quit', goTitle, true],
      ],
    });
  }

  function help(then) {
    dialog({ title: 'How to play', help: true, kind: 'tall', buttons: [['Got it', then]] });
  }

  function finish() {
    const s = engine.s, adv = save.adv, id = engine.level.id;
    save.run = null;
    if (s.phase === 'won') {
      adv.score += s.score;
      save.best = Math.max(save.best, adv.score);
      const last = id === LEVELS.length - 1;
      const stats = [['Points', num(s.score - s.timeBonus)], ['Speed bonus', s.timeBonus ? num(s.timeBonus) : 'None'], ['Best combo', 'x' + Math.max(1, s.bestCombo)], ['Total', num(adv.score)]];
      if (last) {
        save.adv = null;
        store();
        dialog({ title: 'You beat MariaZuma!', text: 'All fifteen levels cleared. Kizzy is very proud of you.', stats, buttons: [['Play Endless', () => goPick('endless')], ['Home', goTitle, true]] });
        return;
      }
      adv.level = id + 1;
      const next = LEVELS[id + 1];
      save.reached = Math.max(save.reached, next.world);
      store();
      dialog({
        title: next.world > engine.level.world ? 'World cleared!' : 'Level cleared!',
        text: next.world > engine.level.world ? `Next stop: ${WORLDS[next.world].name}` : '',
        stats, buttons: [['Next level', () => start(adv.level, 'adventure')], ['Home', goTitle, true]],
      });
      return;
    }
    if (s.mode === 'endless') {
      const old = save.endless[id] || 0, best = s.score > old;
      if (best) save.endless[id] = s.score;
      store();
      dialog({
        title: best && old ? 'New best score!' : 'All gobbled up',
        stats: [['Score', num(s.score)], ['Round', s.round], ['Best combo', 'x' + Math.max(1, s.bestCombo)], ['Best score', num(Math.max(old, s.score))]],
        buttons: [['Play again', () => start(id, 'endless')], ['Pick a track', () => goPick('endless'), true], ['Home', goTitle, true]],
      });
      return;
    }
    adv.lives--;
    hud();
    if (adv.lives > 0) {
      store();
      dialog({
        title: 'All gobbled up', text: adv.lives === 1 ? 'One life left.' : `${adv.lives} lives left.`,
        buttons: [['Try again', () => start(id, 'adventure')], ['Home', goTitle, true]],
      });
      return;
    }
    const reached = adv.score + s.score, world = engine.level.world;
    save.best = Math.max(save.best, reached);
    save.adv = { level: world * 3, score: 0, lives: LIVES };
    store();
    dialog({
      title: 'Game over', text: `Kizzy goes back to the start of ${WORLDS[world].name}.`,
      stats: [['Final score', num(reached)], ['Best score', num(save.best)]],
      buttons: [['Start again', () => start(world * 3, 'adventure')], ['Home', goTitle, true]],
    });
  }

  const shown = {};
  function put(id, value) { // touch the page only when something changed
    if (shown[id] === value) return;
    shown[id] = value;
    $(id).textContent = value;
  }
  function hud() {
    const s = engine.s, endless = s.mode === 'endless';
    put('score', num(total()));
    put('level', endless ? `Round ${s.round}` : `Level ${engine.level.world + 1}-${engine.level.stage + 1}`);
    put('lives', endless ? '1' : String(save.adv.lives));
    const pct = s.full ? 100 : Math.min(100, (100 * s.fill) / engine.target());
    const key = pct.toFixed(1);
    if (shown.fill !== key) {
      shown.fill = key;
      $('fill').style.transform = `scaleX(${pct / 100})`;
      $('meter').setAttribute('aria-valuenow', Math.round(pct));
      $('meter').classList.toggle('full', s.full);
    }
  }

  function handle(events, before) {
    for (const e of events) {
      view.react(e);
      audio.play(e.type, e);
    }
    if (engine.s.mode === 'adventure') {
      const base = save.adv.score;
      if (Math.floor((base + engine.s.score) / EXTRA_LIFE) > Math.floor((base + before) / EXTRA_LIFE)) {
        save.adv.lives++;
        view.banner('Extra life!', '#2ece42', 1.6);
        audio.play('life');
      }
    }
  }

  // --- touch, mouse and keys -------------------------------------------------
  const stage = $('play');
  let finger = null; // {id, onKizzy}
  const world = (e) => view.view.toWorld(e.clientX, e.clientY);
  const fromKizzy = ([x, y]) => Math.hypot(x - engine.level.kizzy[0], y - engine.level.kizzy[1]);
  const live = () => engine && !paused && engine.s.phase === 'play';

  stage.addEventListener('pointerdown', (e) => {
    if (e.target.closest('button') || !live() || finger) return;
    if (e.button === 2) return engine.swap();
    const p = world(e);
    finger = { id: e.pointerId, onKizzy: fromKizzy(p) < 140 };
    try { stage.setPointerCapture(e.pointerId); } catch (err) { /* synthetic event */ }
    if (!finger.onKizzy) { engine.aimAt(p[0], p[1]); view.showAim = true; }
  });
  stage.addEventListener('pointermove', (e) => {
    if (!live()) return;
    const p = world(e);
    if (finger ? e.pointerId === finger.id : e.pointerType === 'mouse') {
      const near = fromKizzy(p) < (finger && finger.onKizzy ? 160 : 100);
      if (!near) {
        if (finger) finger.onKizzy = false;
        engine.aimAt(p[0], p[1]);
      }
      view.showAim = !near;
      if (finger) finger.cancel = near;
    }
  });
  stage.addEventListener('pointerup', (e) => {
    if (!finger || e.pointerId !== finger.id) return;
    const f = finger;
    finger = null;
    if (e.pointerType !== 'mouse') view.showAim = false;
    if (!live()) return;
    if (f.onKizzy) engine.swap(); // tap Kizzy to swap
    else if (!f.cancel) fire(); // sliding back onto Kizzy calls the shot off
  });
  stage.addEventListener('pointercancel', () => { finger = null; view.showAim = false; });
  stage.addEventListener('contextmenu', (e) => e.preventDefault());

  let queued = false; // a tap during the reload still counts
  function fire() { if (!engine.shoot()) queued = { angle: engine.s.angle, t: 0.25 }; }

  root.addEventListener('keydown', (e) => {
    if (screen !== 'play' || !$('veil').hidden) return;
    if (e.key === 'Escape' || e.key === 'p') pause();
    if (e.key === ' ' && live()) { e.preventDefault(); engine.swap(); }
  });
  // iPhones otherwise zoom, bounce or select text during fast tapping.
  document.addEventListener('touchmove', (e) => { if (!e.target.closest('.scrolls')) e.preventDefault(); }, { passive: false });
  document.addEventListener('gesturestart', (e) => e.preventDefault());
  document.addEventListener('dblclick', (e) => e.preventDefault());

  const press = (id, act) => $(id).addEventListener('click', () => { audio.play('tap'); act(); });
  press('continue', resume);
  press('adventure', () => goPick('adventure'));
  press('endless', () => goPick('endless'));
  press('howto', () => help(nothing));
  press('back', goTitle);
  press('pause', () => pause());
  $('art').addEventListener('click', () => { view.joy = 1.2; view.mouth = 1; audio.play('meow'); });

  function sound() {
    for (const name of ['music', 'sfx']) {
      audio.set(name, save[name]);
      document.querySelectorAll(`[data-sound=${name}]`).forEach((b) => b.setAttribute('aria-pressed', save[name]));
    }
  }
  document.querySelectorAll('[data-sound]').forEach((b) => b.addEventListener('click', () => {
    save[b.dataset.sound] = !save[b.dataset.sound];
    store();
    sound();
    audio.play('tap');
  }));

  // --- frame loop ------------------------------------------------------------
  let then = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.05, Math.max(0, (now - then) / 1000));
    then = now;
    if (document.hidden) return;
    if (screen === 'play' && engine) {
      if (!paused) {
        const before = engine.s.score;
        engine.update(dt);
        if (queued && (queued.t -= dt) > 0) {
          const keep = engine.s.angle;
          engine.s.angle = queued.angle;
          if (engine.shoot()) queued = false;
          engine.s.angle = keep;
        } else queued = false;
        handle(engine.drain(), before);
        hud();
        const danger = engine.s.phase === 'play' ? engine.danger() : 0;
        audio.hurry(danger);
        if (danger > 0 && (beatIn -= dt) <= 0) { audio.play('beat'); beatIn = 1.05 - 0.55 * danger; }
        const over = engine.s.phase === 'won' ? (ended += dt) > 2 : engine.lostDone() && (ended += dt) > 0.5;
        if (over) { paused = true; finish(); }
      }
      view.drawFrame(paused ? 0 : dt, engine);
    } else if (screen === 'title') view.drawFrame(dt, null, {});
    else view.g.clearRect(0, 0, view.view.w, view.view.h);
  }

  let settle = 0;
  const resized = () => { relayout(); clearTimeout(settle); settle = setTimeout(relayout, 250); };
  root.addEventListener('resize', resized);
  root.addEventListener('orientationchange', resized);
  document.addEventListener('visibilitychange', () => { if (document.hidden) { finger = null; pause(); } });
  root.addEventListener('pagehide', () => { if (engine) keepRun(); });

  // --- start -----------------------------------------------------------------
  sound();
  goTitle();
  if (document.fonts && document.fonts.load) Promise.all([document.fonts.load('40px "Titan One"'), document.fonts.load('600 16px Fredoka')]).then(relayout, nothing);
  requestAnimationFrame(frame);

  // When hosted as a Claude artifact, a new version reloads open pages: carry
  // the game in progress across. Elsewhere this does nothing.
  const hot = root.claude && root.claude.hot;
  if (hot && hot.snapshot) {
    hot.snapshot(() => ({ run: engine && engine.s.phase === 'play' ? engine.s : null }));
    const back = (d) => { if (d && d.run && screen === 'title' && LEVELS[d.run.levelId] && (d.run.mode === 'endless' || save.adv)) { save.run = d.run; resume(); } };
    if (hot.ready) hot.ready(back); else back(hot.data);
  }

  // Offline play, on hosts that allow it.
  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
    try { navigator.serviceWorker.register('sw.js').catch(nothing); } catch (e) { /* not allowed here */ }
  }

  MZ.debug = { get engine() { return engine; }, view, save, start, goPick, finish, pause };
})(window);
