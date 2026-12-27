// Everything that stays still: ground, scattered candy, the track, and the
// covers that sit over it. Drawn once per level and screen size, then reused.
(function (root) {
  const MZ = (root.MZ = root.MZ || {});

  function seeded(n) {
    let s = (n * 9301 + 49297) >>> 0;
    return () => {
      s = (s + 0x6d2b79f5) >>> 0;
      let t = Math.imul(s ^ (s >>> 15), s | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  const shade = (hex, k) => { // k < 0 darkens, k > 0 lightens
    const n = parseInt(hex.slice(1), 16), to = k < 0 ? 0 : 255, m = Math.abs(k);
    return '#' + [16, 8, 0].map((b) => Math.round(((n >> b) & 255) * (1 - m) + to * m).toString(16).padStart(2, '0')).join('');
  };

  // --- candies: each draws at the origin with radius r, lit from upper left ---
  const CANDY = {
    donut(g, r, c, rnd) {
      g.fillStyle = '#d99a4e';
      ring(g, r, r * 0.34);
      g.fillStyle = c;
      g.beginPath();
      for (let i = 0; i <= 60; i++) {
        const a = (i / 60) * Math.PI * 2, q = r * (0.88 + 0.05 * Math.sin(a * 8 + r));
        g.lineTo(Math.cos(a) * q, Math.sin(a) * q);
      }
      g.moveTo(r * 0.42, 0);
      g.arc(0, 0, r * 0.42, 0, -Math.PI * 2, true);
      g.fill();
      g.lineCap = 'round';
      g.lineWidth = r * 0.08;
      for (let i = 0; i < 14; i++) {
        const a = rnd() * 7, q = r * (0.52 + rnd() * 0.26), t = rnd() * 7;
        g.strokeStyle = ['#fff', '#ffe45c', '#7fe3ff', '#ff9ac4'][i % 4];
        g.beginPath();
        g.moveTo(Math.cos(a) * q, Math.sin(a) * q);
        g.lineTo(Math.cos(a) * q + Math.cos(t) * r * 0.1, Math.sin(a) * q + Math.sin(t) * r * 0.1);
        g.stroke();
      }
      arcLight(g, r * 0.7, r * 0.1);
    },
    peppermint(g, r, c) {
      g.fillStyle = '#fff';
      dot(g, 0, 0, r);
      g.fillStyle = c;
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3;
        g.beginPath();
        g.moveTo(0, 0);
        g.quadraticCurveTo(Math.cos(a + 0.5) * r * 0.6, Math.sin(a + 0.5) * r * 0.6, Math.cos(a) * r, Math.sin(a) * r);
        g.arc(0, 0, r, a, a + 0.52);
        g.quadraticCurveTo(Math.cos(a + 1.02) * r * 0.6, Math.sin(a + 1.02) * r * 0.6, 0, 0);
        g.fill();
      }
      arcLight(g, r * 0.78, r * 0.12);
    },
    lollipop(g, r, c) {
      g.lineCap = 'round';
      g.strokeStyle = '#fff';
      g.lineWidth = r * 0.17;
      g.beginPath();
      g.moveTo(0, r * 0.8);
      g.lineTo(0, r * 2.1);
      g.stroke();
      swirl(g, r, c, '#fff');
      arcLight(g, r * 0.8, r * 0.12);
    },
    gumdrop(g, r, c) {
      const q = g.createLinearGradient(-r, -r, r * 0.6, r);
      q.addColorStop(0, shade(c, 0.45));
      q.addColorStop(1, shade(c, -0.18));
      g.fillStyle = q;
      g.beginPath();
      g.moveTo(-r * 0.9, r * 0.6);
      g.bezierCurveTo(-r * 0.75, -r * 1.25, r * 0.75, -r * 1.25, r * 0.9, r * 0.6);
      g.quadraticCurveTo(0, r * 1.05, -r * 0.9, r * 0.6);
      g.fill();
      g.fillStyle = 'rgba(255,255,255,.75)';
      g.beginPath();
      g.ellipse(-r * 0.32, -r * 0.32, r * 0.12, r * 0.3, 0.35, 0, 7);
      g.fill();
    },
    bean(g, r, c) {
      g.lineCap = 'round';
      g.strokeStyle = shade(c, -0.15);
      g.lineWidth = r * 0.95;
      g.beginPath();
      g.arc(0, r * 0.5, r * 0.75, Math.PI * 1.2, Math.PI * 1.8);
      g.stroke();
      g.strokeStyle = c;
      g.lineWidth = r * 0.78;
      g.stroke();
      g.strokeStyle = 'rgba(255,255,255,.8)';
      g.lineWidth = r * 0.13;
      g.beginPath();
      g.arc(0, r * 0.5, r * 0.93, Math.PI * 1.28, Math.PI * 1.5);
      g.stroke();
    },
    heart(g, r, c) {
      const q = g.createLinearGradient(-r, -r, r, r);
      q.addColorStop(0, shade(c, 0.4));
      q.addColorStop(1, shade(c, -0.12));
      g.fillStyle = q;
      g.beginPath();
      g.moveTo(0, r * 0.9);
      g.bezierCurveTo(-r * 1.5, -r * 0.1, -r * 0.75, -r * 1.15, 0, -r * 0.4);
      g.bezierCurveTo(r * 0.75, -r * 1.15, r * 1.5, -r * 0.1, 0, r * 0.9);
      g.fill();
      g.fillStyle = 'rgba(255,255,255,.75)';
      g.beginPath();
      g.ellipse(-r * 0.5, -r * 0.38, r * 0.2, r * 0.12, -0.7, 0, 7);
      g.fill();
    },
    wrapped(g, r, c) {
      g.fillStyle = shade(c, 0.35);
      for (const s of [-1, 1]) {
        g.beginPath();
        g.moveTo(s * r * 0.6, 0);
        g.lineTo(s * r * 1.45, -r * 0.6);
        g.lineTo(s * r * 1.25, 0);
        g.lineTo(s * r * 1.45, r * 0.6);
        g.fill();
      }
      g.fillStyle = c;
      dot(g, 0, 0, r * 0.78);
      g.strokeStyle = '#fff';
      g.lineWidth = r * 0.16;
      for (const k of [-0.32, 0.08, 0.48]) {
        g.beginPath();
        g.ellipse(k * r, 0, r * 0.16, r * 0.66 * Math.sqrt(1 - k * k), 0, -1.5, 1.5);
        g.stroke();
      }
      arcLight(g, r * 0.6, r * 0.1);
    },
  };

  function dot(g, x, y, r) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
  function ring(g, r, hole) {
    g.beginPath();
    g.arc(0, 0, r, 0, 7);
    g.moveTo(hole, 0);
    g.arc(0, 0, hole, 0, -Math.PI * 2, true);
    g.fill();
  }
  function arcLight(g, r, w) {
    g.strokeStyle = 'rgba(255,255,255,.75)';
    g.lineCap = 'round';
    g.lineWidth = w;
    g.beginPath();
    g.arc(0, 0, r, Math.PI * 1.05, Math.PI * 1.42);
    g.stroke();
  }
  function swirl(g, r, a, b) {
    g.fillStyle = b;
    dot(g, 0, 0, r);
    g.save();
    g.beginPath();
    g.arc(0, 0, r, 0, 7);
    g.clip();
    g.strokeStyle = a;
    g.lineWidth = r * 0.2;
    g.beginPath();
    for (let i = 0; i <= 90; i++) {
      const t = i / 90, ang = t * Math.PI * 5.4;
      g.lineTo(Math.cos(ang) * r * 1.05 * t, Math.sin(ang) * r * 1.05 * t);
    }
    g.stroke();
    g.restore();
    g.strokeStyle = shade(a, -0.15);
    g.lineWidth = r * 0.07;
    g.beginPath();
    g.arc(0, 0, r * 0.97, 0, 7);
    g.stroke();
  }

  // view: {w, h, scale, toScreen(x, y)} in real pixels
  function trackPath(g, track, view, from, to) {
    const step = MZ.TRACK_STEP;
    const a = Math.max(0, Math.floor((from || 0) / step));
    const b = Math.min(track.pts.length - 1, Math.ceil((to == null ? track.length : to) / step));
    g.beginPath();
    for (let i = a; i <= b; i += 2) {
      const [x, y] = view.toScreen(track.pts[i][0], track.pts[i][1]);
      g.lineTo(x, y);
    }
  }

  // With from and to, draws just that stretch, as a bridge with cut ends.
  function drawTrack(g, track, look, view, from, to) {
    const k = view.scale, cap = from == null ? 'round' : 'butt';
    g.lineJoin = 'round';
    g.lineCap = cap;
    const line = (w, color, dx, dy) => {
      g.save();
      g.translate((dx || 0) * k, (dy || 0) * k);
      g.lineWidth = w * k;
      g.strokeStyle = color;
      g.stroke();
      g.restore();
    };
    trackPath(g, track, view, from, to);
    line(104, 'rgba(60,0,60,.22)', 7, 12);
    line(100, '#fff');
    g.lineCap = 'butt'; // candy-cane edging
    g.setLineDash([20 * k, 20 * k]);
    line(100, look.stripe);
    g.setLineDash([]);
    g.lineCap = cap;
    line(83, '#fff');
    line(76, look.groove[0]);
    line(66, look.groove[1], 1.5, 3);
    g.globalAlpha = 0.16;
    line(20, '#fff', 0, 2);
    g.globalAlpha = 1;
  }

  // The title: a ring of orbs around a lit disc, in the dark.
  function paintTitle(view) {
    const c = MZ.makeCanvas(view.w, view.h), g = c.getContext('2d'), k = view.scale;
    const [x, y] = view.toScreen(500, 500);
    const glow = (r, stops) => {
      const q = g.createRadialGradient(x, y, 0, x, y, r);
      stops.forEach(([at, color]) => q.addColorStop(at, color));
      return q;
    };
    g.fillStyle = glow(Math.max(view.w, view.h) * 0.75, [[0, '#7d1f52'], [0.45, '#4d1339'], [1, '#2a0a22']]);
    g.fillRect(0, 0, view.w, view.h);
    const rnd = seeded(3);
    for (let i = 0; i < 170; i++) { // fine glitter, thicker near the light
      const a = rnd() * 7, r = (430 + rnd() * rnd() * 900) * k;
      g.globalAlpha = 0.15 + rnd() * 0.5;
      g.fillStyle = ['#ffd9e2', '#ffc36b', '#ff8fb0'][i % 3];
      dot(g, x + Math.cos(a) * r, y + Math.sin(a) * r, (1.5 + rnd() * 3.5) * k);
    }
    g.globalAlpha = 1;
    g.beginPath();
    g.arc(x, y, 375 * k, 0, Math.PI * 2);
    g.closePath();
    for (const [w, color] of [[92, '#ffb3c4'], [84, '#2a0a22'], [70, '#3d1030']]) {
      g.lineWidth = w * k;
      g.strokeStyle = color;
      g.stroke();
    }
    g.fillStyle = 'rgba(20,0,15,.35)';
    dot(g, x, y + 10 * k, 312 * k);
    const q = g.createLinearGradient(x - 200 * k, y - 300 * k, x + 160 * k, y + 300 * k);
    q.addColorStop(0, '#ffe3df');
    q.addColorStop(1, '#ff9db4');
    g.fillStyle = q;
    dot(g, x, y, 308 * k);
    g.fillStyle = 'rgba(125,31,82,.3)'; // Kizzy's shadow
    g.beginPath();
    g.ellipse(x + 14 * k, y + 150 * k, 175 * k, 44 * k, 0, 0, 7);
    g.fill();
    return c;
  }

  // Ground, candy and track. Returns a canvas the size of the screen.
  MZ.paintGround = function (level, tracks, view) {
    if (level.loop) return paintTitle(view);
    const look = MZ.WORLDS[level.world].look;
    const c = MZ.makeCanvas(view.w, view.h), g = c.getContext('2d');
    const k = view.scale, rnd = seeded(level.id + 5);

    const sky = g.createLinearGradient(0, 0, view.w * 0.35, view.h);
    sky.addColorStop(0, look.bg[0]);
    sky.addColorStop(1, look.bg[1]);
    g.fillStyle = sky;
    g.fillRect(0, 0, view.w, view.h);

    for (let i = 0; i < 9; i++) { // pools of icing
      const x = rnd() * view.w, y = rnd() * view.h, r = (150 + rnd() * 190) * k;
      g.fillStyle = look.blob[i % 2];
      g.globalAlpha = 0.6;
      g.beginPath();
      const p = rnd() * 7, n = 3 + Math.floor(rnd() * 3);
      for (let j = 0; j <= 60; j++) {
        const a = (j / 60) * Math.PI * 2, q = r * (1 + 0.16 * Math.sin(a * n + p));
        g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q * 0.8);
      }
      g.fill();
    }
    g.globalAlpha = 1;

    g.lineCap = 'round'; // sprinkles
    for (let i = 0; i < 240; i++) {
      const x = rnd() * view.w, y = rnd() * view.h, a = rnd() * 7;
      g.strokeStyle = look.decor[i % look.decor.length];
      g.globalAlpha = 0.55;
      g.lineWidth = 6 * k;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + Math.cos(a) * 13 * k, y + Math.sin(a) * 13 * k);
      g.stroke();
    }
    g.globalAlpha = 1;

    // Bigger candies go wherever the track and Kizzy leave room.
    const pts = tracks.flatMap((t) => t.pts.filter((_, i) => i % 8 === 0).map((p) => view.toScreen(p[0], p[1])));
    const kiz = view.toScreen(level.kizzy[0], level.kizzy[1]);
    const kinds = Object.keys(CANDY), placed = [];
    for (let i = 0; i < 900 && placed.length < 46; i++) {
      const x = rnd() * view.w, y = rnd() * view.h;
      const r = (placed.length < 12 ? 44 + rnd() * 26 : 20 + rnd() * 20) * k;
      if (Math.hypot(x - kiz[0], y - kiz[1]) < r + 150 * k) continue;
      if (pts.some((p) => Math.hypot(x - p[0], y - p[1]) < r * 1.25 + 58 * k)) continue;
      if (placed.some((p) => Math.hypot(x - p[0], y - p[1]) < (r + p[2]) * 1.35)) continue;
      let kind = kinds[Math.floor(rnd() * kinds.length)];
      const color = look.decor[Math.floor(rnd() * look.decor.length)];
      if (kind === 'lollipop' && pts.some((p) => Math.hypot(x - p[0], y + r * 1.4 - p[1]) < r * 0.8 + 58 * k)) kind = 'peppermint';
      placed.push([x, y, r]);
      const spin = kind === 'gumdrop' || kind === 'lollipop' ? (rnd() - 0.5) * 0.7 : rnd() * 6;
      g.fillStyle = 'rgba(70,0,70,.18)';
      g.beginPath();
      g.ellipse(x + r * 0.14, y + r * 0.24, r * 1.02, r * 0.98, 0, 0, 7);
      g.fill();
      g.save();
      g.translate(x, y);
      g.rotate(spin);
      CANDY[kind](g, r, color, rnd);
      g.restore();
    }
    g.globalAlpha = 0.24; // settle the candy back so the orbs stay in front
    g.fillStyle = sky;
    g.fillRect(0, 0, view.w, view.h);
    g.globalAlpha = 1;

    tracks.forEach((t) => drawTrack(g, t, look, view));
    return c;
  };

  // Tunnel covers and entrance, drawn above any orbs that are underneath.
  MZ.paintCovers = function (level, tracks, view) {
    const look = MZ.WORLDS[level.world].look;
    const c = MZ.makeCanvas(view.w, view.h), g = c.getContext('2d'), k = view.scale;
    g.lineJoin = 'round';
    tracks.forEach((track) => {
      track.tunnels.forEach(([a, b]) => {
        g.lineCap = 'butt';
        trackPath(g, track, view, a, b);
        for (const [w, color, dy] of [[112, 'rgba(50,0,50,.3)', 9], [110, shade(look.accent, -0.35), 0], [100, look.accent, -2], [58, shade(look.accent, 0.22), -9], [14, 'rgba(255,255,255,.75)', -26]]) {
          g.save();
          g.translate(0, dy * k);
          g.lineWidth = w * k;
          g.strokeStyle = color;
          g.stroke();
          g.restore();
        }
        for (const d of [a, b]) { // icing collar at each mouth
          const p = track.at(d), q = view.toScreen(p.x, p.y), n = view.angle(p.a) + Math.PI / 2;
          g.fillStyle = '#fff';
          for (let i = -3; i <= 3; i++) dot(g, q[0] + Math.cos(n) * i * 17 * k, q[1] + Math.sin(n) * i * 17 * k, 13 * k);
        }
      });
    });
    // Every tunnel is down before any bridge crosses over it.
    tracks.forEach((track) => track.bridges.forEach(([a, b]) => drawTrack(g, track, look, view, a, b)));
    tracks.forEach((track) => {
      const s = view.toScreen(track.start.x, track.start.y);
      g.save();
      g.translate(s[0], s[1]);
      g.fillStyle = 'rgba(60,0,60,.3)';
      dot(g, 5 * k, 9 * k, 62 * k);
      swirl(g, 60 * k, look.accent, '#fff');
      arcLight(g, 48 * k, 7 * k);
      g.restore();
    });
    return c;
  };

  // The hungry gumdrop at the end of the track. open: 0 asleep, 1 gaping.
  MZ.drawGobbler = function (g, r, open, t, color) {
    const wob = Math.sin(t * (3 + open * 12)) * 0.025 * (1 + open);
    g.save();
    g.fillStyle = 'rgba(50,0,60,.35)';
    g.beginPath();
    g.ellipse(r * 0.08, r * 0.16, r * 1.12, r * 1.08, 0, 0, 7);
    g.fill();
    g.scale(1 + wob, 1 - wob);
    const q = g.createRadialGradient(-r * 0.4, -r * 0.5, r * 0.1, 0, 0, r * 1.15);
    q.addColorStop(0, shade(color, 0.5));
    q.addColorStop(0.5, color);
    q.addColorStop(1, shade(color, -0.45));
    g.fillStyle = q;
    g.beginPath();
    for (let i = 0; i <= 60; i++) {
      const a = (i / 60) * Math.PI * 2, v = r * (1.05 + 0.045 * Math.sin(a * 10));
      g.lineTo(Math.cos(a) * v, Math.sin(a) * v);
    }
    g.fill();
    const mh = r * (0.16 + 0.42 * open), my = r * 0.28;
    g.fillStyle = '#2a0528';
    g.beginPath();
    g.ellipse(0, my, r * 0.68, mh, 0, 0, 7);
    g.fill();
    g.save();
    g.clip();
    g.fillStyle = '#ff5f8f';
    g.beginPath();
    g.ellipse(0, my + mh * 0.95, r * 0.42, mh * 0.6, 0, 0, 7);
    g.fill();
    g.fillStyle = '#fff';
    for (let i = -2; i <= 2; i++) {
      g.beginPath();
      g.moveTo(i * r * 0.26 - r * 0.12, my - mh - 2);
      g.lineTo(i * r * 0.26 + r * 0.12, my - mh - 2);
      g.lineTo(i * r * 0.26, my - mh * (1 - 0.5) + Math.abs(i) * r * 0.04);
      g.fill();
    }
    g.restore();
    for (const s of [-1, 1]) {
      g.save();
      g.translate(s * r * 0.36, -r * 0.42);
      if (open < 0.04) {
        g.strokeStyle = '#2a0528';
        g.lineWidth = r * 0.08;
        g.lineCap = 'round';
        g.beginPath();
        g.arc(0, -r * 0.04, r * 0.16, 0.3, 2.84);
        g.stroke();
      } else {
        g.fillStyle = '#fff';
        dot(g, 0, 0, r * (0.2 + 0.07 * open));
        g.fillStyle = '#2a0528';
        dot(g, Math.cos(t * 2) * r * 0.05, r * 0.05, r * 0.11);
      }
      g.restore();
    }
    g.restore();
  };

  MZ.shade = shade;
})(window);
