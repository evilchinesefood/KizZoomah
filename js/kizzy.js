// Kizzy the Snowshoe. Painted coat layers with animated eyes, paws and tail. Units are world units, centred on her.
(function (root) {
  const MZ = (root.MZ = root.MZ || {});

  const COAT = { dark: '#200f11', mid: '#42201c', light: '#734032' };
  const faceArt = document.getElementById('kizzy-face');
  const bodyArt = document.getElementById('kizzy-body');
  const COLLARS = [
    ['#ff3f86'], ['#35e9bd'], ['#b68bff'], ['#ff8a39', '#ffe764', '#ff8a39'],
    ['#ff568e', '#ffe261', '#4af4c5', '#6aaeff', '#dc85ff'],
    ['#20329d', '#3486ff', '#1f36b7'], ['#007959', '#11c080', '#00614f'],
    ['#e83243'], ['#fff6ed'], ['#2c2367', '#9856d9', '#2e448d'],
    ['#d0b8dd'], ['#e6a450'], ['#a25017', '#ffc136', '#bd6617'],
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

  function oval(g, x, y, w, h, color, outline) {
    g.beginPath();
    g.ellipse(x, y, w, h, 0, 0, Math.PI * 2);
    paint(g, color, outline);
  }

  function paint(g, color, outline) {
    if (color) { g.fillStyle = color; g.fill(); }
    if (outline) { g.strokeStyle = outline; g.stroke(); }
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
    } else if (id === 5) { // Santa's stocking cap
      g.translate(0, -52);
      g.rotate(0.18 + sway);
      g.beginPath();
      g.moveTo(-33, 0);
      g.bezierCurveTo(-26, -54, 18, -58, 41, -17);
      g.quadraticCurveTo(21, -29, 32, 0);
      paint(g, '#e71d47', '#94173f');
      g.beginPath();
      g.moveTo(-21, -18);
      g.quadraticCurveTo(-11, -39, 8, -36);
      paint(g, null, '#ff8595');
      for (let i = -3; i <= 3; i++) bead(g, i * 10, i * i * 0.5 - 1, 9, '#fff8f5');
      bead(g, 41, -16, 10, '#feecf1');
      bead(g, 39, -18, 7, '#fff');
    } else if (id === 6) { // silver filigree tiara
      g.translate(-6 * Math.cos(look), -48);
      g.rotate(sway);
      g.lineWidth = 4;
      for (const side of [-1, 1]) {
        g.save();
        g.scale(side, 1);
        g.beginPath();
        g.moveTo(0, 0);
        g.quadraticCurveTo(14, -18, 0, -34);
        g.bezierCurveTo(22, -25, 17, -2, 23, -21);
        g.quadraticCurveTo(35, -10, 28, 0);
        paint(g, '#b26bf2', '#fff1fc');
        bead(g, 23, -20, 6, '#ffdaef');
        bead(g, 23, -20, 3.6, '#4fdeeb');
        g.restore();
      }
      oval(g, 0, 0, 34, 4, '#ffeeff', '#c5a9f4');
      oval(g, 0, -13, 8, 12, '#ff4ba4', '#fff');
      star(g, 0, -34, 8);
    } else if (id === 7) { // bunny ears
      g.translate(0, -48);
      for (const side of [-1, 1]) {
        g.save();
        g.scale(side, 1);
        g.translate(10, 0);
        g.rotate(0.18 + side * (sway + 0.08));
        oval(g, 0, -26, 12, 31, '#fff8ed', '#d092ae');
        oval(g, 0, -28, 6, 21, '#ff8bb6');
        g.restore();
      }
      oval(g, 0, 1, 31, 6, '#ffb7cf', '#ffe9e9');
    } else if (id === 8) { // heart-shaped shades
      g.translate(0, -6);
      g.rotate(sway * 0.08);
      g.fillStyle = '#fd648f';
      g.fillRect(-49, -9, 98, 5);
      const tint = g.createLinearGradient(0, -20, 0, 17);
      tint.addColorStop(0, '#301244e0');
      tint.addColorStop(1, '#e258b388');
      for (const side of [-1, 1]) {
        g.save();
        g.translate(side * 25, 0);
        g.beginPath();
        g.moveTo(0, 21);
        g.bezierCurveTo(-41, -9, -17, -29, 0, -14);
        g.bezierCurveTo(17, -29, 41, -9, 0, 21);
        paint(g, tint, '#ff77ae');
        g.beginPath();
        g.moveTo(-14, -5);
        g.quadraticCurveTo(-13, -13, -6, -11);
        paint(g, null, '#fff8ec');
        g.restore();
      }
    } else if (id === 9) { // pirate hat and fish bones
      g.translate(0, -49);
      g.rotate(-0.1 + sway);
      g.beginPath();
      g.moveTo(-40, 4);
      g.lineTo(-48, -22);
      g.bezierCurveTo(-19, -13, -31, -42, 0, -42);
      g.bezierCurveTo(31, -42, 19, -13, 48, -22);
      g.lineTo(40, 4);
      g.quadraticCurveTo(0, -3, -40, 4);
      paint(g, '#282039', '#ffcb54');
      g.fillStyle = '#ff4a65';
      g.fillRect(-35, -3, 70, 5);
      g.beginPath();
      g.moveTo(-15, -20);
      g.lineTo(12, -20);
      g.lineTo(19, -27);
      g.lineTo(19, -13);
      g.lineTo(12, -20);
      for (const x of [-2, 5]) { g.moveTo(x + 3, -27); g.lineTo(x, -20); g.lineTo(x + 3, -13); }
      paint(g, '#fff', '#fff');
      bead(g, -12, -20, 8, '#fff');
      bead(g, -14, -21, 2, '#261836');
    } else if (id === 10) { // butterfly
      g.translate(39, -51);
      g.rotate(0.4 + sway);
      g.scale(1 - Math.abs(sway), 1);
      for (const side of [-1, 1]) {
        g.save();
        g.scale(side, 1);
        oval(g, 11, 8, 10, 10, '#a799fd', '#502790');
        g.rotate(0.55);
        oval(g, 9, -15, 11, 17, '#4bf3e1', '#20569c');
        bead(g, 9, -19, 5, '#078cce');
        bead(g, 9, -20, 2, '#fff');
        g.restore();
      }
      oval(g, 0, 0, 4, 14, '#4a175f');
      bead(g, 0, -10, 4, '#ffd151');
    } else if (id === 11) { // striped party hat
      g.translate(4, -50);
      g.rotate(0.17 + sway);
      g.beginPath();
      g.moveTo(-26, 2);
      g.lineTo(0, -50);
      g.lineTo(26, 2);
      g.closePath();
      paint(g, '#ffde51', '#e37535');
      g.save();
      g.clip();
      g.lineWidth = 8;
      for (let i = 0; i < 4; i++) {
        g.beginPath();
        g.moveTo(-25, -27 + i * 14);
        g.lineTo(25, -48 + i * 14);
        paint(g, null, i % 2 ? '#1ed4c7' : '#ff4676');
      }
      g.restore();
      bead(g, 0, -49, 8, '#ff5486');
      star(g, -2, -51, 4);
    } else if (id === 12) { // top hat
      g.translate(-4, -50);
      g.rotate(-0.17 + sway);
      const satin = g.createLinearGradient(-24, 0, 24, 0);
      satin.addColorStop(0, '#0b1127');
      satin.addColorStop(0.28, '#555a78');
      satin.addColorStop(1, '#131026');
      g.beginPath();
      g.moveTo(-20, 0);
      g.lineTo(-25, -38);
      g.lineTo(25, -38);
      g.lineTo(20, 0);
      paint(g, satin, '#9587cb');
      oval(g, 0, -38, 25, 5, '#271537', '#9587cb');
      g.fillStyle = '#db316d';
      g.fillRect(-21, -14, 42, 13);
      oval(g, 0, 0, 38, 6, '#211a36', '#9587cb');
      star(g, 13, -11, 7);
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
    if (o.collar >= 5) {
      g.save();
      g.lineWidth = 2;
      for (let i = -3; i <= 3; i++) {
        const x = i * 11.5, y = 52.5 - 0.0077 * x * x;
        g.save();
        g.translate(x, y);
        g.rotate(-0.0154 * x);
        if (o.collar === 5 || o.collar === 6) {
          g.rotate(Math.PI / 4);
          g.fillStyle = '#fff6c4';
          g.fillRect(-4, -4, 8, 8);
          g.fillStyle = o.collar === 5 ? '#3abafe' : '#09bc72';
          g.fillRect(-3, -3, 6, 6);
          bead(g, -1.7, 0, 1.4, '#fff');
        } else if (o.collar === 7) {
          oval(g, 0, 0, 2, 3, '#ffeda8');
          bead(g, 5, -3, 1.8, '#b9f269');
        } else if (o.collar === 8) {
          g.rotate(0.35);
          g.fillStyle = '#ed1747';
          g.fillRect(-3, -6, 6, 12);
        } else if (o.collar === 9) {
          if (i % 2) star(g, 0, 0, 5);
          else bead(g, 0, 0, 2.5, '#88f7ff');
        } else if (o.collar === 10) {
          bead(g, 0, 0, 5.5, '#fff5e6');
          bead(g, 1, 1, 4, '#ecd9ef');
          bead(g, -1.5, -2, 2.4, '#fff');
        } else if (o.collar === 11) {
          oval(g, 0, i % 2, 3.8, 2.8, '#bf6718', '#442214');
          bead(g, 5, -2, 1.8, '#442214');
        } else {
          oval(g, -1, 0, 4, 3, '#fff39c');
          g.fillStyle = '#ffef9c';
          g.fillRect(3, -3, 2, 6);
          bead(g, -3, -0.5, 1, '#55243e');
        }
        g.restore();
      }
      g.restore();
    } else for (const s of [-1, 1]) {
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

  // Align the moving pupils with the two painted irises. Keep the asymmetric
  // blaze, black nose and separate white whisker pads in the original artwork.
  function eye(g, side, o) {
    g.save();
    g.translate(side * 24, -8);
    g.rotate(-side * 0.24);
    if (o.open < 0.2 || o.mood === 'lost' || (o.mood === 'happy' && !o.zoom)) {
      const lid = g.createRadialGradient(0, 0, 8, 0, 0, 16);
      lid.addColorStop(0, '#261612');
      lid.addColorStop(0.55, '#261612');
      lid.addColorStop(1, '#26161200');
      oval(g, 0, 0, 16, 16, lid);
      g.lineCap = 'round';
      g.lineWidth = 2.8;
      g.beginPath();
      g.moveTo(-10, 1);
      g.quadraticCurveTo(0, o.mood === 'happy' ? -9 : 8, 10, 1);
      paint(g, null, '#0b0609');
      g.lineWidth = 0.9;
      paint(g, null, '#e3ae8277');
      if (o.mood === 'lost') bead(g, side * 8, 9, 3.3, '#89deff');
    } else if (o.aiming || o.zoom || o.mood === 'scared') {
      const h = 9.1 * o.open;
      const iris = g.createRadialGradient(0, 5, 1, 0, 0, 11);
      iris.addColorStop(0, '#defaff');
      iris.addColorStop(0.58, '#81c6e4');
      iris.addColorStop(1, '#244567');
      g.lineWidth = 1.4;
      oval(g, 0, 0, 10.4, h, iris, '#140e12');
      g.clip();
      const gaze = o.zoom ? 1 : o.aiming ? 3.8 : 2.6;
      const x = Math.cos(o.look) * gaze, y = Math.sin(o.look) * gaze;
      oval(g, x, y, o.zoom ? 6 + o.stage : o.mood === 'scared' ? 3 : 5.8, 7, '#090a13');
      if (o.zoom) star(g, x, y, 5 + o.stage);
      bead(g, x - 2.7, y - 3.3, 2.1, '#fff');
      bead(g, x + 3, y + 2.4, 0.95, '#cef4ff');
    }
    g.restore();
  }

  function face(g, o) {
    g.drawImage(faceArt, -84, -92, 168, 156);
    eye(g, -1, o);
    eye(g, 1, o);
    if (o.mouth > 0.05) {
      oval(g, 0, 33, 6 + 2 * o.mouth, 9 * o.mouth, '#260d16');
      oval(g, 0, 33 + 4 * o.mouth, 5, 4 * o.mouth, '#fa90a0');
    }
    accessory(g, o.accessory, o.twitch * 0.5 + o.sway * 0.055, o.look);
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

  function tail(g, t, side, o, sleeping) {
    g.save();
    g.scale(side, 1);
    const danger = o.danger || 0;
    const excited = o.zoom || o.mood === 'happy';
    const wag = Math.sin(t * (excited ? 9 : o.aiming ? 5 : 1.8));
    const w = o.mood === 'lost' ? 40 : wag * (excited ? 30 : 14) + danger * Math.sin(t * 12) * 24;
    const tip = o.mood === 'lost' ? 35 : -26 + w * 0.7;
    for (const [width, color] of [[28, '#e08e7a'], [26, COAT.dark], [20, '#351916'], [13, COAT.mid], [6, '#512821']]) {
      g.strokeStyle = color;
      g.lineWidth = width;
      g.lineCap = 'round';
      g.beginPath();
      if (o.floor && !sleeping) {
        g.moveTo(33, 87);
        g.bezierCurveTo(107, 105, 121, 18, 81 + w * 0.6, 6 + w);
      } else {
        g.moveTo(34, 56);
        if (sleeping) g.bezierCurveTo(101, 69, 92, -2, 65, -8 + wag * 2);
        else g.bezierCurveTo(96, 76, 122, 20 + w, 92 - w * 0.34, tip);
      }
      g.stroke();
    }
    g.restore();
  }

  function paw(g, x, y, pads) {
    g.save();
    g.translate(x, y);
    g.lineWidth = 2;
    const sock = g.createLinearGradient(0, -14, 0, 14);
    sock.addColorStop(0, '#fffaf1');
    sock.addColorStop(1, '#e2bca6');
    oval(g, 0, 0, 16, 14, sock, '#65322a');
    if (pads) oval(g, -3, 0, 6, 7, '#bb6b76');
    for (const i of [-1, 0, 1]) {
      if (pads) bead(g, i ? 6 : 9, i * 7, 3, '#ed9ca0');
      else if (i) {
        g.beginPath();
        g.moveTo(8, i * 4);
        g.lineTo(14, i * 4);
        paint(g, null, COAT.light);
      }
    }
    g.restore();
  }

  function paws(g, angle, push) {
    g.save();
    g.rotate(angle);
    for (const s of [-1, 1]) {
      // One quick swat, followed by the paw returning to cradle the next toy.
      const reach = s === 1 ? Math.sin(push * Math.PI) : 0;
      const x = 86 + reach * 23, y = s * (31 - reach * 18);
      g.strokeStyle = COAT.dark;
      g.lineWidth = 23;
      g.lineCap = 'round';
      g.beginPath();
      g.moveTo(46, s * 26);
      g.lineTo(x, y);
      g.stroke();
      paw(g, x, y, false);
    }
    g.restore();
  }

  function body(g, angle, wiggle, roll, nap) {
    g.save();
    if (wiggle != null) {
      g.rotate(angle);
      g.translate(-42, wiggle * 15);
      g.rotate(wiggle * 0.24);
      oval(g, 0, 0, 36, 45, COAT.mid, COAT.dark);
      for (const s of [-1, 1]) paw(g, -5, s * 39, false);
    } else if (roll || nap) {
      oval(g, 0, 28, 55, 52, COAT.mid, COAT.dark);
      oval(g, 0, 34, 39, 40, '#fff0dc');
      for (const s of [-1, 1]) {
        g.save();
        g.translate(39 * s, 58);
        g.rotate(Math.PI / 2 - s * 0.35);
        paw(g, 0, 0, true);
        g.restore();
      }
    }
    g.restore();
  }

  MZ.drawCollar = collar;
  MZ.drawAccessory = accessory;
  // Vary when she washes her face without sampling randomness on every frame.
  const groomStart = 7 + Math.random() * 5;

  // idle, hold and won are elapsed seconds. Keep the toy aligned to the shot
  // even when Kizzy wiggles, swats or leans in to get a closer look.
  MZ.drawKizzy = function (g, o) {
    if (!faceArt.naturalWidth || !bodyArt.naturalWidth) return;
    const t = o.calm ? 1 : o.t;
    const push = o.calm ? 0 : o.push || 0;
    const dx = Math.cos(o.angle), dy = Math.sin(o.angle);
    const mood = o.won != null ? 'happy' : o.mood || 'calm';
    const happy = mood === 'happy', lost = mood === 'lost';
    const blink = !o.calm && !o.aiming && !o.zoom && (t % 4.3 < 0.13 || t % 9.7 < 0.13);
    const idle = o.floor && !happy && !o.calm ? o.idle || 0 : 0;
    const nap = idle >= 30;
    const washTime = (idle - groomStart) % 12;
    const groom = !nap && washTime > 0 && washTime < 2;
    const yawn = idle > 27 && !nap ? Math.sin((idle - 27) * Math.PI / 3) : 0;
    const winning = !o.calm && o.won != null && o.won >= 0;
    const roll = winning && o.worldClear && o.won < 1.6;
    const leap = winning && !roll && o.won < 1.2 ? Math.abs(Math.sin(o.won * Math.PI / 0.6)) : 0;
    const crouch = o.aiming && !o.calm && o.hold > 0.5;
    const wiggle = crouch ? Math.sin((o.hold - 0.5) * 18) : 0;
    const bounce = o.calm ? 0 : happy ? Math.abs(Math.sin(t * 8)) * 6 : o.zoom ? Math.sin(t * 13) * 3 : 0;
    const flick = t % 6 < 0.25 ? Math.sin((t % 6) * Math.PI * 8) * 0.19 : 0;
    const sway = o.calm || nap ? 0 : Math.sin(t * (o.zoom ? 12 : 3.4));
    const tilt = o.calm || o.aiming || lost || nap ? 0 : Math.sin(t * 1.35) * (o.floor || o.portrait ? 0.13 : 0.055);
    const state = {
      look: o.angle,
      mood, zoom: o.zoom, aiming: o.aiming, accessory: o.accessory,
      open: blink || nap || groom || yawn > 0.45 ? 0 : mood === 'scared' || o.zoom ? 1.08 : o.aiming ? 0.87 : 1,
      stage: o.zoomStage || 1,
      sway,
      twitch: flick + push * 0.28 + bounce * 0.03 + (o.calm ? 0 : (o.near || 0) * 0.5),
      mouth: lost || nap ? 0 : Math.max(o.mouth || 0, yawn * 1.2, groom ? 0.5 : happy ? 0.55 + bounce * 0.05 : o.zoom ? 0.75 : 0),
    };
    const full = !o.bare && !o.portrait;
    const relaxed = groom || nap || winning;
    if (full && !o.floor) cushion(g, o.angle);
    g.save();
    if (roll) {
      const p = o.won / 1.6;
      g.rotate(2 * Math.PI * p - 0.55 * Math.sin(2 * Math.PI * p));
    } else if (leap) {
      g.translate(0, -23 * leap);
      g.scale(1 + leap * 0.08, 1 + leap * 0.12);
    }
    if (full) {
      tail(g, t, o.floor ? -1 : dx > 0 ? -1 : 1, o, nap);
      g.lineWidth = 3;
      if (o.floor) {
        oval(g, 0, 116, 60, 8, '#57212e35');
        g.drawImage(bodyArt, -61, -8, 122, 134);
      } else {
        body(g, o.angle, crouch ? wiggle : null, roll, nap);
        if (!relaxed) paws(g, o.angle, push);
      }
    }
    g.save();
    const breathe = 1 + Math.sin(t * (nap ? 1.6 : 2.2)) * (nap ? 0.04 : 0.018);
    const lean = relaxed || o.bare ? 0 : (o.aiming ? 8 : 4) - 8 * push;
    const lift = o.floor ? (nap ? 19 : 32) : roll ? 30 : 0;
    if (o.portrait) {
      g.save();
      g.beginPath();
      g.ellipse(0, -17, 115, 101, 0, 0, Math.PI * 2);
      g.clip();
      g.drawImage(bodyArt, -73, 16, 146, 182);
      g.restore();
    }
    if (!o.bare && !o.floor && !o.portrait) oval(g, 0, 31 - lift - bounce, 40, 21, COAT.mid);
    g.translate(dx * lean, dy * lean - 4 - bounce + (lost ? 5 : 0) - lift);
    g.rotate((nap ? -0.12 : dx * (o.aiming ? 0.11 : 0.045)) + (lost ? -0.13 : tilt) + wiggle * 0.06 + state.twitch * 0.12 + (groom ? 0.2 : 0));
    const scale = o.floor ? 0.82 : 0.96;
    g.scale(scale, scale * breathe);
    face(g, state);
    g.restore();
    if (!o.bare) {
      g.save();
      g.translate(0, -lift - bounce * 0.7);
      if (o.floor) g.scale(0.82, 0.82);
      g.rotate(tilt * 0.45 + sway * 0.025);
      collar(g, o);
      g.restore();
      if (relaxed && !nap) {
        for (const s of [-1, 1]) {
          g.save();
          if (groom && s > 0) {
            const stroke = 0.5 - 0.5 * Math.cos(washTime * Math.PI * 3);
            g.translate(13 + stroke * 27, 29 - stroke * 42);
            g.rotate(-1.7 + stroke * 0.9);
          } else {
            g.translate(s * (winning ? 56 : 33), winning ? -14 : 48);
            g.rotate(winning ? -1.1 * s : Math.PI / 2);
          }
          paw(g, 0, 0, winning);
          g.restore();
        }
      }
      if (o.cur != null && !relaxed) {
        const hold = MZ.HOLD / 1.2;
        o.orb(o.cur, dx * hold, dy * hold, MZ.R / 1.2);
      }
    }
    g.restore();
  };
})(window);
