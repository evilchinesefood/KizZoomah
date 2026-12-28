// Sparkly pom-poms. Each colour has a distinct felt shape for matching by sight.
(function (root) {
  const MZ = (root.MZ = root.MZ || {});
  const COLORS = [
    { name: 'strawberry', css: '#ff205c', deep: '#940634', glow: '#ff98b0' },
    { name: 'blueberry', css: '#1186ff', deep: '#10278f', glow: '#8fdfff' },
    { name: 'lemon', css: '#ffcb05', deep: '#cb5900', glow: '#fff697' },
    { name: 'lime', css: '#26ce53', deep: '#00623e', glow: '#bdff89' },
    { name: 'grape', css: '#a448ff', deep: '#500897', glow: '#e7aaff' },
    { name: 'pearl', css: '#fff6ff', deep: '#9475b2', glow: '#ffffff' },
  ];
  // Rainbow and mystery skins don't add match colours to the rules.
  const SPECTRUM = [COLORS[0], COLORS[2], COLORS[3], COLORS[1], COLORS[4]];
  const TOYS = [...COLORS,
    { css: '#fff3cf', deep: '#411058', glow: '#fff7a8' },
    { css: '#554678', deep: '#180c37', glow: '#b7afff' },
  ];

  function canvas(w, h) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return c;
  }

  // The soft edge can brush the next toy without changing the collision radius.
  // Paint once per colour and share across the title, boards and level previews.
  function pom({ css, deep }, index) {
    const c = canvas(192, 192), g = c.getContext('2d');
    g.translate(96, 96);
    let seed = 4829 + index;
    function random() {
      seed = seed * 16807 % 2147483647;
      return seed / 2147483647;
    }

    // Work from the outer tufts inward. Bend each strand independently and
    // alternate dark roots, fluffy yarn and a few straight foil streamers.
    const rainbow = index === COLORS.length;
    g.lineCap = 'round';
    g.fillStyle = deep;
    g.beginPath();
    g.arc(0, 0, 64, 0, 2 * Math.PI);
    g.fill();
    for (let ring = 6; ring >= 0; ring--) {
      for (let i = 0; i < 36 + ring * 23; i++) {
        const angle = i * 2.4 + random() * 0.18;
        // Wind different colours toward the centre like a pinwheel.
        const dye = rainbow ? SPECTRUM[Math.floor(((angle + 0.16 * ring) / (Math.PI * 2) % 1) * SPECTRUM.length)] : TOYS[index];
        const foil = random() < 0.12;
        const tip = ring * 10 + 11 + random() * 14 + (foil ? 7 : 0);
        const root = tip - random() * 16 - 11, curl = random() * 24 - 12;
        g.save();
        g.rotate(angle);
        const tone = random();
        g.strokeStyle = tone < 0.25 ? dye.deep : tone < 0.75 ? dye.css : dye.glow;
        g.lineWidth = 3 + random() * 5;
        g.beginPath();
        g.moveTo(root, curl);
        g.quadraticCurveTo(tip - 8, -curl * 0.45, tip, 0);
        g.stroke();
        g.strokeStyle = foil ? '#fff' : dye.css;
        g.lineWidth = foil ? 2.6 : 2;
        g.beginPath();
        g.moveTo(tip - (foil ? 12 : 6), curl * 0.35);
        g.lineTo(tip, 0);
        g.stroke();
        g.restore();
      }
    }
    g.globalCompositeOperation = 'source-atop';
    const shade = g.createRadialGradient(-17, -21, 3, 0, 0, 87);
    shade.addColorStop(0, css + (rainbow ? '50' : 'c0'));
    shade.addColorStop(0.6, css + (rainbow ? '00' : '70'));
    shade.addColorStop(1, deep + (rainbow ? '40' : 'b0'));
    g.fillStyle = shade;
    g.fillRect(-96, -96, 192, 192);
    g.globalCompositeOperation = 'source-over';
    return c;
  }

  // Keep the symbols upright as the yarn rolls beneath them.
  function applique({ deep }, index, contrast = false) {
    const c = canvas(192, 192), g = c.getContext('2d');
    g.translate(96, 96);
    const shapes = [
      'M0 33 C-59 -5 -23 -46 0 -21 C23 -46 59 -5 0 33Z', // heart
      'M0 -37 L31 0 L0 37 L-31 0Z', // diamond
      'M0 -23 A23 23 0 1 0 0 23 A23 23 0 1 0 0 -23Z', // ring
      'M-11 -30 H11 V-11 H30 V11 H11 V30 H-11 V11 H-30 V-11 H-11Z', // plus
      'M0 -37 L11 -12 L36 -10 L16 7 L22 33 L0 19 L-22 33 L-16 7 L-36 -10 L-11 -12Z', // star
      'M-28 -14 H28 M-28 14 H28', // twin bars
      'M12 -41 L-31 6 H-6 L-14 41 L31 -8 H6Z', // Zoomies
      'M-20 -18 C-20 -43 23 -43 23 -18 Q23 -7 10 -2 Q0 2 0 10 M0 31 v1', // mystery
    ];
    const shape = new Path2D(shapes[index]);
    const hollow = index === 2 || index === 5 || index === 7;
    g.lineJoin = g.lineCap = 'round';
    g.strokeStyle = contrast ? '#100d25' : deep;
    g.lineWidth = (hollow ? 26 : 12) + (contrast ? 5 : 0);
    g.stroke(shape);
    g.strokeStyle = g.fillStyle = contrast ? '#fff' : index === 5 ? '#ff8fc1' : '#fff9ed';
    g.lineWidth = hollow ? 14 : 3;
    if (!hollow) g.fill(shape);
    g.stroke(shape);
    return c;
  }

  function sparkle(size, color) {
    const c = canvas(size, size), g = c.getContext('2d'), h = size / 2;
    const q = g.createRadialGradient(h, h, 0, h, h, h);
    q.addColorStop(0, color);
    q.addColorStop(0.25, color + '66');
    q.addColorStop(1, color + '00');
    g.fillStyle = q;
    g.fillRect(0, 0, size, size);
    g.fillStyle = '#fff';
    g.translate(h, h);
    g.beginPath();
    for (let i = 0; i < 8; i++) {
      const rr = i % 2 ? h * 0.09 : h * 0.92, a = (i * Math.PI) / 4;
      g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
    }
    g.fill();
    return c;
  }

  // Bake the little curls once. A burst can scatter dozens in a single frame.
  function thread({ css, deep, glow }) {
    const c = canvas(48, 48), g = c.getContext('2d');
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(5, 26);
    g.bezierCurveTo(17, -11, 29, 58, 43, 19);
    for (const [width, color] of [[10, deep], [7, css], [3, glow]]) {
      g.lineWidth = width;
      g.strokeStyle = color;
      g.stroke();
    }
    return c;
  }

  let toys, symbols, boldSymbols, threads;
  class Orbs {
    // radius: on-canvas radius in real pixels
    constructor(radius) {
      const size = Math.max(16, Math.min(150, Math.ceil(radius * 2) + 2));
      toys = toys || TOYS.map(pom);
      symbols = symbols || TOYS.map((c, i) => applique(c, i));
      threads = threads || COLORS.map(thread);
      this.tufts = toys;
      this.threads = threads;
      this.sparks = TOYS.map((c) => sparkle(48, c.glow));
      this.gold = sparkle(48, '#ffe27a');
      const s = (this.shadow = canvas(size * 2, size * 2)), g = s.getContext('2d');
      const q = g.createRadialGradient(size, size, size * 0.2, size, size, size * 0.72);
      q.addColorStop(0, 'rgba(30,0,40,.55)');
      q.addColorStop(1, 'rgba(30,0,40,0)');
      g.fillStyle = q;
      g.fillRect(0, 0, size * 2, size * 2);
    }

    // roll: distance travelled in orb radii; a: direction of travel on screen
    draw(g, color, x, y, r, roll, a, time = 0, squeeze = 0, contrast = false, sparkle = true) {
      const d = r * 1.17;
      g.save();
      g.translate(x, y);
      g.save();
      if (squeeze) {
        // Compress the yarn along the track, keeping the sewn symbol legible.
        g.rotate(a);
        g.scale(1 - squeeze, 1 + squeeze * 0.65);
        g.rotate(roll);
      } else g.rotate(a + roll);
      g.drawImage(toys[color], -d, -d, d * 2, d * 2);
      g.restore();
      if (contrast) {
        boldSymbols ||= TOYS.map((c, i) => applique(c, i, true));
        g.beginPath();
        g.arc(0, 0, r * 0.94, 0, Math.PI * 2);
        g.lineWidth = r * 0.10;
        g.strokeStyle = '#180c37';
        g.stroke();
        const size = d * 1.26;
        g.drawImage(boldSymbols[color], -size, -size, size * 2, size * 2);
        g.restore();
        return;
      }
      g.drawImage(symbols[color], -d, -d, d * 2, d * 2);
      if (!sparkle) { g.restore(); return; }
      const glint = this.sparks[color];
      // Foil catches the light as different fibres cross the upper rim.
      const phase = time * 3 + color * 2 + a + roll;
      const pulse = Math.sin(phase), drift = Math.cos(phase) * r * 0.16;
      const big = r * (0.79 + 0.35 * pulse), small = r * (0.54 - 0.19 * pulse);
      g.drawImage(glint, -r * 0.51 - big / 2 + drift, -r * 0.54 - big / 2 - drift, big, big);
      g.drawImage(glint, r * 0.59 - small / 2, r * 0.39 - small / 2 + drift, small, small);
      g.restore();
    }

    drawShadow(g, x, y, r) {
      g.drawImage(this.shadow, x - r * 1.75, y - r * 1.55, r * 4, r * 4);
    }
  }

  Orbs.RAINBOW = COLORS.length;
  Orbs.MYSTERY = COLORS.length + 1;
  MZ.Orbs = Orbs;
  MZ.COLORS = COLORS;
  MZ.makeCanvas = canvas;
})(window);
