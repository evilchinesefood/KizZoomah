// A dressing room with the same drawing code and equipment as the live board.
(function (root) {
  const MZ = root.MZ;
  const { catalog, total } = MZ.progress;
  const $ = id => document.getElementById(id);

  function portrait(canvas, outfit, t) {
    const g = canvas.getContext('2d');
    g.clearRect(0, 0, canvas.width, canvas.height);
    g.save();
    g.translate(canvas.width / 2, canvas.height * 0.58);
    const scale = canvas.width / 245;
    g.scale(scale, scale);
    MZ.drawKizzy(g, { ...outfit, t, portrait: true, angle: -1.2, calm: matchMedia('(prefers-reduced-motion: reduce)').matches });
    g.restore();
  }

  function sample(canvas, part, id) {
    const g = canvas.getContext('2d');
    g.save();
    g.translate(canvas.width / 2, canvas.height / 2);
    if (part === 'collar') {
      g.scale(1.3, 1.3);
      g.translate(0, -53);
      MZ.drawCollar(g, { collar: id });
    } else if (id) {
      const [x, y, size] = [[0, 0, 1], [41, 49, 1.6], [-43, 52, 1.5], [0, 65, 1.5], [0, 72, 1.22]][id];
      g.scale(size, size);
      g.translate(x, y);
      MZ.drawAccessory(g, id, 0, -Math.PI / 2);
    } else {
      g.translate(0, 15);
      g.scale(0.58, 0.58);
      MZ.drawKizzy(g, { angle: -1.2, t: 1, bare: true });
    }
    g.restore();
  }

  MZ.openWardrobe = function (save, equip) {
    const stars = total(save);
    const look = { collar: save.collar, accessory: save.accessory };
    $('closet-stars').textContent = '★ ' + stars + ' / ' + MZ.LEVELS.length * 3;
    const preview = () => {
      const needs = Math.max(...Object.keys(look).map(part => catalog[part][look[part]][1])) - stars;
      const [collar, extra] = [catalog.collar[look.collar][0], catalog.accessory[look.accessory][0]];
      $('look').textContent = collar + ' collar' + (look.accessory ? ' · ' + extra : '');
      $('wear').disabled = needs > 0;
      $('wear').textContent = needs > 0 ? 'Earn ' + needs + ' more star' + (needs === 1 ? '' : 's') : 'Wear this outfit';
      portrait($('portrait'), look, 1);
      $('wear').onclick = () => { if (needs <= 0) equip(look); };
    };
    for (const [part, items] of Object.entries(catalog)) {
      const box = $(part + '-choices');
      box.replaceChildren(...items.map(([name, cost], id) => {
        const b = document.createElement('button');
        b.setAttribute('aria-pressed', id === look[part]);
        const c = MZ.makeCanvas(136, 94);
        c.setAttribute('aria-hidden', 'true');
        sample(c, part, id);
        const price = document.createElement('small');
        price.textContent = cost > stars ? '★ ' + cost : 'Owned';
        b.classList.toggle('locked', cost > stars);
        b.append(c, name, price);
        b.onclick = () => {
          MZ.audio.play('tap');
          look[part] = id;
          for (const item of box.children) item.setAttribute('aria-pressed', item === b);
          preview();
        };
        return b;
      }));
    }
    preview();
  };
})(window);
