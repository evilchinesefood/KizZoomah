// Permanent rewards. A level's stars are always its best single clear.
(function (root) {
  const MZ = root.MZ;
  const catalog = {
    collar: [
      ['Rose', 0], ['Mint', 1], ['Lilac', 10], ['Sunset', 25], ['Rainbow', 50],
      ['Sapphire', 5, 'badges'], ['Emerald', 3, 'paws'], ['Berry', 1, 'cozy'],
      ['Candy', 6, 'cozy'], ['Galaxy', 75], ['Pearl', 12, 'badges'],
      ['Leopard', 10, 'paws'], ['Goldfish', 20, 'paws'],
    ],
    accessory: [
      ['None', 0], ['Bow', 3], ['Daisy', 16], ['Crown', 35], ['Moon hat', 65],
      ['Santa', 3, 'cozy'], ['Tiara', 45], ['Bunny', 1, 'paws'], ['Shades', 8, 'badges'],
      ['Pirate', 6, 'paws'], ['Flutter', 10, 'cozy'], ['Party', 15, 'badges'], ['Top hat', 15, 'paws'],
    ],
  };
  const items = Object.values(catalog).flat();
  const total = save => save.stars.reduce((sum, n) => sum + n, 0);
  const count = values => values.filter(Boolean).length;
  const metrics = save => ({
    stars: total(save), paws: count(save.paws), cozy: count(save.cozyWins), badges: count(save.badges),
  });
  const metric = item => item[2] || 'stars';
  const owned = (save, part, id) => {
    const item = catalog[part][id];
    return !!item && metrics(save)[metric(item)] >= item[1];
  };
  function price(save, part, id) {
    if (owned(save, part, id)) return 'Owned';
    const item = catalog[part][id], n = item[1];
    return { stars: '★ ' + n, badges: n + ' badges', paws: n + (n === 1 ? ' paw' : ' paws'), cozy: n + ' Cozy' }[metric(item)];
  }
  function requirement(save, part, id) {
    const item = catalog[part][id], key = metric(item), n = item[1] - metrics(save)[key];
    if (n <= 0) return '';
    const word = { stars: 'star', badges: 'badge', paws: 'golden paw', cozy: 'Cozy track' }[key];
    return (key === 'cozy' ? 'Clear ' : 'Earn ') + n + ' more ' + word + (n === 1 ? '' : 's');
  }

  // Each row belongs to one world. Only a win in Adventure or Replay can seal a paw.
  const goals = [
    ['Win without swapping', (j, s) => !s.resumeTime && !j.swaps],
    ['Match 3 shots in a row', j => j.streak >= 3],
    ['Win without power-ups', (j, s) => !s.resumeTime && !j.powers],

    ['Land a ×2 combo', (j, s) => s.bestCombo >= 2],
    ['Match 5 in a single group', j => j.group >= 5],
    ['Finish with 90% accuracy', (j, s) => !s.resumeTime && j.hits > 0 && j.hits >= 9 * j.misses],

    ['Activate Zoomies', j => j.zoom >= 1],
    ['Pop 50 pom-poms', j => j.pops >= 50],
    ['Win without missing', (j, s) => !s.resumeTime && !j.misses],

    ['Make a gap shot', j => j.gaps >= 1],
    ['Match 5 shots in a row', j => j.streak >= 5],
    ['Beat the speed goal', (j, s) => s.timeBonus > 0],

    ['Activate Zoomies twice', j => j.zoom >= 2],
    ['Make 16 matches', j => j.matches >= 16],
    ['Land a ×3 combo', (j, s) => s.bestCombo >= 3],

    ['Catch 2 golden fish', j => j.fish >= 2],
    ['Use 3 power-ups', j => j.powers >= 3],
    ['Match 6 in a single group', j => j.group >= 6],

    ['Finish with 95% accuracy', (j, s) => !s.resumeTime && j.hits > 0 && j.hits >= 19 * j.misses],
    ['Pop 80 pom-poms', j => j.pops >= 80],
    ['Match 6 shots in a row', j => j.streak >= 6],

    ['Score 5,000 points', (j, s) => s.score >= 5000],
    ['Make 2 gap shots', j => j.gaps >= 2],
    ['Make 24 matches', j => j.matches >= 24],

    ['Activate Zoomies 3 times', j => j.zoom >= 3],
    ['Land a ×4 combo', (j, s) => s.bestCombo >= 4],
    ['Pop 100 pom-poms', j => j.pops >= 100],

    ['Win with at most 1 miss', (j, s) => !s.resumeTime && j.misses <= 1],
    ['Make 3 gap shots', j => j.gaps >= 3],
    ['Earn 3 stars in one run', (j, s) => s.timeBonus > 0 && s.bestCombo >= 2],
  ];
  const challenge = id => goals[id][0];

  const categories = ['Progress', 'Skill', 'Zoomies', 'Collection', 'Secret'];
  // IDs are positions in this list, shared with the illustrated seals in the scrapbook.
  const badges = [
    ['First Steps', 'Clear your first Adventure track', 'tracks', 1],
    ['Garden Party', 'Clear all of Gumdrop Garden', 'garden', 3],
    ['If I Fits, I Sits', 'Clear 3 different Cozy tracks', 'cozy', 3],
    ['Star Gazer', 'Collect 30 stars', 'stars', 30],
    ['Globetrotter', 'Clear every Adventure track', 'tracks', 30],
    ['Purrfection', 'Earn all 90 stars', 'stars', 90],

    ['Thread the Needle', 'Make a gap shot', 'gaps', 1],
    ['Triple Trouble', 'Chain a ×3 combo', 'combo', 3],
    ['Hot Paws', 'Match 5 shots in a row', 'streak', 5],
    ['Sharp Claws', 'Win with 10 hits and no misses', 'perfect', 1],
    ['Nine Lives', 'Match 9 shots in a row', 'streak', 9],
    ['The Great Pom-Pom Hunter', 'Pop 10,000 pom-poms', 'pops', 10000],

    ['Off the Sofa', 'Start Zoomies', 'zoom', 1],
    ['Laps of the House', 'Start Zoomies 3 times in one run', 'mostZoom', 3],
    ['Supersonic', 'Reach Super Zoomies', 'superZoom', 1],
    ['Queen of Chaos', 'Reach Mega Zoomies', 'megaZoom', 1],
    ['Midnight Madness', 'Start Zoomies 25 times', 'zoom', 25],
    ['Full Tilt', 'Reach Super Zoomies 10 times', 'superZoom', 10],

    ['Gone Fishing', 'Catch 10 golden fish', 'fish', 10],
    ['Toy Box', 'Use 5 kinds of power-up', 'kinds', 5],
    ['All the Toys', 'Use all 10 power-ups', 'kinds', 10],
    ['Gold Digger', 'Earn a golden paw', 'paws', 1],
    ['Cat Lady', 'Unlock the whole wardrobe', 'outfits', items.length],
    ['Paws of Fame', 'Earn all 30 golden paws', 'paws', 30],

    ['The Forbidden Belly Rub', 'Pet Kizzy on the title screen', 'pets', 1, 'Kizzy wants attention…'],
    ['Professional Biscuit Maker', 'Pet Kizzy 30 times', 'pets', 30, 'Keep those purrs coming…'],
    ['Rise and Shine', 'Wake a sleeping Kizzy', 'wakes', 1, 'Let her nap first…'],
    ['Absolutely No Thoughts', 'Win without swapping', 'noSwaps', 1, 'Leave the next pom alone…'],
    ['One More Try', 'Beat a previous track score in Replay', 'improved', 1, 'Revisit an old favorite…'],
    ['Curiosity', 'Try Adventure, Endless and Cozy', 'modes', 3, 'Try all three ways to play…'],
  ];
  function values(save) {
    const m = metrics(save);
    return { ...save.stats, ...m, tracks: count(save.stars), garden: count(save.stars.slice(0, 3)),
      kinds: Object.keys(save.stats.powers).length, modes: count(save.stats.modes),
      outfits: items.filter(item => m[metric(item)] >= item[1]).length };
  }

  function unlock(save, before = metrics(save)) {
    const names = [];
    // A badge may in turn unlock the final outfit for a collection badge.
    let v = values(save);
    for (;;) {
      badges.forEach(([name, , key, target], i) => {
        if (!save.badges[i] && v[key] >= target) {
          save.badges[i] = true;
          names.push(name);
        }
      });
      if (v.badges === count(save.badges)) break;
      v = values(save);
    }
    for (const item of items) {
      const key = metric(item);
      if (before[key] < item[1] && item[1] <= v[key]) names.push(item[0]);
    }
    return names;
  }

  const valid = n => Number.isFinite(n) && n > 0 ? n : 0;
  function restore(save) {
    // v1 recorded only the furthest world and current level.
    const cleared = Math.max(valid(save.reached) * 3, valid(save.adv?.level));
    save.stars = MZ.LEVELS.map((l, i) => {
      const best = save.stars?.[i];
      return Number.isInteger(best) && best >= 1 && best <= 3 ? best : i < cleared ? 1 : 0;
    });
    for (const key of ['cozyWins', 'paws']) save[key] = MZ.LEVELS.map(l => save[key]?.[l.id] === true);
    save.badges = badges.map((b, i) => save.badges?.[i] === true);
    for (const key of ['records', 'cozyRecords']) {
      save[key] = MZ.LEVELS.map(l => {
        const r = save[key]?.[l.id];
        return { score: valid(r?.score), time: valid(r?.time), combo: valid(r?.combo) };
      });
    }
    const stats = save.stats || {};
    save.stats = {};
    for (const key of ['seconds', 'pops', 'wins', 'high', 'combo', 'streak', 'shots', 'hits', 'misses',
      'zoom', 'mostZoom', 'superZoom', 'megaZoom', 'fish', 'pets', 'wakes', 'gaps', 'perfect', 'noSwaps', 'improved']) {
      save.stats[key] = valid(stats[key]);
    }
    save.stats.modes = [0, 1, 2].map(i => stats.modes?.[i] === true);
    save.stats.powers = {};
    for (const key of MZ.POWERS) {
      if (valid(stats.powers?.[key])) save.stats.powers[key] = stats.powers[key];
    }
    save.stats.wins = Math.max(save.stats.wins, count(save.stars) + count(save.cozyWins));
    save.stats.high = Math.max(save.stats.high, ...MZ.LEVELS.map(l => valid(save.endless?.[l.id])));
    // A v2 run already underway lacks a full history of shots and swaps.
    for (const s of Object.values(save.runs || {})) if (s && s.t && !s.journal) s.resumeTime = s.t;
    unlock(save);
    for (const [part, items] of Object.entries(catalog)) {
      if (!Number.isInteger(save[part]) || !items[save[part]] || !owned(save, part, save[part])) save[part] = 0;
    }
  }

  function pet(save, woke) {
    save.stats.pets++;
    if (woke) save.stats.wakes++;
    return unlock(save);
  }

  // The journal travels with the engine state through a pause, reload or mode switch.
  function track(save, s, events, dt) {
    const t = save.stats;
    const j = s.journal ??= {
      time: s.resumeTime || 0, swaps: 0, powers: 0, shots: 0, hits: 0, misses: 0,
      pops: 0, group: 0, matches: 0, gaps: 0, fish: 0, zoom: 0, streak: 0,
    };
    t.seconds += valid(dt ?? s.t - j.time);
    j.time = s.t;
    const mode = s.mode === 'cozy' ? 2 : s.mode === 'endless' ? 1 : 0;
    if (!events.length && t.modes[mode]) return [];
    t.modes[mode] = true;
    for (const e of events) {
      switch (e.type) {
        case 'shoot': j.shots++; t.shots++; break;
        case 'swap': j.swaps++; break;
        case 'miss': if (!e.side) { j.misses++; t.misses++; } break;
        case 'land': if (!e.side) { j.hits++; t.hits++; } break;
        case 'treat':
          j.fish++; t.fish++;
          if (!e.side) { j.hits++; t.hits++; }
          break;
        case 'match': j.matches++; j.group = Math.max(j.group, e.n); break;
        case 'streak': j.streak = Math.max(j.streak, e.n); break;
        case 'pop': j.pops++; t.pops++; break;
        case 'power': j.powers++; t.powers[e.kind] = (t.powers[e.kind] || 0) + 1; break;
        case 'gap': j.gaps++; t.gaps++; break;
        case 'zoom': j.zoom++; t.zoom++; t.mostZoom = Math.max(t.mostZoom, j.zoom); break;
        case 'superZoom': t.superZoom++; break;
        case 'megaZoom': t.megaZoom++; break;
      }
    }
    j.streak = Math.max(j.streak, valid(s.streak));
    t.streak = Math.max(t.streak, j.streak);
    t.combo = Math.max(t.combo, valid(s.bestCombo));
    t.high = Math.max(t.high, valid(s.score));
    return unlock(save);
  }

  function award(save, s) {
    if (s.phase !== 'won' || s.mode === 'endless') return null;
    const before = metrics(save);
    const id = s.levelId, cozy = s.mode === 'cozy', j = s.journal, t = save.stats;
    const record = (cozy ? save.cozyRecords : save.records)[id];
    if (s.mode === 'replay' && record.score && s.score > record.score) t.improved++;
    record.score = Math.max(record.score, valid(s.score));
    record.combo = Math.max(record.combo, valid(s.bestCombo));
    if (valid(s.t) && (!record.time || s.t < record.time)) record.time = s.t;
    t.wins++;
    t.high = Math.max(t.high, record.score);
    t.combo = Math.max(t.combo, record.combo);
    const full = j?.shots > 0 && !s.resumeTime;
    if (full && !j.swaps) t.noSwaps++;
    if (full && j.hits >= 10 && !j.misses) t.perfect++;
    const count = cozy ? 0 : 1 + Number(s.bestCombo >= 2) + Number(s.timeBonus > 0);
    if (cozy) save.cozyWins[id] = true;
    else save.stars[id] = Math.max(save.stars[id], count);
    const paw = !cozy && j?.shots > 0 && !save.paws[id] && goals[id][1](j, s);
    if (paw) save.paws[id] = true;
    const unlocked = unlock(save, before);
    return { count, unlocked, best: cozy ? 0 : save.stars[id], total: total(save), paw };
  }

  MZ.progress = { catalog, total, restore, award, track, pet, challenge, owned, price, requirement, metrics, badges, categories, values };
})(typeof window !== 'undefined' ? window : globalThis);
