// Kizzy the cat, drawn entirely in code. Units are world units, centred on her.
(function (root) {
  const MZ = (root.MZ = root.MZ || {});

  const COAT = { dark: '#17131f', mid: '#2c2538', light: '#564a6b', edge: '#8d7fa8' };
  const EYES = { rim: '#5d7a12', main: '#b8d92b', glow: '#f3ff9a' };
  const NOSE = '#f58bab';
  const EAR = '#c9698d';
  const COLLAR = '#ff3f86';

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
    if (o.mood === 'happy' || h < 3) {
      g.strokeStyle = EYES.main;
      g.lineWidth = 5;
      g.lineCap = 'round';
      g.beginPath();
      if (o.mood === 'happy') g.arc(0, 7, 13, Math.PI * 1.15, Math.PI * 1.85);
      else { g.moveTo(-13, 2); g.quadraticCurveTo(0, 8, 13, 2); }
      g.stroke();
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
    const lx = Math.cos(o.look) * 5.5, ly = Math.sin(o.look) * 5.5;
    g.fillStyle = '#0b0810';
    g.beginPath();
    g.ellipse(lx, ly, o.mood === 'scared' ? 4.5 : 8.5, o.mood === 'scared' ? 8 : 13, 0, 0, 7);
    g.fill();
    g.fillStyle = 'rgba(11,8,16,.28)';
    g.fillRect(-22, -22, 44, 11);
    g.restore();
    g.fillStyle = '#fff';
    g.beginPath();
    g.arc(lx - 5, ly - 6, 4.6, 0, 7);
    g.arc(lx + 4, ly + 5, 2.2, 0, 7);
    g.fill();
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
    ear(g, -1, o.twitch);
    ear(g, 1, 0);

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
      g.moveTo(-12, 27);
      g.quadraticCurveTo(-7, 35, 0, 26);
      g.quadraticCurveTo(7, 35, 12, 27);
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

  function tail(g, t, side) {
    g.save();
    g.scale(side, 1);
    const w = Math.sin(t * 1.8) * 14;
    for (const [width, color] of [[24, COAT.dark], [15, COAT.mid], [5, COAT.light]]) {
      g.strokeStyle = color;
      g.lineWidth = width;
      g.lineCap = 'round';
      g.beginPath();
      g.moveTo(34, 56);
      g.bezierCurveTo(96, 76, 122, 20 + w, 92, -26 + w * 0.6);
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

  // o: {angle, t, mood, mouth, push, orb(color, x, y, r), cur, next, bare, floor}
  // floor: no donut under her. bare: only her face.
  MZ.drawKizzy = function (g, o) {
    const t = o.t;
    const blink = t % 4.3 < 0.13 || t % 9.7 < 0.13;
    const state = {
      look: o.angle,
      mood: o.mood || 'calm',
      open: blink ? 0 : o.mood === 'scared' ? 1.08 : 1,
      twitch: t % 6 < 0.25 ? Math.sin(t * 40) * 0.14 : 0,
      mouth: o.mouth || 0,
    };
    if (!o.bare) {
      if (!o.floor) cushion(g, o.angle);
      tail(g, t, Math.cos(o.angle) > 0 ? -1 : 1);
      paws(g, o.angle, o.push || 0);
    }
    if (o.cur != null) {
      const hold = MZ.HOLD / 1.2; // she is drawn at 1.2 scale on the board
      o.orb(o.cur, Math.cos(o.angle) * hold, Math.sin(o.angle) * hold, MZ.R / 1.2);
    }
    g.save();
    const breathe = 1 + Math.sin(t * 2.2) * 0.012;
    g.translate(Math.cos(o.angle) * 7, Math.sin(o.angle) * 7 - 4);
    g.scale(breathe * 0.92, breathe * 0.92);
    face(g, state);
    g.restore();
    if (o.bare) return;
    g.strokeStyle = COLLAR; // collar, with the next orb as her bell
    g.lineWidth = 9;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(-30, 45);
    g.quadraticCurveTo(0, 58, 30, 45);
    g.stroke();
    if (o.next != null) {
      g.fillStyle = '#ffd54a';
      g.beginPath();
      g.arc(0, 61, 21, 0, 7);
      g.fill();
      o.orb(o.next, 0, 61, 17.5);
    }
  };
})(window);
