// Stars are the best single clear of each track. Outfits never spend stars.
(function (root) {
  const MZ = root.MZ;
  const catalog = {
    collar: [
      ['Rose', 0], ['Mint', 1], ['Lilac', 10], ['Sunset', 25], ['Rainbow', 50],
    ],
    accessory: [
      ['None', 0], ['Bow', 3], ['Daisy', 16], ['Crown', 35], ['Moon hat', 65],
    ],
  };
  const total = save => save.stars.reduce((sum, n) => sum + n, 0);

  function restore(save) {
    // v1 recorded the furthest world and current level, but no times or combos.
    const cleared = Math.max(save.reached * 3, save.adv?.level || 0);
    save.stars = MZ.LEVELS.map((l, i) => {
      const best = save.stars?.[i];
      return Number.isInteger(best) && best >= 1 && best <= 3 ? best : i < cleared ? 1 : 0;
    });
    for (const [part, items] of Object.entries(catalog)) {
      const id = save[part];
      if (!Number.isInteger(id) || !items[id] || items[id][1] > total(save)) save[part] = 0;
    }
  }

  function award(save, state) {
    if (state.phase !== 'won' || state.mode === 'endless') return null;
    const before = total(save);
    const count = 1 + Number(state.bestCombo >= 2) + Number(state.timeBonus > 0);
    const id = state.levelId;
    save.stars[id] = Math.max(save.stars[id], count);
    const after = total(save);
    const unlocked = Object.values(catalog).flat()
      .filter(([, cost]) => cost > before && cost <= after).map(([name]) => name);
    return { count, unlocked, best: save.stars[id], total: after };
  }

  MZ.progress = { catalog, total, restore, award };
})(typeof window !== 'undefined' ? window : globalThis);
