// Kizzy's scrapbook. Draw each stamp in a 32 x 32 square inside its rosette.
(function (root) {
  const MZ = root.MZ;
  const { badges, categories, values, challenge } = MZ.progress;
  const colors = ['#fcbb55', '#79e5db', '#b4aeff', '#ff99c2', '#bfe98f'];
  const paw = 'M10 17q6-9 12 0c8 11-1 10-6 8s-14 4-6-8M6 12a2 3 0 1 1 0-.1M12 8a2 3 0 1 1 0-.1M20 8a2 3 0 1 1 0-.1M26 12a2 3 0 1 1 0-.1';
  const star = 'M16 2l4 9 10 1-7 7 2 10-9-5-9 5 2-10-7-7 10-1Z';
  const cat = 'M5 14V4l8 6h6l8-6v10C37 33-5 33 5 14ZM11 16v2m10-2v2m-7 3h4l-2 2Z';
  const marks = [
    paw,
    'M16 28V17m0 11Q4 28 4 20q9 0 12 8q2-8 12-8q0 8-12 8M16 6c4-8 12 0 6 4c9 4 0 11-6 5c-5 6-14-1-6-5C4 6 12-2 16 6Z',
    'M6 11L3 5l10 3h6l10-3-3 6v16H6ZM6 11h20M16 11v16M10 16l2 2-2 2m12-4-2 2 2 2',
    star,
    'M16 29a13 13 0 1 1 .1 0M3 16h26M16 3q-13 13 0 26q13-13 0-26',
    'M9 4h14v8a7 8 0 0 1-14 0ZM9 7H3q0 9 7 9m13-9h6q0 9-7 9M16 20v7m-6 0h12',
    'M3 25L26 5l-2 8m2-8-8 1M4 14a4 4 0 1 1 .1 0M24 28a4 4 0 1 1 .1 0',
    'M16 14a5 5 0 1 1 .1 0M9 26a5 5 0 1 1 .1 0M23 26a5 5 0 1 1 .1 0',
    'M9 26Q1 21 9 10q0 6 4 6Q12 8 19 3q0 6 5 11t-2 12Q13 32 9 26Z',
    'M16 27a11 11 0 1 1 .1 0M16 21a5 5 0 1 1 .1 0M16 2v7m0 14v7M2 16h7m14 0h7',
    cat,
    'M16 28a12 12 0 1 1 .1 0M6 10q11 0 21 12M4 15q11-1 20 10M8 24q3-5 8-6M16 11q2-3 7-4M18 14q5-4 9-3',
    'M18 2L6 18h9l-2 12 13-17h-9Z',
    'M4 16C13-9 42 19 20 27q-17 4-13-11q7-13 15-1q3 9-8 6',
    'M3 12l8 5-8 5M12 7l10 10-10 10M21 7l9 10-9 10',
    'M7 23L3 8l8 6 5-10 5 10 8-6-4 15ZM8 27h16M16 14v4',
    'M15 3q-6 19 13 17C17 41-10 13 15 3ZM23 4v10m-5-5h10',
    'M5 24a13 13 0 1 1 22 0ZM16 19l7-8M7 14l2 1m7-8v3',
    'M3 10l7 5q11-12 20 1-9 13-20 1l-7 5ZM23 14v1',
    'M4 12h24v15H4ZM10 12a4 4 0 1 1 0-8a4 4 0 1 1 0 8M16 12l5-9 7 9m-16 6h8',
    'M3 16h26v12H3ZM16 10Q0-3 8 14h16q8-17-8-4ZM16 10v18',
    paw,
    'M12 9c-12-7-11 21 0 14h8c11 7 12-21 0-14ZM12 9v14m8-14v14',
    star,
    'M16 28C-11 11 9-3 16 11C23-3 43 11 16 28Z',
    'M25 9q-5 4 4 8C24 38-5 26 6 8q5-7 13-4-3 6 6 5ZM10 14h1m5-3h1m-3 9h1m6-2h1',
    'M16 23a7 7 0 1 1 .1 0M16 2v3m0 22v3M2 16h3m22 0h3M6 6l2 2m16 16 2 2M6 26l2-2M24 8l2-2',
    cat,
    'M6 12q8-18 20-3q8 20-16 18M6 5v8h8',
    'M10 11c0-10 14-10 13 0q0 5-7 6v3M16 26v1',
  ];

  function node(tag, text, cls) {
    const el = document.createElement(tag);
    if (text !== undefined) el.textContent = text;
    if (cls) el.className = cls;
    return el;
  }
  function stamp(id, secret) {
    const span = node('span', undefined, 'stamp');
    span.style.color = colors[Math.floor(id / 6)];
    span.setAttribute('aria-hidden', 'true');
    // All SVG data comes exclusively from the fixed illustrations above.
    span.innerHTML = `<svg viewBox="0 0 64 72">
      <path fill="currentColor" d="M17 43L8 70l13-5 7 7 5-20 5 20 7-7 12 5-10-27Z"/>
      <circle cx="32" cy="30" r="28" fill="currentColor" stroke="#fff2df" stroke-width="2"/>
      <circle cx="32" cy="30" r="23.5" fill="none" stroke="#4b1836" stroke-dasharray="2 2"/>
      <path transform="translate(16 14)" d="${marks[secret ? 29 : id]}" fill="none" stroke="#4b1836" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>
    </svg>`;
    return span;
  }
  const num = n => Math.round(n).toLocaleString('en-US');
  const time = n => Math.floor(n / 60) + ':' + String(Math.floor(n % 60)).padStart(2, '0');
  function badgePage(save, v, page) {
    page.append(node('p', 'Earn badges to unlock new outfits for Kizzy.'));
    let list;
    badges.forEach(([name, goal, key, target, hint], id) => {
      if (id % 6 === 0) {
        list = node('div', undefined, 'book-grid');
        page.append(node('h3', categories[id / 6]), list);
      }
      const done = save.badges[id], secret = !done && !!hint;
      const card = node('article', undefined, 'badge' + (done ? ' earned' : ''));
      const copy = node('div');
      const progress = done ? '✓ Earned' : secret ? 'Hidden' : num(v[key]) + ' / ' + num(target);
      copy.append(node('strong', secret ? 'Secret badge' : name), node('p', secret ? hint : goal), node('small', progress));
      card.append(stamp(id, secret), copy);
      list.append(card);
    });
  }
  function pawPage(save, v, page) {
    page.append(node('p', 'Win a track in Adventure or Replay while meeting its goal to earn a golden paw. Cozy has its own records.'));
    let list;
    for (const level of MZ.LEVELS) {
      const id = level.id, done = save.paws[id], stars = save.stars[id];
      if (!level.stage) {
        list = node('div', undefined, 'book-grid');
        page.append(node('h3', MZ.WORLDS[level.world].name), list);
      }
      const card = node('article', undefined, 'record' + (done ? ' earned' : ''));
      const label = node('strong', (level.world + 1) + '-' + (level.stage + 1) + ' · ' + challenge(id));
      const status = node('small', '★'.repeat(stars) + '☆'.repeat(3 - stars) + (done ? ' · ✓ Golden paw' : ' · Paw to earn'));
      card.append(label, status);
      if (!done) {
        const opts = save.settings || {};
        if ([6, 12, 24].includes(id) && opts.zoomies === false) card.append(node('p', 'Turn on Zoomies in Settings.'));
        if (id === 16 && MZ.POWERS.every(k => opts[k] === false || (k === 'tuna' && opts.zoomies === false))) {
          card.append(node('p', 'Turn on a power-up in Settings.'));
        }
        if (id === 15 && opts.fish === false) card.append(node('p', 'Turn on golden fish in Settings.'));
      }
      for (const [mode, r] of [['Best', save.records[id]], ['Cozy', save.cozyRecords[id]]]) {
        if (r.score) card.append(node('p', mode + ' · ' + num(r.score) + ' pts · ' + time(r.time) + ' · ×' + r.combo));
      }
      if (save.endless?.[id] > 0) card.append(node('p', 'Endless · ' + num(save.endless[id]) + ' pts'));
      list.append(card);
    }
  }
  function statsPage(save, v, page) {
    const resolved = v.hits + v.misses;
    const favorite = Object.keys(v.powers).sort((a, b) => v.powers[b] - v.powers[a])[0];
    const names = { back: 'Reverse', slow: 'Slow', bomb: 'Bomb', aim: 'Laser', swipe: 'Paw Swipe',
      rainbow: 'Rainbow', tuna: 'Tuna', shield: 'Shield', feather: 'Feather', magnet: 'Magnet' };
    const groups = [
      ['Play history', [
        ['Time played', Math.floor(v.seconds / 3600) + 'h ' + time(v.seconds % 3600).padStart(5, '0')],
        ['Levels completed', v.wins], ['Best Adventure', save.best || 0], ['Highest track score', v.high],
        ['Stars', v.stars + ' / 90'], ['Golden paws', v.paws + ' / 30'], ['Cozy tracks cleared', v.cozy + ' / 30'],
        ['Badges earned', v.badges + ' / 30'], ['Times Kizzy petted', v.pets],
      ]],
      ['On the board', [
        ['Pom-poms popped', v.pops], ['Best combo', '×' + v.combo], ['Longest matching streak', v.streak],
        ['Shots fired', v.shots], ['Shooting accuracy', resolved ? (100 * v.hits / resolved).toFixed(1) + '%' : '—'],
        ['Gap shots', v.gaps], ['Golden fish caught', v.fish], ['Zoomies activated', v.zoom],
        ['Super Zoomies', v.superZoom], ['Mega Zoomies', v.megaZoom], ['Favorite power-up', names[favorite] || '—'],
      ]],
    ];
    for (const [name, rows] of groups) {
      const list = node('dl');
      for (const [key, value] of rows) list.append(node('dt', key), node('dd', typeof value === 'number' ? num(value) : value));
      page.append(node('h3', name), list);
    }
    page.append(node('p', 'Accuracy counts shots that land on a pom-pom or golden fish. Extra feather shots are excluded.'));
  }

  MZ.openScrapbook = function (save, close) {
    const book = document.getElementById('scrapbook');
    const header = node('header'), nav = node('nav'), page = node('div', undefined, 'book-page scrolls');
    const back = node('button', undefined, 'icon');
    back.id = 'close-book';
    back.setAttribute('aria-label', 'Back');
    back.innerHTML = '<svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    back.onclick = () => { MZ.audio.play('tap'); close(); };
    const v = values(save);
    header.append(back, node('h2', 'Scrapbook'), node('strong', '★ ' + v.stars + ' / 90'));
    nav.setAttribute('aria-label', 'Scrapbook pages');
    page.tabIndex = 0;
    book.replaceChildren(header, nav, page);
    const tabs = [
      ['badges', 'Badges ' + v.badges + '/30', badgePage],
      ['paws', 'Paws ' + v.paws + '/30', pawPage],
      ['stats', 'Stats', statsPage],
    ];
    function show(key, render) {
      for (const b of nav.children) b.setAttribute('aria-pressed', b.dataset.page === key);
      page.replaceChildren();
      render(save, v, page);
      page.scrollTop = 0;
    }
    for (const [key, label, render] of tabs) {
      const button = node('button', label);
      button.dataset.page = key;
      button.onclick = () => { MZ.audio.play('tap'); show(key, render); };
      nav.append(button);
    }
    show('badges', badgePage);
  };
})(window);
