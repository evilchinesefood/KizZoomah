// Shiny candy orbs. Each one is shaded per pixel as a rolling sphere once, at
// the size the phone needs, then stamped from a sprite sheet every frame.
// Every colour also has its own pattern, so no orb is told apart by hue alone.
(function (root) {
  const MZ = (root.MZ = root.MZ || {});
  const FRAMES = 32; // covers half a turn; the patterns repeat after that

  // base, deep shade, pattern colour, spark colour for particles
  const COLORS = [
    { name: 'strawberry', base: [255, 38, 98], deep: [150, 0, 58], mark: [255, 214, 228], css: '#ff2662', glow: '#ff8fb2' },
    { name: 'blueberry', base: [22, 138, 255], deep: [4, 44, 160], mark: [176, 236, 255], css: '#168aff', glow: '#8fd4ff' },
    { name: 'lemon', base: [255, 205, 10], deep: [214, 112, 0], mark: [255, 250, 200], css: '#ffcd0a', glow: '#fff09a' },
    { name: 'lime', base: [46, 206, 66], deep: [0, 104, 44], mark: [220, 255, 160], css: '#2ece42', glow: '#b4ff9a' },
    { name: 'grape', base: [150, 58, 255], deep: [66, 8, 150], mark: [232, 200, 255], css: '#963aff', glow: '#d3a8ff' },
    { name: 'pearl', base: [250, 246, 255], deep: [176, 160, 206], mark: [255, 190, 224], css: '#f4ecff', glow: '#ffffff' },
  ];

  const smooth = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

  // How much of the pattern colour shows at longitude p, latitude y.
  const PATTERNS = [
    (p, y) => smooth(-0.15, 0.15, Math.sin(4 * p + 5.5 * y) - 0.35), // peppermint swirl
    (p, y) => smooth(0.1, 0.02, Math.abs(y - 0.26 * Math.sin(4 * p)) - 0.1), // wave
    (p, y) => { // polka dots
      const u = (((p * 6) / Math.PI) % 2 + 2) % 2 - 1;
      return smooth(0.5, 0.36, Math.hypot(u, y * 1.75)) + smooth(0.94, 0.985, Math.abs(y));
    },
    (p, y) => { // diamonds
      const u = Math.abs(((((p * 4) / Math.PI) % 2) + 2) % 2 - 1);
      return smooth(0.56, 0.44, u * 0.8 + Math.abs(y) * 0.95);
    },
    (p, y) => { // star
      const u = (((p * 2) / Math.PI + 0.5) % 1 + 1) % 1 - 0.5;
      const ax = u * 2.6, r = Math.hypot(ax, y), t = Math.atan2(ax, y);
      return smooth(0.06, -0.04, r - (0.4 + 0.2 * Math.cos(5 * t)));
    },
    (p, y) => smooth(0.1, 0.02, Math.abs(Math.abs(y) - 0.42) - 0.09), // twin rings
  ];

  function hue(h) {
    const f = (n) => { const k = (n + h * 6) % 6; return 1 - Math.max(0, Math.min(1, Math.min(k, 4 - k))); };
    return [255 * (0.62 + 0.38 * f(5)), 255 * (0.62 + 0.38 * f(3)), 255 * (0.62 + 0.38 * f(1))];
  }

  function canvas(w, h) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return c;
  }

  // One sheet per colour: rolling pattern only, with lighting added on top.
  function sheet(ci, size) {
    const cols = 8, c = canvas(size * cols, size * (FRAMES / cols));
    const g = c.getContext('2d');
    const { base, deep, mark } = COLORS[ci], pattern = PATTERNS[ci];
    const r = size / 2 - 1;
    for (let f = 0; f < FRAMES; f++) {
      const turn = (f / FRAMES) * Math.PI;
      const cs = Math.cos(turn), sn = Math.sin(turn);
      const img = g.createImageData(size, size), px = img.data;
      for (let j = 0; j < size; j++) {
        for (let i = 0; i < size; i++) {
          const x = (i + 0.5 - size / 2) / r, y = (j + 0.5 - size / 2) / r;
          const rr = Math.hypot(x, y);
          if (rr > 1 + 1 / r) continue;
          const z = Math.sqrt(Math.max(0, 1 - x * x - y * y));
          const ox = x * cs - z * sn, oz = x * sn + z * cs;
          const p = Math.atan2(ox, oz);
          const m = Math.max(0, Math.min(1, pattern(p, y))) * 0.86;
          const edge = smooth(0.35, 1, rr); // glassy: richer toward the rim
          const at = (j * size + i) * 4;
          const tint = ci === 5 ? hue((((p / Math.PI) + y * 0.35) % 1 + 1) % 1) : mark;
          for (let k = 0; k < 3; k++) {
            const body = base[k] + (deep[k] - base[k]) * edge * 0.8;
            const ink = tint[k] + (deep[k] - tint[k]) * edge * 0.45;
            px[at + k] = body + (ink - body) * m;
          }
          px[at + 3] = 255 * Math.max(0, Math.min(1, (1 - rr) * r + 0.5));
        }
      }
      g.putImageData(img, (f % cols) * size, Math.floor(f / cols) * size);
    }
    return c;
  }

  // Fixed lighting: shade low right, bounce light, and crisp window highlights.
  function gloss(size) {
    const c = canvas(size, size), g = c.getContext('2d');
    const r = size / 2 - 1;
    g.translate(size / 2, size / 2);
    g.beginPath();
    g.arc(0, 0, r + 0.3, 0, 7);
    g.clip();

    let q = g.createRadialGradient(-r * 0.3, -r * 0.38, r * 0.2, -r * 0.08, -r * 0.1, r * 1.16);
    q.addColorStop(0, 'rgba(40,0,50,0)');
    q.addColorStop(0.62, 'rgba(40,0,50,.05)');
    q.addColorStop(1, 'rgba(40,0,50,.62)');
    g.fillStyle = q;
    g.fillRect(-r - 2, -r - 2, size + 4, size + 4);

    q = g.createRadialGradient(r * 0.34, r * 0.5, 0, r * 0.34, r * 0.5, r * 0.62); // light through glass
    q.addColorStop(0, 'rgba(255,255,255,.5)');
    q.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = q;
    g.fillRect(-r, -r, 2 * r, 2 * r);

    g.lineWidth = r * 0.09; // bright rim
    g.strokeStyle = 'rgba(255,255,255,.55)';
    g.beginPath();
    g.arc(0, 0, r * 0.9, 0.25, 1.45);
    g.stroke();

    q = g.createLinearGradient(0, -r * 0.9, 0, -r * 0.05); // big soft window
    q.addColorStop(0, 'rgba(255,255,255,.98)');
    q.addColorStop(1, 'rgba(255,255,255,.08)');
    g.fillStyle = q;
    g.save();
    g.rotate(-0.5);
    g.beginPath();
    g.ellipse(0, -r * 0.53, r * 0.56, r * 0.32, 0, 0, 7);
    g.fill();
    g.restore();

    g.fillStyle = '#fff'; // hot spots
    g.beginPath();
    g.ellipse(-r * 0.42, -r * 0.5, r * 0.15, r * 0.1, -0.7, 0, 7);
    g.fill();
    g.beginPath();
    g.arc(r * 0.5, r * 0.56, r * 0.06, 0, 7);
    g.fill();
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

  class Orbs {
    // radius: on-canvas radius in real pixels
    constructor(radius) {
      const size = Math.max(16, Math.min(150, Math.ceil(radius * 2) + 2));
      this.size = size;
      this.sheets = COLORS.map((_, i) => sheet(i, size));
      this.gloss = gloss(size);
      this.sparks = COLORS.map((c) => sparkle(48, c.glow));
      this.gold = sparkle(48, '#ffe27a');
      const s = (this.shadow = canvas(size * 2, size * 2)), g = s.getContext('2d');
      const q = g.createRadialGradient(size, size, size * 0.2, size, size, size * 0.72);
      q.addColorStop(0, 'rgba(30,0,40,.55)');
      q.addColorStop(1, 'rgba(30,0,40,0)');
      g.fillStyle = q;
      g.fillRect(0, 0, size * 2, size * 2);
    }

    // roll: distance travelled in orb radii; a: direction of travel on screen
    draw(g, color, x, y, r, roll, a) {
      const s = this.size;
      let f = Math.floor((((roll / Math.PI) % 1) + 1) % 1 * FRAMES) % FRAMES;
      const c = Math.cos(a), q = Math.sin(a);
      g.save();
      g.translate(x, y);
      g.save();
      g.transform(c, q, -q, c, 0, 0);
      g.drawImage(this.sheets[color], (f % 8) * s, Math.floor(f / 8) * s, s, s, -r, -r, 2 * r, 2 * r);
      g.restore();
      g.drawImage(this.gloss, -r, -r, 2 * r, 2 * r);
      g.restore();
    }

    drawShadow(g, x, y, r) {
      g.drawImage(this.shadow, x - r * 1.75, y - r * 1.55, r * 4, r * 4);
    }
  }

  MZ.Orbs = Orbs;
  MZ.COLORS = COLORS;
  MZ.makeCanvas = canvas;
})(window);
