// Kizzy the cat, drawn entirely in code. Units are world units, centred on her.
(function (root) {
  const MZ = (root.MZ = root.MZ || {});

  const COAT = { dark: '#17131f', mid: '#2c2538', light: '#564a6b', edge: '#8d7fa8' };
  const EYES = { rim: '#5d7a12', main: '#b8d92b', glow: '#f3ff9a' };
  const NOSE = '#f58bab';
  const EAR = '#c9698d';
  const COLLARS = [
    ['#ff3f86'], ['#35e9bd'], ['#b68bff'], ['#ff8a39', '#ffe764', '#ff8a39'],
    ['#ff568e', '#ffe261', '#4af4c5', '#6aaeff', '#dc85ff'],
  ];

  function bead(g, x, y, r, color) {
    g.fillStyle = color;
    g.beginPath();
    g.arc(x, y, r, 0, 7);
    g.fill();
  }

  function star(g, x, y, r) {
    g.fillStyle = '#ffed83';
    g.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = i * Math.PI / 5, d = i % 2 ? r * 0.48 : r;
      g.lineTo(x + Math.sin(a) * d, y - Math.cos(a) * d);
    }
    g.fill();
  }

  function accessory(g, id, sway, look) {
    if (!id) return;
    g.save();
    g.lineJoin = 'round';
    g.lineWidth = 3;
    if (id === 1) { // satin bow on the left ear
      g.translate(-41, -49);
      g.rotate(-0.43 + sway);
      for (const s of [-1, 1]) {
        g.save();
        g.scale(s, 1);
        g.fillStyle = '#ff478a';
        g.strokeStyle = '#89174e';
        g.beginPath();
        g.moveTo(2, 0);
        g.bezierCurveTo(24, -25, 28, -13, 24, 6);
        g.quadraticCurveTo(22, 19, 2, 0);
        g.fill();
        g.stroke();
        g.strokeStyle = '#ffbad5';
        g.beginPath();
        g.moveTo(10, 0);
        g.lineTo(17, -4);
        g.stroke();
        g.restore();
      }
      bead(g, 0, 0, 8, '#a90c50');
      bead(g, 0, -1, 6, '#ff92bd');
      bead(g, -2, -3, 2, '#fff');
    } else if (id === 2) { // daisy
      g.translate(43, -52);
      g.rotate(sway);
      for (let i = 0; i < 8; i++) {
        g.rotate(Math.PI / 4);
        g.fillStyle = '#fffce8';
        g.strokeStyle = '#ca96be';
        g.lineWidth = 1.6;
        g.beginPath();
        g.ellipse(0, -13, 6, 10, 0, 0, 7);
        g.fill();
        g.stroke();
      }
      bead(g, 0, 0, 10, '#ed8218');
      bead(g, 0, -1, 8, '#ffd541');
      bead(g, -3, -4, 3, '#fffed2');
    } else if (id === 3) { // jewelled crown
      g.translate(-10 * Math.cos(look), -53);
      g.rotate(-0.13 + sway);
      g.fillStyle = '#ffce37';
      g.strokeStyle = '#ad5325';
      g.beginPath();
      g.moveTo(-21, 6);
      g.lineTo(-28, -22);
      g.lineTo(-11, -12);
      g.lineTo(0, -32);
      g.lineTo(11, -12);
      g.lineTo(28, -22);
      g.lineTo(21, 6);
      g.quadraticCurveTo(0, 10, -21, 6);
      g.fill();
      g.stroke();
      for (const s of [-1, 0, 1]) bead(g, 28 * s, s ? -22 : -32, 4.6, '#fff193');
      bead(g, 0, -4, 7, '#fff6b1');
      bead(g, 0, -4, 5, '#fd3376');
      bead(g, -1, -6, 1.6, '#fff');
    } else if (id === 4) { // floppy witch hat
      g.translate(-16 * Math.cos(look), -54);
      g.rotate(0.2 + sway);
      g.fillStyle = '#6333ae';
      g.strokeStyle = '#341a5a';
      g.beginPath();
      g.moveTo(-28, 0);
      g.bezierCurveTo(-19, -34, -7, -62, 26, -41);
      g.quadraticCurveTo(8, -42, 28, 0);
      g.fill();
      g.stroke();
      g.fillStyle = '#ff73ba';
      g.fillRect(-23, -12, 46, 9);
      g.fillStyle = '#975ee8';
      g.beginPath();
      g.ellipse(0, 0, 42, 8, 0, 0, 7);
      g.fill();
      g.stroke();
      star(g, -3, -29, 10);
      star(g, 24, -38, 6);
      star(g, 9, -8, 7);
    }
    g.restore();
  }

  function collar(g, o) {
    const colors = COLLARS[o.collar] || COLLARS[0];
    let band = colors[0];
    if (colors.length > 1) {
      band = g.createLinearGradient(-40, 0, 40, 0);
      colors.forEach((color, i) => band.addColorStop(i / (colors.length - 1), color));
    }
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(-37, 42);
    g.quadraticCurveTo(0, 63, 37, 42);
    g.strokeStyle = '#55243e';
    g.lineWidth = 16;
    g.stroke();
    g.strokeStyle = band;
    g.lineWidth = 12;
    g.stroke();
    for (const s of [-1, 1]) {
      if (o.collar === 2) star(g, s * 29, 46, 6);
      else bead(g, s * 29, 46, 3.2, '#fff6de');
    }
    if (o.next != null) {
      bead(g, 0, 60, 21, '#ffd54a');
      o.orb(o.next, 0, 60, 17.5);
    } else {
      bead(g, 0, 59, 12, '#c27529');
      bead(g, 0, 57, 10, '#ffba32');
      star(g, 0, 57, 8);
    }
  }

  function ear(g, side, twitch) {
    g.save();
    g.scale(side, 1);
    g.translate(34, -44);
    g.rotate(0.16 + twitch);
    const q = g.createLinearGradient(-20, -30, 20, 20);
    q.addColorStop(0, COAT.light);
    q.addColorStop(1, COAT.dark);
    g.fillStyle = q;
    g.beginPath();
    g.moveTo(-26, 16);
    g.quadraticCurveTo(-16, -34, 6, -46);
    g.quadraticCurveTo(13, -48, 16, -40);
    g.quadraticCurveTo(28, -8, 25, 26);
    g.closePath();
    g.fill();
    g.fillStyle = EAR;
    g.beginPath();
    g.moveTo(-12, 8);
    g.quadraticCurveTo(-6, -22, 7, -32);
    g.quadraticCurveTo(17, -8, 15, 14);
    g.closePath();
    g.fill();
    g.restore();
  }

  function eye(g, side, o) {
    const w = 17, h = 18 * o.open;
    g.save();
    g.translate(side * 25, -6);
    if (o.mood === 'happy' || o.mood === 'lost' || h < 3) {
      g.strokeStyle = EYES.main;
      g.lineWidth = 5;
      g.lineCap = 'round';
      g.beginPath();
      if (o.mood === 'happy') g.arc(0, 7, 13, Math.PI * 1.15, Math.PI * 1.85);
      else { g.moveTo(-13, 2); g.quadraticCurveTo(0, o.mood === 'lost' ? 15 : 8, 13, 2); }
      g.stroke();
      if (o.mood === 'lost') {
        bead(g, 11 * side, 15, 5, '#89deff');
        bead(g, 11 * side - 1.5, 13, 1.7, '#fff');
      }
      g.restore();
      return;
    }
    g.beginPath();
    g.ellipse(0, 0, w, h, side * 0.12, 0, 7);
    g.save();
    g.clip();
    const q = g.createRadialGradient(0, 6, 2, 0, 0, 20);
    q.addColorStop(0, EYES.glow);
    q.addColorStop(0.55, EYES.main);
    q.addColorStop(1, EYES.rim);
    g.fillStyle = q;
    g.fillRect(-22, -22, 44, 44);
    const gaze = o.zoom ? 3 : o.aiming ? 7 : 5.5;
    const lx = Math.cos(o.look) * gaze, ly = Math.sin(o.look) * gaze;
    g.fillStyle = '#0b0810';
    g.beginPath();
    g.ellipse(lx, ly, o.zoom ? 13 : o.mood === 'scared' ? 4.5 : o.aiming ? 6 : 8.5, o.mood === 'scared' ? 8 : 13, 0, 0, 7);
    g.fill();
    g.fillStyle = 'rgba(11,8,16,.28)';
    g.fillRect(-22, -22, 44, 11);
    if (o.zoom) star(g, lx, ly, 11);
    bead(g, lx - 5, ly - 6, 4.6, '#fff');
    bead(g, lx + 4, ly + 5, 2.2, '#fff');
    g.restore();
    g.strokeStyle = COAT.dark;
    g.lineWidth = 2.5;
    g.beginPath();
    g.ellipse(0, 0, w, h, side * 0.12, 0, 7);
    g.stroke();
    g.restore();
  }

  // Clip the stripes to the head while her cheeks puff up.
  function markings(g) {
    g.save();
    g.clip();
    g.fillStyle = COAT.dark;
    g.beginPath();
    g.moveTo(-7, -58);
    g.quadraticCurveTo(-5, -32, 0, -23);
    g.quadraticCurveTo(6, -35, 7, -58);
    g.fill();
    for (const side of [-1, 1]) {
      g.save();
      g.scale(side, 1);
      g.beginPath();
      g.moveTo(16, -57);
      g.quadraticCurveTo(11, -44, 12, -31);
      g.quadraticCurveTo(19, -44, 30, -51);
      g.fill();
      g.fillStyle = '#867697';
      g.globalAlpha = 0.76;
      g.beginPath();
      g.moveTo(66, -13);
      g.quadraticCurveTo(49, -2, 41, 8);
      g.quadraticCurveTo(57, 2, 68, 2);
      g.moveTo(74, 9);
      g.quadraticCurveTo(55, 9, 38, 17);
      g.quadraticCurveTo(53, 16, 64, 20);
      g.fill();
      g.restore();
    }
    g.restore();
  }

  function face(g, o) {
    const puff = o.mood === 'scared' ? 1.05 : 1;
    const earTilt = o.mood === 'lost' ? 0.85 : o.mood === 'scared' ? 0.4 : o.aiming ? -0.14 : 0;
    ear(g, -1, earTilt + o.twitch);
    ear(g, 1, earTilt - o.twitch * 0.7);

    const q = g.createRadialGradient(-20, -34, 4, 0, -4, 78);
    q.addColorStop(0, COAT.light);
    q.addColorStop(0.45, COAT.mid);
    q.addColorStop(1, COAT.dark);
    g.fillStyle = q;
    g.beginPath(); // head with fluffy cheeks
    g.moveTo(0, -54 * puff);
    g.bezierCurveTo(40, -56 * puff, 62, -30, 62 * puff, 2);
    g.lineTo(72 * puff, 12);
    g.lineTo(60, 18);
    g.lineTo(64 * puff, 30);
    g.lineTo(50, 30);
    g.bezierCurveTo(36, 48, 16, 52, 0, 52);
    g.bezierCurveTo(-16, 52, -36, 48, -50, 30);
    g.lineTo(-64 * puff, 30);
    g.lineTo(-60, 18);
    g.lineTo(-72 * puff, 12);
    g.lineTo(-62 * puff, 2);
    g.bezierCurveTo(-62, -30, -40, -56 * puff, 0, -54 * puff);
    g.fill();
    markings(g);
    g.strokeStyle = COAT.edge; // light catching the top of her head
    g.globalAlpha = 0.3;
    g.lineWidth = 2.5;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(-54, -18);
    g.bezierCurveTo(-46, -42, -24, -52, 4, -52);
    g.stroke();
    g.globalAlpha = 1;

    eye(g, -1, o);
    eye(g, 1, o);

    g.fillStyle = '#b8a7be'; // pale chin and whisker pads
    g.beginPath();
    g.ellipse(0, 35, 17, 10, 0, 0, 7);
    g.fill();
    for (const side of [-1, 1]) {
      g.fillStyle = '#e2d5da';
      g.beginPath();
      g.ellipse(side * 10, 25, 16, 12, -side * 0.1, 0, 7);
      g.fill();
      g.fillStyle = '#846b81';
      g.beginPath();
      g.arc(side * 15, 21, 1.4, 0, 7);
      g.moveTo(side * 20, 25);
      g.arc(side * 20, 25, 1.4, 0, 7);
      g.fill();
    }

    if (o.mouth > 0.05) {
      g.fillStyle = '#5b1030';
      g.beginPath();
      g.ellipse(0, 33, 9 + 3 * o.mouth, 13 * o.mouth, 0, 0, 7);
      g.fill();
      g.fillStyle = '#ff7f9f';
      g.beginPath();
      g.ellipse(0, 33 + 6 * o.mouth, 7, 6 * o.mouth, 0, 0, 7);
      g.fill();
    } else {
      g.strokeStyle = '#0b0810';
      g.lineWidth = 2.6;
      g.beginPath();
      if (o.mood === 'lost' || o.mood === 'scared') {
        g.moveTo(-9, 35);
        g.quadraticCurveTo(0, 24, 9, 35);
      } else {
        g.moveTo(-12, 27);
        g.quadraticCurveTo(-7, 35, 0, 26);
        g.quadraticCurveTo(7, 35, 12, 27);
      }
      g.stroke();
    }
    g.fillStyle = NOSE;
    g.beginPath();
    g.moveTo(-8, 14);
    g.quadraticCurveTo(0, 10, 8, 14);
    g.quadraticCurveTo(5, 23, 0, 24);
    g.quadraticCurveTo(-5, 23, -8, 14);
    g.fill();
    g.fillStyle = 'rgba(255,255,255,.7)';
    g.beginPath();
    g.ellipse(-2.5, 15, 2.6, 1.5, 0, 0, 7);
    g.fill();

    g.strokeStyle = 'rgba(255,255,255,.75)'; // whiskers
    g.lineWidth = 1.8;
    for (const s of [-1, 1]) {
      for (let i = 0; i < 3; i++) {
        g.beginPath();
        g.moveTo(s * 24, 22 + i * 5);
        g.quadraticCurveTo(s * 52, 14 + i * 9, s * 80, 12 + i * 14 + o.twitch * 20);
        g.stroke();
      }
    }
    accessory(g, o.accessory, o.twitch * 0.5, o.look);
  }

  function cushion(g, spin) {
    g.save(); // frosted donut
    g.fillStyle = 'rgba(40,0,50,.28)';
    g.beginPath();
    g.ellipse(8, 14, 104, 100, 0, 0, 7);
    g.fill();
    g.fillStyle = '#e0a052';
    g.beginPath();
    g.arc(0, 4, 100, 0, 7);
    g.fill();
    g.fillStyle = '#f7c987';
    g.beginPath();
    g.arc(0, 0, 100, 0, 7);
    g.fill();
    g.rotate(spin);
    const q = g.createLinearGradient(-60, -80, 60, 80);
    q.addColorStop(0, '#fff');
    q.addColorStop(1, '#ffe0ef');
    g.fillStyle = q;
    g.beginPath(); // icing with a wavy edge
    for (let i = 0; i <= 72; i++) {
      const a = (i / 72) * Math.PI * 2, r = 88 + 5 * Math.sin(a * 9);
      g.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    g.fill();
    const bits = ['#ff3f86', '#28b4ff', '#ffc21a', '#3ecb52', '#9a4dff'];
    g.lineCap = 'round';
    g.lineWidth = 6;
    for (let i = 0; i < 20; i++) {
      const a = i * 2.4, r = 70 + ((i * 37) % 14), t = i * 1.7;
      g.strokeStyle = bits[i % 5];
      g.beginPath();
      g.moveTo(Math.cos(a) * r - Math.cos(t) * 5, Math.sin(a) * r - Math.sin(t) * 5);
      g.lineTo(Math.cos(a) * r + Math.cos(t) * 5, Math.sin(a) * r + Math.sin(t) * 5);
      g.stroke();
    }
    g.restore();
  }

  function tail(g, t, side, o) {
    g.save();
    g.scale(side, 1);
    const excited = o.zoom || o.mood === 'happy';
    const w = o.mood === 'lost' ? 40 : Math.sin(t * (excited ? 9 : o.aiming ? 5 : 1.8)) * (excited ? 30 : 14);
    const tip = o.mood === 'lost' ? 35 : -26 + w * 0.7;
    for (const [width, color] of [[24, COAT.dark], [15, COAT.mid], [5, COAT.light]]) {
      g.strokeStyle = color;
      g.lineWidth = width;
      g.lineCap = 'round';
      g.beginPath();
      g.moveTo(34, 56);
      g.bezierCurveTo(96, 76, 122, 20 + w, 92 - w * 0.34, tip);
      g.stroke();
    }
    g.restore();
  }

  function paws(g, angle, push) {
    g.save();
    g.rotate(angle);
    for (const s of [-1, 1]) {
      g.strokeStyle = COAT.dark;
      g.lineWidth = 23;
      g.lineCap = 'round';
      g.beginPath();
      g.moveTo(46, s * 26);
      g.lineTo(82 + push * 12, s * 31);
      g.stroke();
      g.fillStyle = COAT.mid;
      g.beginPath();
      g.ellipse(86 + push * 12, s * 31, 16, 13, 0, 0, 7);
      g.fill();
      g.strokeStyle = COAT.light;
      g.lineWidth = 2.4;
      for (const k of [-4, 4]) {
        g.beginPath();
        g.moveTo(93 + push * 12, s * 31 + k);
        g.lineTo(99 + push * 12, s * 31 + k);
        g.stroke();
      }
    }
    g.restore();
  }

  MZ.drawCollar = collar;
  MZ.drawAccessory = accessory;

  // o: {angle, t, mood, mouth, push, orb(color, x, y, r), cur, next, bare, floor,
  //     collar, accessory, aiming, zoom, calm}
  // floor: no donut under her. bare: only her face.
  MZ.drawKizzy = function (g, o) {
    const t = o.calm ? 1 : o.t;
    const push = o.calm ? 0 : o.push || 0;
    const dx = Math.cos(o.angle), dy = Math.sin(o.angle);
    const blink = !o.aiming && !o.zoom && (t % 4.3 < 0.13 || t % 9.7 < 0.13);
    const mood = o.mood || 'calm';
    const happy = mood === 'happy', lost = mood === 'lost';
    const bounce = o.calm ? 0 : happy ? Math.abs(Math.sin(t * 8)) * 6 : o.zoom ? Math.sin(t * 13) * 3 : 0;
    const flick = t % 6 < 0.25 ? Math.sin((t % 6) * Math.PI * 8) * 0.19 : 0;
    const state = {
      look: o.angle,
      mood, zoom: o.zoom, aiming: o.aiming, accessory: o.accessory,
      open: blink ? 0 : mood === 'scared' || o.zoom ? 1.08 : o.aiming ? 0.87 : 1,
      twitch: flick + push * 0.28 + bounce * 0.03,
      mouth: lost ? 0 : Math.max(o.mouth || 0, happy ? 0.55 + bounce * 0.05 : o.zoom ? 0.75 : 0),
    };
    if (!o.bare && !o.portrait) {
      if (!o.floor) cushion(g, o.angle);
      tail(g, t, dx > 0 ? -1 : 1, o);
      paws(g, o.angle, push);
    }
    g.save();
    const breathe = 1 + Math.sin(t * 2.2) * 0.018;
    const lean = (o.aiming ? 9 : 7) - 9 * push;
    g.translate(dx * lean, dy * lean - 4 - bounce + (lost ? 5 : 0));
    g.rotate(dx * (o.aiming ? 0.11 : 0.045) + (lost ? -0.13 : 0));
    g.scale(0.92 + push * 0.05, breathe * 0.92 - push * 0.06);
    face(g, state);
    g.restore();
    if (o.bare) return;
    collar(g, o);
    // The toy stays above ears and headwear, including when aiming straight up.
    if (o.cur != null) {
      const hold = MZ.HOLD / 1.2;
      o.orb(o.cur, dx * hold, dy * hold, MZ.R / 1.2);
    }
  };
})(window);
