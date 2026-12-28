// A dressing room with the same drawing code and equipment as the live board.
(function (root) {
  const MZ = root.MZ;
  const { catalog, total, owned, price, requirement } = MZ.progress;
  const $ = id => document.getElementById(id);
  let frame;

  function portrait(canvas, outfit, t, calm) {
    const g = canvas.getContext('2d');
    g.clearRect(0, 0, canvas.width, canvas.height);
    g.save();
    g.translate(canvas.width / 2, canvas.height * 0.58);
    const scale = canvas.width / 245;
    g.scale(scale, scale);
    const angle = calm ? -1.2 : -1.2 + Math.sin(t * 1.3) * 1.15;
    MZ.drawKizzy(g, { ...outfit, t, portrait: true, angle, calm });
    g.restore();
  }

  // Centre each accessory in the same size button, regardless of where Kizzy wears it.
  const samples = [
    null, [41, 49, 1.6], [-43, 52, 1.5], [0, 65, 1.5], [0, 72, 1.22],
    [0, 68, 1.18], [0, 64, 1.55], [0, 74, 1.32], [0, 6, 1.22],
    [0, 68, 1.21], [-39, 51, 1.45], [-4, 74, 1.23], [4, 68, 1.38],
  ];

  const fullNames = {
    Berry: 'Strawberry', Candy: 'Candy cane', Leopard: 'Leopard print', Goldfish: 'Golden fish',
    Santa: 'Santa hat', Tiara: 'Princess tiara', Bunny: 'Bunny ears', Shades: 'Sunglasses',
    Pirate: 'Pirate hat', Flutter: 'Butterfly', Party: 'Party hat', 'Top hat': 'Tiny top hat',
  };

  function sample(canvas, part, id) {
    const g = canvas.getContext('2d');
    g.save();
    g.translate(canvas.width / 2, canvas.height / 2);
    if (part === 'collar') {
      g.scale(1.3, 1.3);
      g.translate(0, -53);
      MZ.drawCollar(g, { collar: id });
    } else if (id) {
      const [x, y, size] = samples[id];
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
    cancelAnimationFrame(frame);
    const look = { collar: save.collar, accessory: save.accessory };
    const calm = save.settings?.reduced || matchMedia('(prefers-reduced-motion: reduce)').matches;
    const interval = 1000 / (save.settings?.battery ? 12 : 24);
    const canvas = $('portrait');
    let last = performance.now();
    const animate = now => {
      if ($('closet').hidden) return;
      if (now - last >= interval) {
        portrait(canvas, look, now / 1000, false);
        last = now;
      }
      frame = requestAnimationFrame(animate);
    };
    $('closet-stars').textContent = '★ ' + total(save) + ' / ' + MZ.LEVELS.length * 3;
    const preview = () => {
      const locked = Object.keys(look).find(part => !owned(save, part, look[part]));
      const [collar, extra] = [catalog.collar[look.collar][0], catalog.accessory[look.accessory][0]];
      $('look').textContent = (fullNames[collar] || collar) + ' collar' + (look.accessory ? ' · ' + (fullNames[extra] || extra) : '');
      $('wear').disabled = !!locked;
      $('wear').textContent = locked ? requirement(save, locked, look[locked]) : 'Wear this outfit';
      $('wear').onclick = () => { if (!locked) equip(look); };
      portrait(canvas, look, performance.now() / 1000, calm);
    };
    for (const [part, items] of Object.entries(catalog)) {
      const box = $(part + '-choices');
      box.replaceChildren(...items.map(([name], id) => {
        const b = document.createElement('button');
        b.setAttribute('aria-pressed', id === look[part]);
        const c = MZ.makeCanvas(136, 94);
        c.setAttribute('aria-hidden', 'true');
        sample(c, part, id);
        const cost = document.createElement('small');
        cost.textContent = price(save, part, id);
        if (!owned(save, part, id)) {
          b.classList.add('locked');
          b.title = requirement(save, part, id);
        }
        b.append(c, name, cost);
        b.onclick = () => {
          MZ.audio.play('tap');
          look[part] = id;
          for (const item of box.children) item.setAttribute('aria-pressed', item === b);
          preview();
        };
        return b;
      }));
      box.scrollTop = box.children[look[part]].offsetTop - box.firstElementChild.offsetTop;
    }
    preview();
    if (!calm) frame = requestAnimationFrame(animate);
  };
})(window);
