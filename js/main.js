// Screens, touch input, saving, and the frame loop.
(function (root) {
  const MZ = root.MZ;
  const $ = (id) => document.getElementById(id);
  const { WORLDS, LEVELS, Engine, EXTRA_LIFE } = MZ;
  // Both URLs share an origin. Keep all existing saves, including mid-level runs.
  const KEY = 'mariazuma.v1';
  const LIVES = 3;
  const modes = ['adventure', 'cozy', 'endless'];

  // --- saved progress ------------------------------------------------------
  const save = {
    music: true, sfx: true,
    reached: 0, // furthest world opened
    best: 0, // best adventure score
    endless: {}, // best score per track
    adv: null, // {level, score, lives, earned} at the start of the current level
    runs: {}, // a game in progress in each mode, exactly as it was
    last: 'adventure', // the mode played most recently
    seen: false,
  };
  try { Object.assign(save, JSON.parse(localStorage.getItem(KEY)) || {}); } catch (e) { /* start fresh */ }
  // Saves from the first version, which had one game in progress and five worlds.
  if ('run' in save) {
    if (save.run) { save.runs[save.run.mode] = save.run; save.last = save.run.mode; }
    delete save.run;
    if (save.reached === 4 && !save.adv) save.reached = 5; // had finished it
  }
  const { restore, award, total } = MZ.progress;
  restore(save);
  const stars = n => '★'.repeat(n) + '☆'.repeat(3 - n);
  const clock = t => Math.floor(t / 60) + ':' + String(Math.floor(t % 60)).padStart(2, '0');
  const store = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch (e) { /* private mode */ } };

  const view = new MZ.Renderer($('ground'), $('game'));
  const audio = MZ.audio;
  let screen = 'title';
  let engine = null;
  let paused = false;
  let ended = 0; // counts up after a win or loss, before the results show
  let beatIn = 0;
  let base = 0, lives = 0; // what the score bar counts from, and shows
  let worried = false;
  let queued = false; // a tap during the reload still counts

  const art = $('art');
  let ring, aiming = null, look = null, hintTimer;
  const preferences = MZ.prefs.setup(save, () => {
    applyPreferences();
    if (engine) {
      engine.configure(save.settings);
      $('dialog-text').textContent = pauseDescription();
      hud();
      keepRun();
    } else store();
    for (const poster of $('worlds').children) poster.shows = '';
    relayout();
  });
  function applyPreferences() {
    view.settings = save.settings;
    audio.configure(save.settings);
    document.body.classList.toggle('calm', view.quiet);
    $('zoom-label').hidden = $('zoom-meter').hidden = !save.settings.zoomies;
  }
  function hint(text, kind) {
    clearTimeout(hintTimer);
    const box = $('hint');
    box.replaceChildren();
    if (kind) box.append(MZ.stamp(kind));
    box.append(text);
    box.hidden = false;
    hintTimer = setTimeout(() => { box.hidden = true; }, 3600);
  }
  function celebrate(items) {
    if (!items.length) return;
    audio.play('unlock');
    hint('Unlocked ' + items.join(' · '));
    store();
  }

  const num = (n) => Math.round(n).toLocaleString('en-US');
  const firstOf = (w) => LEVELS.findIndex((l) => l.world === w);
  const tag = (l) => `Level ${l.world + 1}-${l.stage + 1}`;
  const newAdv = (level) => ({ level, score: 0, lives: LIVES, earned: 0 });

  // --- screens -------------------------------------------------------------
  function show(name) {
    aiming = null;
    screen = name;
    $('hint').hidden = true;
    for (const s of ['title', 'pick', 'play', 'closet', 'scrapbook']) $(s).hidden = s !== name;
    document.body.dataset.screen = name;
    relayout();
  }

  function relayout() {
    if (screen === 'play' && engine) view.layout(engine.level, engine.tracks, $('stage').getBoundingClientRect());
    else if (screen === 'title') {
      const { left, top, width, height } = art.getBoundingClientRect();
      const label = art.querySelector('span');
      label.hidden = height < 150;
      view.layout(MZ.TITLE, [], { left, top, width, height: height - label.offsetHeight });
    }
    else if (screen === 'pick') layoutPick();
  }

  function dialog(o) {
    $('hint').hidden = true;
    if (o.rating === 3) audio.play('threeStars');
    $('rating').hidden = !o.rating;
    if (o.rating) {
      $('rating').textContent = stars(o.rating);
      $('rating').setAttribute('aria-label', o.rating + ' out of 3 stars');
    }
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
      b.className = minor ? 'plain' : 'main';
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
    setPaused(false);
    audio.hurry(0);
    audio.rolling(0);
    audio.music(true, -1);
    ring = new MZ.HomeRing();
    view.idle = 0;
    look = null;
    view.banners = [];
    const mode = waiting(save.last) ? save.last : 'adventure', label = waiting(mode);
    $('continue-what').textContent = label ? 'Continue' : 'Play';
    $('continue-where').textContent = mode === 'endless' ? `Endless: ${label}` : mode === 'cozy' ? `Cozy: ${label}` : label;
    $('continue').onclick = () => {
      if (label) resume(mode);
      else if (save.reached) goPick('adventure');
      else { save.adv = newAdv(0); start(0, 'adventure'); }
    };
    view.collar = save.collar;
    view.accessory = save.accessory;
    view.showAim = false;
    $('star-total').textContent = '★ ' + total(save) + ' / ' + LEVELS.length * 3;
    $('best').textContent = save.best ? `Best adventure score: ${num(save.best)}` : 'Version 2.2.3';
    show('title');
  }

  // The name of the level waiting to be continued in a mode, if there is one.
  function waiting(mode) {
    const r = save.runs[mode], l = LEVELS[r ? r.levelId : mode === 'adventure' && save.adv ? save.adv.level : -1];
    return l ? l.name : '';
  }

  // --- level browser ---------------------------------------------------------
  // One world per page, side by side. `pick.id` is the level being looked at.
  const pick = { mode: 'adventure', id: 0 };
  const WORLD_COUNT = WORLDS.length;
  const LOCK = '<svg class="lock" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 10V7.5a5 5 0 0 1 10 0V10h.5A1.5 1.5 0 0 1 19 11.5v8a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 5 19.5v-8A1.5 1.5 0 0 1 6.5 10zm2.2 0h5.6V7.5a2.8 2.8 0 0 0-5.6 0z"/></svg>';
  const button = (cls, act) => {
    const b = document.createElement('button');
    b.className = cls;
    b.addEventListener('click', act);
    return b;
  };

  function goPick(mode, selected) {
    const r = save.runs[mode];
    pick.mode = mode;
    pick.id = selected ?? (r ? r.levelId : mode === 'adventure' && save.adv ? save.adv.level : firstOf(Math.min(save.reached, WORLD_COUNT - 1)));
    if (!$('worlds').firstChild) {
      WORLDS.forEach((w, i) => {
        const p = button('poster', () => { if (i !== LEVELS[pick.id].world) turnTo(i, true); });
        p.style.background = w.look.bg[1];
        p.tabIndex = -1;
        p.setAttribute('aria-label', w.name);
        $('worlds').append(p);
        const n = button('', () => { audio.play('tap'); turnTo(i, true); });
        n.textContent = i + 1;
        n.setAttribute('aria-label', `World ${i + 1}: ${w.name}`);
        $('index').append(n);
      });
    }
    describe();
    show('pick');
  }

  // Sizes the pages to the space there is, keeping the current one centred.
  function layoutPick(again) {
    const box = $('worlds'), W = box.clientWidth, H = box.clientHeight - 24, wide = root.innerWidth > root.innerHeight;
    const w = Math.floor(wide ? Math.min(W * 0.86, H * 1.62) : Math.min(W * 0.74, H * 0.68));
    const h = Math.floor(wide ? Math.min(H, w / 1.5) : Math.min(H, w / 0.6));
    if (w < 40 || h < 40 || (again && pick.size && pick.size[0] === w && pick.size[1] === h)) return;
    pick.size = [w, h];
    box.style.setProperty('--w', w + 'px');
    box.style.setProperty('--h', h + 'px');
    turnTo(LEVELS[pick.id].world, false);
    paintNear();
  }

  function turnTo(world, smooth) {
    const p = $('worlds').children[world];
    $('worlds').scrollTo({ left: p.offsetLeft + p.offsetWidth / 2 - $('worlds').clientWidth / 2, behavior: smooth && !view.quiet ? 'smooth' : 'instant' });
  }

  // Draws the page on show, then its neighbours, and forgets distant ones.
  let painting = 0;
  function paintNear() {
    clearTimeout(painting);
    painting = 0;
    if (screen !== 'pick' || !pick.size) return;
    const now = LEVELS[pick.id].world, pages = [...$('worlds').children];
    pages.forEach((p, i) => { if (Math.abs(i - now) > 2 && p.firstChild) { p.shows = ''; p.replaceChildren(); } });
    for (const i of [now, now + 1, now - 1]) {
      const p = pages[i];
      if (!p) continue;
      const id = i === now ? pick.id : lookedAt(i), locked = pick.mode !== 'cozy' && i > save.reached, key = [id, locked, save.collar, save.accessory, ...pick.size].join();
      if (p.shows === key) continue;
      p.shows = key;
      p.classList.toggle('locked', locked);
      p.innerHTML = locked ? LOCK : '';
      p.prepend(MZ.poster(id, ...pick.size, save.collar, save.accessory, save.settings));
      painting = setTimeout(paintNear, 40);
      return;
    }
  }

  // The level a world opens on: the one in progress, or its first.
  function lookedAt(world) {
    const r = save.runs[pick.mode], at = r ? r.levelId : pick.mode === 'adventure' && save.adv ? save.adv.level : -1;
    return at >= 0 && LEVELS[at].world === world ? at : firstOf(world);
  }

  if (root.ResizeObserver) new ResizeObserver(() => { if (screen === 'pick') layoutPick(true); }).observe($('worlds'));

  let scrolled = 0;
  $('worlds').addEventListener('scroll', () => {
    cancelAnimationFrame(scrolled);
    scrolled = requestAnimationFrame(() => {
      if (screen !== 'pick' || !pick.size) return;
      const box = $('worlds'), mid = box.scrollLeft + box.clientWidth / 2;
      let near = 0, best = 1e9;
      [...box.children].forEach((p, i) => { const d = Math.abs(p.offsetLeft + p.offsetWidth / 2 - mid); if (d < best) { best = d; near = i; } });
      if (near !== LEVELS[pick.id].world) { pick.id = lookedAt(near); describe(); }
      if (best < 2 || !painting) { clearTimeout(painting); painting = setTimeout(paintNear, best < 2 ? 0 : 120); }
    });
  }, { passive: true });

  // A level's track as a fine line, for its button.
  function glyph(id) {
    const [kx, ky] = LEVELS[id].kizzy;
    const lines = MZ.tracksFor(id).map((t) => 'M' + t.pts.filter((_, i) => i % 14 === 0).map((p) => `${p[0] | 0} ${p[1] | 0}`).join('L'));
    return `<svg viewBox="0 0 1000 1600" aria-hidden="true"><path d="${lines.join('')}" fill="none" stroke="currentColor" stroke-width="84" stroke-linejoin="round" stroke-linecap="round"/><circle cx="${kx}" cy="${ky}" r="92" fill="currentColor"/></svg>`;
  }

  // Everything around the picture: names, levels, and what the button does.
  function describe() {
    const l = LEVELS[pick.id], w = l.world, endless = pick.mode === 'endless';
    const cozy = pick.mode === 'cozy', adventure = pick.mode === 'adventure', open = cozy || w <= save.reached;
    const replay = adventure && save.stars[l.id] && l.id !== save.adv?.level;
    const run = save.runs[pick.mode], adv = save.adv, here = adventure && adv && LEVELS[adv.level].world === w;
    for (const m of modes) $('mode-' + m).setAttribute('aria-selected', m === pick.mode);
    $('world-number').textContent = `World ${w + 1} of ${WORLD_COUNT}`;
    $('world-name').textContent = WORLDS[w].name;
    $('world-note').textContent = !open ? `Clear ${WORLDS[w - 1].name} to open this world.`
      : cozy ? 'Gentle speed, unlimited rescues and no timer.'
      : endless ? 'One life, and it gets faster every round.' : `★ Clear   ·   ★ Combo ×2   ·   ★ Under ${clock(l.ace)}`;
    $('challenge').textContent = adventure && save.settings.challenges
      ? (save.paws[l.id] ? '✓ Paw earned · ' : 'Paw · ') + MZ.progress.challenge(l.id) : '';
    $('stops').replaceChildren(...LEVELS.filter((o) => o.world === w).map((o) => {
      const b = button('stop', () => { audio.play('tap'); pick.id = o.id; describe(); paintNear(); });
      const now = here && o.id === adv.level;
      b.innerHTML = glyph(o.id) + '<div><b></b><span></span></div>';
      b.querySelector('b').textContent = `Level ${o.stage + 1}`;
      b.querySelector('span').textContent = !open ? '' : cozy ? (save.cozyWins[o.id] ? 'Cleared' : 'New') : endless ? (save.endless[o.id] ? num(save.endless[o.id]) : 'No score') : save.stars[o.id] ? stars(save.stars[o.id]) : now ? 'Playing' : 'New';
      if (adventure && save.stars[o.id]) {
        b.querySelector('span').className = 'stars';
        b.setAttribute('aria-label', 'Level ' + (o.stage + 1) + ', ' + save.stars[o.id] + ' of 3 stars');
      }
      b.setAttribute('aria-pressed', o.id === pick.id);
      return b;
    }));
    [...$('index').children].forEach((n, i) => {
      n.className = !cozy && i > save.reached ? 'locked' : '';
      n.setAttribute('aria-current', i === w);
    });
    const go = !open ? ['Locked', '']
      : cozy ? [run?.levelId === l.id ? 'Continue Cozy' : 'Play Cozy', l.name]
      : endless ? (run && run.levelId === l.id ? ['Continue', `Round ${run.round}, ${num(run.score)} points`] : ['Play', `Level ${l.stage + 1}`])
        : replay ? [`Replay level ${l.stage + 1}`, 'Keep your Adventure save']
        : here ? ['Continue', `Level ${LEVELS[adv.level].stage + 1}, ${adv.lives} ${adv.lives === 1 ? 'life' : 'lives'} left`]
          : [w < save.reached ? 'Play again' : 'Play', 'From level 1'];
    $('go').disabled = !open;
    $('go-what').textContent = go[0];
    $('go-where').textContent = go[1];
    $('go-where').hidden = !go[1];
    $('restart').hidden = !adventure || !open || (!replay && (!here || (adv.level === firstOf(w) && !run)));
  }

  // Starts afresh, asking first if that would replace a game in progress.
  function fresh(mode, id) {
    const run = save.runs[mode], a = mode === 'adventure' ? save.adv : null;
    const go = () => { if (mode === 'adventure') save.adv = newAdv(id); start(id, mode); };
    const at = run ? LEVELS[run.levelId] : a && (a.score || LEVELS[a.level].stage) ? LEVELS[a.level] : null;
    if (!at) return go();
    const points = (a ? a.score : 0) + (run ? run.score : 0);
    dialog({
      title: 'Start over?', text: `You have a game at ${at.name} with ${num(points)} points. A new one replaces it.`,
      buttons: [['Keep my game', () => resume(mode)], ['Start over', go, true]],
    });
  }

  $('go').addEventListener('click', () => {
    audio.play('tap');
    const l = LEVELS[pick.id], run = save.runs[pick.mode];
    if (pick.mode !== 'adventure') {
      if (run?.levelId === l.id) resume(pick.mode);
      else fresh(pick.mode, l.id);
    }
    else if (save.stars[l.id] && l.id !== save.adv?.level) start(l.id, 'replay');
    else if (save.adv && LEVELS[save.adv.level].world === l.world) resume('adventure');
    else fresh('adventure', firstOf(l.world));
  });
  $('restart').addEventListener('click', () => { audio.play('tap'); fresh('adventure', firstOf(LEVELS[pick.id].world)); });
  for (const m of modes) $('mode-' + m).addEventListener('click', () => { audio.play('tap'); pick.mode = m; describe(); paintNear(); });

  // --- playing -------------------------------------------------------------
  function start(id, mode, state) {
    engine = new Engine(id, { mode, state, settings: save.settings });
    ended = 0;
    beatIn = 0;
    queued = false;
    worried = false;
    results = null;
    base = mode === 'adventure' ? save.adv.score : 0;
    lives = mode === 'adventure' ? save.adv.lives : 1;
    view.sweep = view.swipe = null;
    view.hold = 0;
    view.bits = [];
    view.notes = [];
    view.banners = [];
    view.joy = 0;
    view.chuteOpen = 0;
    view.showAim = false;
    if (mode !== 'replay') save.last = mode;
    $('star-time').hidden = mode === 'endless' || mode === 'cozy';
    if (!state) delete save.runs[mode];
    if (mode === 'adventure') save.reached = Math.max(save.reached, engine.level.world);
    store();
    setPaused(false);
    audio.music(true, engine.level.world);
    show('play');
    hud();
    if (state) pause('Welcome back');
    else {
      view.banner(engine.level.name, WORLDS[engine.level.world].look.accent, 2);
      audio.play('meow');
      if (!save.seen) { save.seen = true; store(); setPaused(true); help(() => setPaused(false)); }
    }
  }

  function setPaused(yes) {
    paused = yes;
    if (yes) { finger = null; queued = false; view.showAim = false; }
    audio.hush(yes);
    if (yes) audio.rolling(0);
  }

  function keepRun() {
    if (engine && engine.s.phase === 'play' && engine.s.mode !== 'replay') save.runs[engine.s.mode] = JSON.parse(JSON.stringify(engine.s));
    store();
  }

  function resume(mode) {
    const r = save.runs[mode];
    if (r && LEVELS[r.levelId] && (mode !== 'adventure' || save.adv)) start(r.levelId, mode, r);
    else if (mode === 'adventure' && save.adv) start(save.adv.level, 'adventure');
  }

  function pauseDescription() {
    const goal = save.settings.challenges && ['adventure', 'replay'].includes(engine.s.mode)
      ? ' · Paw goal: ' + MZ.progress.challenge(engine.level.id) : '';
    return engine.level.name + goal;
  }

  function pause(title) {
    if (screen !== 'play' || paused || !engine || engine.s.phase !== 'play') return;
    setPaused(true);
    keepRun();
    dialog({
      title: title || 'Paused', sound: true, text: pauseDescription(), kind: 'break',
      stats: engine.s.mode === 'cozy' ? [['Rescues', 'Unlimited']] : engine.s.mode === 'endless' ? null : [['Time', clock(engine.s.t)], ['Speed star', 'Under ' + clock(engine.level.ace)], ['Combo star', engine.s.bestCombo >= 2 ? '×2 reached' : 'Reach ×2']],
      buttons: [
        ['Keep playing', () => setPaused(false)],
        ['How to play', () => help(() => { setPaused(false); pause(); }), true],
        [engine.s.mode === 'replay' ? 'Exit replay' : 'Save and quit', goTitle, true],
      ],
    });
  }

  function help(then) {
    for (const li of $('help').querySelectorAll('[data-requires]')) {
      li.hidden = li.dataset.requires.split(' ').some(key => !save.settings[key]);
    }
    dialog({ title: 'How to play', help: true, kind: 'tall', buttons: [['Got it', then]] });
  }

  // Writes a win or loss into the save the moment it happens, so closing the
  // game early can't undo it. Returns the results to show once things settle.
  let results = null;
  function settle() {
    const s = engine.s, adv = save.adv, { id, world } = engine.level;
    delete save.runs[s.mode];
    const combo = ['Best combo', 'x' + Math.max(1, s.bestCombo)], home = ['Home', goTitle, true];
    const cozy = s.mode === 'cozy';
    const record = (cozy ? save.cozyRecords : save.records)[id];
    const previous = record.score;
    const prize = award(save, s);
    const improved = prize && previous > 0 && s.score > previous;
    const scores = [['Level score', num(s.score)]];
    if (previous) scores.push([improved ? 'Previous best' : 'Level best', num(previous)]);
    const replay = () => start(id, cozy ? 'cozy' : 'replay');
    const replayButton = ['Replay', replay, true];
    const advance = ['Next level', () => resume('adventure')];
    if (prize?.unlocked.length) audio.play('unlock');
    const result = prize ? {
      rating: prize.count,
      text: [prize.paw && save.settings.challenges ? 'Paw earned!' : '', prize.unlocked.length ? 'Unlocked ' + prize.unlocked.join(' and ') + '!' : '',
        s.bestCombo < 2 ? 'Try a ×2 combo.' : '',
        !s.timeBonus ? 'Finish under ' + clock(engine.level.ace) + ' for the speed star.' : ''].filter(Boolean).join(' '),
    } : {};
    if (s.mode === 'cozy') {
      const next = (id + 1) % LEVELS.length;
      results = {
        kind: 'break clear', title: improved ? 'New Cozy best!' : 'Cozy clear!',
        text: prize.unlocked.length ? 'Unlocked ' + prize.unlocked.join(' and ') + '!' : 'Another cozy afternoon with Kizzy.',
        stats: [...scores, combo, ['Tracks cleared', save.cozyWins.filter(Boolean).length + ' / ' + LEVELS.length]],
        buttons: [['Next track', () => start(next, 'cozy')], replayButton, ['Pick a track', () => goPick('cozy', id), true], home],
      };
    } else if (s.mode === 'replay') {
      // Offer the next checkpoint only when it hasn't already been started.
      const canAdvance = adv?.level === id + 1 && !save.runs.adventure;
      const pickLevel = ['Pick a level', () => { engine = null; goPick('adventure', id); }, true];
      results = {
        kind: 'break clear', ...result,
        title: improved ? 'New level best!' : prize ? 'Replay cleared!' : 'Try another shot!',
        stats: [...scores, ['Best stars', stars(save.stars[id])], ['Time', clock(s.t)], combo],
        buttons: canAdvance ? [advance, replayButton, home] : [['Replay', replay], pickLevel, home],
      };
    } else if (s.mode === 'endless') {
      const old = save.endless[id] || 0;
      if (s.score > old) save.endless[id] = s.score;
      results = {
        title: old && s.score > old ? 'New best score!' : 'Into the chute!',
        stats: [['Score', num(s.score)], ['Round', s.round], combo, ['Best score', num(Math.max(old, s.score))]],
        buttons: [['Play again', () => start(id, 'endless')], ['Pick a track', () => goPick('endless'), true], home],
      };
    } else if (s.phase === 'won') {
      adv.score += s.score;
      save.best = Math.max(save.best, adv.score);
      const next = LEVELS[id + 1];
      const stats = [...scores, ['Bonus included', s.timeBonus ? num(s.timeBonus) : 'None'],
        ['Time', clock(s.t)], combo, ['Adventure total', num(adv.score)]];
      save.reached = Math.max(save.reached, next ? next.world : WORLDS.length);
      if (next) {
        adv.level = next.id;
        const moved = next.world > world;
        results = {
          kind: 'break clear', title: moved ? 'World cleared!' : 'Level cleared!', ...result,
          text: [result.text, moved ? `Next stop: ${WORLDS[next.world].name}` : ''].filter(Boolean).join(' '),
          stats, buttons: [advance, replayButton, home],
        };
      } else {
        save.adv = null;
        results = {
          kind: 'break clear', title: 'You beat KizZoomah!', ...result,
          text: `All ${LEVELS.length} levels cleared. ${prize.total} stars earned! ${result.text}`,
          stats, buttons: [['Play Endless', () => goPick('endless')], replayButton, home],
        };
      }
    } else if (--adv.lives > 0) {
      lives = adv.lives;
      results = {
        title: 'Into the chute!', text: lives === 1 ? 'One life left.' : `${lives} lives left.`,
        buttons: [['Try again', () => start(id, 'adventure')], home],
      };
    } else {
      const end = adv.score + s.score;
      lives = 0;
      save.best = Math.max(save.best, end);
      save.adv = newAdv(firstOf(world));
      results = {
        title: 'Game over', text: `Kizzy goes back to the start of ${WORLDS[world].name}.`,
        stats: [['Final score', num(end)], ['Best score', num(save.best)]],
        buttons: [['Start again', () => start(firstOf(world), 'adventure')], home],
      };
    }
    store();
  }

  const shown = {};
  function put(id, value) { // touch the page only when something changed
    if (shown[id] === value) return;
    shown[id] = value;
    $(id).textContent = value;
  }
  function hud() {
    const s = engine.s, endless = s.mode === 'endless';
    put('score', num(base + s.score));
    put('level', s.mode === 'cozy' ? 'Cozy' : endless ? `Round ${s.round}` : s.mode === 'replay' ? 'Replay' : tag(engine.level));
    const left = Math.ceil(engine.level.ace - s.t);
    put('star-time', endless ? '' : left > 0 ? '★ ' + clock(left) : '☆');
    $('star-time').classList.toggle('expired', left <= 0);
    const zooming = s.zoom > 0;
    $('meters').classList.toggle('active', zooming);
    put('zoom-name', zooming && s.zoomStage >= 2 ? (s.zoomStage === 3 ? 'Mega' : 'Super') : 'Zoomies');
    put('charge', zooming ? Math.ceil(s.zoom) + 's' : s.charge + '/' + MZ.ZOOM_MATCHES);
    const zoomPct = zooming ? s.zoom / s.zoomLimit : s.charge / MZ.ZOOM_MATCHES;
    if (shown.zoom !== zoomPct) {
      shown.zoom = zoomPct;
      $('zoom-fill').style.transform = 'scaleX(' + zoomPct + ')';
    }
    put('lives', s.mode === 'cozy' ? '∞' : String(endless && s.phase === 'lost' ? 0 : lives));
    const pct = s.full ? 100 : Math.min(100, (100 * s.fill) / engine.target());
    const key = pct.toFixed(1);
    if (shown.fill !== key) {
      shown.fill = key;
      $('fill').style.transform = `scaleX(${pct / 100})`;
      $('meter').setAttribute('aria-valuenow', Math.round(pct));
      $('meter').classList.toggle('full', s.full);
    }
  }

  function handle(events, dt) {
    const s = engine.s;
    const rewards = results ? [] : MZ.progress.track(save, s, events, dt);
    for (const e of events) {
      if (e.x != null) e.pan = (view.view.toScreen(e.x, e.y)[0] / view.view.w - 0.5) * 1.2;
      view.react(e);
      audio.play(e.type, e);
      if (save.settings.vibrate && e.type === 'match' && e.depth >= 1) navigator.vibrate?.(24);
      if (save.settings.tips && (e.type === 'special' || e.type === 'powerShown')) {
        save.tipsSeen ??= {};
        if (!save.tipsSeen[e.kind] && MZ.prefs.tips[e.kind]) {
          hint(MZ.prefs.tips[e.kind], e.kind);
          save.tipsSeen[e.kind] = true;
        }
      }
    }
    celebrate(rewards);
    if (s.mode === 'adventure' && !results) { // each milestone counts once per adventure
      const adv = save.adv, due = Math.floor((base + s.score) / EXTRA_LIFE);
      if (adv.earned == null) adv.earned = Math.floor(base / EXTRA_LIFE);
      if (due > adv.earned) {
        adv.lives += due - adv.earned;
        adv.earned = due;
        lives = adv.lives;
        view.banner('Extra life!', '#2ece42', 1.6);
        audio.play('life');
      }
    }
    if (s.phase !== 'play' && !results) settle();
  }

  // How fast the chain is rattling along, for the rolling sound.
  function pace() {
    const s = engine.s;
    if (s.phase === 'lost') return engine.lostDone() ? 0 : 0.8;
    const v = s.phase === 'play' ? Math.max(...s.chains.map((c) => (c.balls.length ? Math.abs(c.v) : 0))) : 0;
    return Math.max(0, Math.min(1, (v - 110) / 600));
  }

  // --- touch, mouse and keys -------------------------------------------------
  const stage = $('play');
  let finger = null; // {id, onKizzy}
  const world = (e) => view.view.toWorld(e.clientX, e.clientY);
  const fromKizzy = ([x, y]) => Math.hypot(x - engine.level.kizzy[0], y - engine.level.kizzy[1]);
  const live = () => engine && !paused && engine.s.phase === 'play';

  stage.addEventListener('pointerdown', (e) => {
    if (e.target.closest('#hud') || !live() || finger) return;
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
      if (finger) { finger.cancel = near; if (near) finger.hold = 0; }
    }
  });
  stage.addEventListener('pointerup', (e) => {
    if (!finger || e.pointerId !== finger.id) return;
    const f = finger;
    finger = null;
    if (e.pointerType !== 'mouse') view.showAim = false;
    if (!live()) return;
    if (f.onKizzy) engine.swap(); // tap Kizzy to swap
    else if (!f.cancel && !f.rapid) fire(); // sliding back onto Kizzy calls the shot off
  });
  stage.addEventListener('pointercancel', () => { finger = null; view.showAim = false; });
  stage.addEventListener('contextmenu', (e) => e.preventDefault());

  function fire() { if (!engine.shoot()) queued = { angle: engine.s.angle, t: 0.25 }; }

  root.addEventListener('keydown', (e) => {
    if ($('prefs').open) return;
    if (screen === 'scrapbook' && e.key === 'Escape') return $('close-book').click();
    if (screen === 'closet' && e.key === 'Escape') return goTitle();
    if (screen !== 'play' || !$('veil').hidden) return;
    if (e.key === 'Escape' || e.key === 'p') pause();
    if (e.key === ' ' && live()) { e.preventDefault(); engine.swap(); }
  });
  // iPhones otherwise zoom, bounce or select text during fast tapping.
  document.addEventListener('touchmove', (e) => { if (!e.target.closest('.scrolls')) e.preventDefault(); }, { passive: false });
  document.addEventListener('gesturestart', (e) => e.preventDefault());
  document.addEventListener('dblclick', (e) => e.preventDefault());

  const press = (id, act) => $(id).addEventListener('click', () => { audio.play('tap'); act(); });
  press('wardrobe', () => {
    show('closet');
    MZ.openWardrobe(save, look => {
      Object.assign(save, look);
      store();
      audio.play('purr');
      goTitle();
    });
  });
  press('close-closet', goTitle);
  press('settings', preferences);
  press('pause-settings', preferences);
  press('book', () => { show('scrapbook'); MZ.openScrapbook(save, goTitle); });
  press('cozy', () => goPick('cozy'));
  press('adventure', () => goPick('adventure'));
  press('endless', () => goPick('endless'));
  press('howto', () => help(nothing));
  press('back', goTitle);
  press('pause', () => pause());
  $('continue').addEventListener('click', () => audio.play('tap'));
  let pets = 0;
  function homeAngle(e) {
    const [x, y] = view.view.toWorld(e.clientX, e.clientY);
    const [cx, cy] = MZ.TITLE.kizzy;
    // The ears and white toes extend above and below her shoulders.
    return Math.hypot((x - cx) / 205, (y - cy) / 288) < 1 ? null : Math.atan2(y - cy, x - cx);
  }

  function shootHome(angle) {
    if (!ring.fire(angle)) return;
    view.idle = 0;
    look = angle;
    view.push = view.mouth = 1;
    audio.play('shoot', { pan: Math.cos(angle) * 0.5 });
  }

  art.addEventListener('pointerdown', e => {
    if (e.button !== 0 || !e.isPrimary) return;
    const angle = homeAngle(e);
    aiming = { id: e.pointerId, fromCat: angle === null };
    art.setPointerCapture(e.pointerId);
    look = angle;
    if (angle !== null) view.idle = 0;
  });
  art.addEventListener('pointermove', e => {
    if (!e.isPrimary || (!aiming && (view.quiet || view.idle >= 30))) return;
    look = homeAngle(e);
    if (look !== null) view.idle = 0;
  });
  art.addEventListener('pointerup', e => {
    if (aiming?.id !== e.pointerId) return;
    const angle = homeAngle(e), { fromCat } = aiming;
    aiming = null;
    const rect = art.getBoundingClientRect();
    if (e.clientX < rect.left || e.clientX > rect.right || e.clientY < rect.top || e.clientY > rect.bottom) return;
    if (angle !== null) shootHome(angle);
    else if (fromCat) pet();
  });
  art.addEventListener('lostpointercapture', e => { if (aiming?.id === e.pointerId) aiming = null; });
  art.addEventListener('pointerleave', () => { if (!aiming) look = null; });
  // Keyboard and assistive activation have no pointer coordinates.
  art.addEventListener('click', e => { if (e.detail === 0) shootHome(view.look ?? 0); });

  function pet() {
    const woke = !view.quiet && view.idle >= 30;
    view.idle = 0;
    view.joy = 2.2;
    celebrate(MZ.progress.pet(save, woke));
    store();
    if (woke) return audio.play('chirp');
    if (++pets % 3) { view.mouth = 1; audio.play('meow'); } else audio.play('purr');
  }

  function drawHome(dt) {
    if (aiming === null || look === null) {
      if (view.idle < 27 && view.idle + dt >= 27 && !view.quiet) audio.play('yawn');
      view.idle += dt;
    }
    const hits = ring.update(dt, view.quiet);
    if (hits) {
      const [x, y] = MZ.TITLE.kizzy;
      for (const { angle, color } of hits) {
        view.burst(...view.view.toScreen(x + MZ.TITLE.radius * Math.cos(angle), y + MZ.TITLE.radius * Math.sin(angle)), color);
      }
      audio.play('match', { n: hits.length, depth: 0, pan: Math.cos(hits[0].angle) * 0.5 });
      if (hits.length > 1) view.joy = 0.7;
    }
    view.drawFrame(dt, null, { ring, look: view.idle < 3 ? look : null, aiming: aiming !== null && look !== null });
  }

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
    if (save.settings.battery && now - then < 32) return;
    const dt = Math.min(0.05, Math.max(0, (now - then) / 1000));
    then = now;
    if (document.hidden || $('prefs').open) return;
    if (screen === 'play' && engine) {
      if (!paused) {
        engine.update(dt);
        if (queued && (queued.t -= dt) > 0) {
          const keep = engine.s.angle;
          engine.s.angle = queued.angle;
          if (engine.shoot()) queued = false;
          engine.s.angle = keep;
        } else queued = false;
        // A deliberate hold starts rapid fire. Taps still fire exactly once.
        if (save.settings.rapid && finger && !finger.onKizzy && !finger.cancel && engine.s.zoom > 0) {
          finger.hold = (finger.hold || 0) + dt;
          if (finger.hold >= 0.28 && engine.shoot()) finger.rapid = true;
        }
        handle(engine.drain(), dt);
        hud();
        const danger = engine.s.phase === 'play' ? engine.danger() : 0;
        audio.hurry(danger, engine.s.zoom > 0 ? engine.s.zoomStage || 1 : 0);
        audio.rolling(pace());
        if (danger > 0 && (beatIn -= dt) <= 0) { audio.play('beat', { danger }); beatIn = 1.05 - 0.55 * danger; }
        if (danger > 0.25 && !worried) audio.play('worry');
        worried = danger > (worried ? 0.05 : 0.25);
        const over = engine.s.phase === 'won' ? (ended += dt) > 2 : engine.lostDone() && (ended += dt) > 0.5;
        if (over) { setPaused(true); dialog(results); }
      }
      view.drawFrame(paused ? 0 : dt, engine);
    } else if (screen === 'title') {
      drawHome(dt);
    } else if (screen === 'pick' && !view.quiet && save.settings.environments) {
      $('worlds').children[LEVELS[pick.id].world].querySelector('canvas')?.animate(dt);
    }
  }

  let later = 0;
  const resized = () => { relayout(); clearTimeout(later); later = setTimeout(relayout, 250); };
  // Safari can change the toolbar or safe area without a window resize.
  if (root.ResizeObserver) {
    const observer = new ResizeObserver(() => {
      if (screen === 'play' || screen === 'title') relayout();
    });
    for (const el of [art, $('stage'), $('ground')]) observer.observe(el);
  }
  root.addEventListener('resize', resized);
  root.addEventListener('orientationchange', resized);
  document.addEventListener('visibilitychange', () => { if (document.hidden) { aiming = finger = null; pause(); } });
  root.addEventListener('pagehide', () => { if (engine) keepRun(); });

  // --- start -----------------------------------------------------------------
  applyPreferences();
  sound();
  goTitle();
  if (document.fonts && document.fonts.load) Promise.all([document.fonts.load('650 40px Fraunces'), document.fonts.load('500 16px Outfit'), document.fonts.load('700 16px Outfit')]).then(relayout, nothing);
  requestAnimationFrame(frame);

  // When hosted as a Claude artifact, a new version reloads open pages: carry
  // the game in progress across. Elsewhere this does nothing.
  const hot = root.claude && root.claude.hot;
  if (hot && hot.snapshot) {
    hot.snapshot(() => ({ run: engine && engine.s.phase === 'play' ? engine.s : null }));
    const back = (d) => { if (d && d.run && screen === 'title' && LEVELS[d.run.levelId] && (d.run.mode !== 'adventure' || save.adv)) { save.runs[d.run.mode] = d.run; resume(d.run.mode); } };
    if (hot.ready) hot.ready(back); else back(hot.data);
  }

  // Offline play, on hosts that allow it.
  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
    try { navigator.serviceWorker.register('sw.js').catch(nothing); } catch (e) { /* not allowed here */ }
  }

  MZ.debug = { get ring() { return ring; }, get engine() { return engine; }, view, save, start, goPick, pause };
})(window);
