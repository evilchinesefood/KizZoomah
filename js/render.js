// Draws a running game. Two stacked canvases: the ground is painted once, and
// only the moving things are redrawn each frame.
(function (root) {
  const MZ = (root.MZ = root.MZ || {});
  const { R, D } = MZ;
  const FONT = 'Fraunces, Georgia, serif';
  const calm = root.matchMedia ? root.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
  const MAX_BITS = 420;
  const RAINBOW = ['#ff2978', '#ffcb28', '#56f5ac', '#2bc2ff', '#a15dff'];

  // A closed ring of orbs around Kizzy for the title screen.
  const ringPoints = [];
  for (let i = 0; i <= 48; i++) {
    const a = (i / 48) * Math.PI * 2;
    ringPoints.push([500 + 375 * Math.cos(a), 500 + 375 * Math.sin(a)]);
  }
  const TITLE = { id: 40, world: 0, kizzy: [500, 500], loop: true };
  let titleTracks = null;

  class Renderer {
    constructor(ground, game) {
      this.ground = ground;
      this.canvas = game;
      this.g = game.getContext('2d');
      this.t = 0;
      this.sets = [];
      this.bits = []; // particles
      this.notes = []; // floating text
      this.banners = [];
      this.shake = 0;
      this.mouth = 0;
      this.push = 0;
      this.joy = 0;
      this.gape = 0;
      this.showAim = false;
      this.collar = 0;
      this.accessory = 0;
    }

    // rect: the area (CSS pixels) the board must fit in. size: the whole
    // picture, if that isn't the screen.
    layout(level, tracks, rect, size) {
      const cw = size ? size.width : root.innerWidth, ch = size ? size.height : root.innerHeight;
      let dpr = Math.min(size ? 2 : 3, root.devicePixelRatio || 1);
      dpr = Math.min(dpr, Math.sqrt(4.2e6 / Math.max(1, cw * ch)));
      const boxW = MZ.W, boxH = level.loop ? 1000 : MZ.H;
      const wide = !level.loop && rect.width > rect.height;
      const fitW = wide ? boxH : boxW, fitH = wide ? boxW : boxH;
      const css = Math.min(rect.width / fitW, rect.height / fitH);
      const k = css * dpr;
      const ox = (rect.left + (rect.width - fitW * css) / 2) * dpr;
      const oy = (rect.top + (rect.height - fitH * css) / 2) * dpr;
      const view = {
        w: Math.round(cw * dpr), h: Math.round(ch * dpr), dpr, scale: k, wide,
        toScreen: wide ? (x, y) => [ox + y * k, oy + (boxW - x) * k] : (x, y) => [ox + x * k, oy + y * k],
        toWorld: wide
          ? (u, v) => [boxW - (v * dpr - oy) / k, (u * dpr - ox) / k]
          : (u, v) => [(u * dpr - ox) / k, (v * dpr - oy) / k],
        angle: wide ? (a) => a - Math.PI / 2 : (a) => a,
      };
      const key = [level.id, view.w, view.h, ox.toFixed(1), oy.toFixed(1), k.toFixed(4)].join();
      this.view = view;
      this.level = level;
      this.tracks = tracks;
      if (key === this.key) return;
      this.key = key;
      for (const c of [this.ground, this.canvas]) {
        c.width = view.w;
        c.height = view.h;
      }
      this.ground.getContext('2d').drawImage(MZ.paintGround(level, tracks, view), 0, 0);
      this.covers = level.loop ? null : MZ.paintCovers(level, tracks, view);
      this.coverBoxes = level.loop ? [] : this.boxes(tracks, view);
      if (!this.orbs || Math.abs(this.orbScale - k) > 0.001) {
        // Reuse the last few sizes when rotating the phone.
        let set = this.sets.find((o) => Math.abs(o.k - k) <= 0.001);
        if (!set) set = { k, orbs: new MZ.Orbs(R * k) };
        this.sets = [set, ...this.sets.filter((o) => o !== set)].slice(0, 3);
        this.orbs = set.orbs;
        this.orbScale = k;
      }
      // On the title they keep to the picture, clear of the words.
      const area = level.loop ? [rect.left * dpr, rect.top * dpr, rect.width * dpr, rect.height * dpr] : [0, 0, view.w, view.h];
      this.twinkles = Array.from({ length: level.loop ? 12 : 26 }, () => [area[0] + Math.random() * area[2], area[1] + Math.random() * area[3], Math.random() * 6, 2.5 + Math.random() * 3]);
      this.bits = [];
      this.notes = [];
    }

    boxes(tracks, view) {
      const out = [];
      const add = (pts, pad) => {
        const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
        const x = Math.max(0, Math.floor(Math.min(...xs) - pad)), y = Math.max(0, Math.floor(Math.min(...ys) - pad));
        const r = Math.min(view.w, Math.ceil(Math.max(...xs) + pad)), b = Math.min(view.h, Math.ceil(Math.max(...ys) + pad));
        if (r > x && b > y) out.push([x, y, r - x, b - y]);
      };
      for (const t of tracks) {
        for (const [a, b] of t.tunnels) {
          const pts = [];
          for (let d = a; d <= b; d += 16) { const p = t.at(d); pts.push(view.toScreen(p.x, p.y)); }
          add(pts, 82 * view.scale);
        }
        add([view.toScreen(t.start.x, t.start.y)], 76 * view.scale);
      }
      return out;
    }

    // --- effects -----------------------------------------------------------

    spark(x, y, color, n, power, size) {
      const k = this.view.scale;
      if (calm.matches) n = Math.ceil(n / 3);
      for (let i = 0; i < n && this.bits.length < MAX_BITS; i++) {
        const a = Math.random() * 7, v = (0.25 + Math.random()) * power * k;
        this.bits.push({
          x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, c: color, t: 0,
          life: 0.35 + Math.random() * 0.5, r: (size || 22) * (0.5 + Math.random()) * k, spin: Math.random() * 6, star: Math.random() < 0.55,
        });
      }
    }
    ring(x, y, color, size) {
      if (this.bits.length < MAX_BITS) this.bits.push({ ring: true, x, y, vx: 0, vy: 0, c: color, t: 0, life: 0.4, r: size * this.view.scale });
    }
    burst(x, y, color, depth) {
      const k = this.view.scale;
      this.ring(x, y, MZ.COLORS[color].css, 62);
      if (calm.matches) return;
      const start = Math.random() * Math.PI * 2;
      // The curls scatter quickly, the heavier tufts arc down and bounce.
      for (let i = 0; i < 6 && this.bits.length < MAX_BITS; i++) {
        const tuft = i % 3 === 0;
        const a = start + (i + Math.random() * 0.4) * Math.PI / 3;
        const speed = (tuft ? 225 : 340) * (0.8 + Math.random() * 0.55) * k;
        this.bits.push({
          sprite: tuft ? this.orbs.tufts[color] : this.orbs.threads[color],
          x, y, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed - 140 * k,
          floor: tuft ? y + (36 + Math.random() * 48) * k : null,
          r: (tuft ? 14 : 19) * k, spin: a, t: 0, life: tuft ? 0.75 : 0.46,
        });
      }
      this.spark(x, y, color, depth ? 6 : 4, 365, depth ? 34 : 26);
    }
    note(x, y, text, color, size) { this.notes.push({ x, y, text, color, size: size || 46, t: 0 }); }
    banner(text, color, life) {
      this.banners = this.banners.filter((b) => b.t < 0.35).slice(-1);
      this.banners.push({ text, color, t: 0, life: life || 1.3 });
    }
    confetti() {
      const { w, h, scale: k } = this.view;
      if (calm.matches) return;
      for (let i = 0; i < 110 && this.bits.length < MAX_BITS; i++) {
        this.bits.push({
          paper: true, x: Math.random() * w, y: -Math.random() * h * 0.5, vx: (Math.random() - 0.5) * 160 * k, vy: (380 + Math.random() * 420) * k,
          c: i % 6, t: 0, life: 3, r: (9 + Math.random() * 9) * k, spin: Math.random() * 7,
        });
      }
    }

    // Turns rule events into things to look at.
    react(ev) {
      const at = ev.x == null ? null : this.view.toScreen(ev.x, ev.y);
      const css = (c) => MZ.COLORS[c].css;
      switch (ev.type) {
        case 'shoot': this.mouth = 1; this.push = 1; break;
        case 'land': this.spark(at[0], at[1], ev.c, 4, 170, 14); break;
        case 'pop':
          if (ev.hidden) break;
          this.burst(at[0], at[1], ev.c, ev.depth);
          break;
        case 'match':
          this.note(at[0], at[1], '+' + ev.points, css(ev.c), 44 + Math.min(40, ev.points / 12));
          if (ev.depth) {
            this.joy = 1.4;
            this.banner(`Combo x${ev.depth + 1}!`, css(ev.c));
          }
          break;
        case 'gap': this.joy = 1; this.note(at[0], at[1] - 60 * this.view.scale, ev.n > 1 ? 'Super gap shot!' : 'Gap shot!', '#ff3f86', 46); break;
        case 'streak': this.joy = 1; this.banner(`${ev.n} in a row!`, '#168aff', 1); break;
        case 'treat':
          this.joy = 1.5;
          this.spark(at[0], at[1], 2, 26, 460, 30);
          this.note(at[0], at[1], '+' + ev.points, '#ff8a00', 64);
          break;
        case 'power':
          this.ring(at[0], at[1], '#ffffff', 150);
          if (ev.kind === 'bomb') {
            this.shake = calm.matches ? 0 : 1;
            this.spark(at[0], at[1], 2, 40, 760, 40);
            this.ring(at[0], at[1], '#ffcd0a', 260);
          }
          this.banner({ back: 'Rewind!', slow: 'Slow down!', bomb: 'Boom!', aim: 'Laser eyes!' }[ev.kind], '#ff3f86', 0.9);
          break;
        case 'zoom':
          this.banner('Zoomies!', '#9c32ec', 1.2);
          this.ring(...this.view.toScreen(...this.level.kizzy), '#fff6b0', 192);
          break;
        case 'full': this.joy = 2.5; this.banner('KizZoomah!', '#ff2f8e', 2); this.confetti(); break;
        case 'round': this.joy = 2; this.banner(`Round ${ev.n}!`, '#ff2f8e', 1.8); this.confetti(); break;
        case 'won': this.joy = 9; this.sweep = 0; this.confetti(); break;
        case 'lost': this.shake = calm.matches ? 0 : 1; break;
        case 'gulp': { const e = this.tracks[ev.i].end, q = this.view.toScreen(e.x, e.y); this.spark(q[0], q[1], 4, 3, 300); break; }
      }
    }

    // --- frame -------------------------------------------------------------

    text(str, x, y, size, color, alpha) {
      const g = this.g;
      g.globalAlpha = alpha == null ? 1 : alpha;
      g.font = `650 ${size}px ${FONT}`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.lineJoin = 'round';
      g.strokeStyle = color;
      g.lineWidth = size * 0.24;
      g.strokeText(str, x, y + size * 0.05);
      g.fillStyle = '#fff';
      g.fillText(str, x, y);
      g.globalAlpha = 1;
    }

    drawOrb(c, x, y, r, roll, a) { this.orbs.draw(this.g, c, x, y, r, roll, a, calm.matches ? 0 : this.t); }

    drawFrame(dt, engine, title) {
      const g = this.g, v = this.view, k = v.scale;
      this.t += dt;
      this.mouth = Math.max(0, this.mouth - dt * 5);
      this.push = Math.max(0, this.push - dt * 8);
      this.joy = Math.max(0, this.joy - dt);
      this.shake = Math.max(0, this.shake - dt * 2.4);
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.clearRect(0, 0, v.w, v.h);
      if (this.shake > 0) g.translate(Math.sin(this.t * 71) * this.shake * 16 * k, Math.cos(this.t * 83) * this.shake * 16 * k);

      for (const [x, y, p, per] of this.twinkles) {
        const s = Math.sin(((this.t + p) / per) * Math.PI * 2);
        if (s > 0.2) this.sprite(this.orbs.gold, x, y, 26 * k * s, p);
      }
      if (title) this.titleScene(title);
      else if (engine) this.board(engine, dt);
      const aiming = engine && this.showAim && engine.s.phase === 'play';
      this.effects(dt, aiming ? v.angle(engine.s.angle) : null);
      if (aiming) this.guide(engine);
    }

    sprite(img, x, y, r, spin) {
      const g = this.g;
      g.save();
      g.translate(x, y);
      if (spin) g.rotate(spin);
      g.drawImage(img, -r, -r, 2 * r, 2 * r);
      g.restore();
    }

    titleScene(title) {
      const track = this.tracks[0], v = this.view, k = v.scale, g = this.g;
      const n = Math.floor(track.length / (D * 1.005)), gap = track.length / n;
      const pos = {};
      for (let pass = 0; pass < 2; pass++) {
        for (let i = 0; i < n; i++) {
          const d = (i * gap + (calm.matches ? 0 : this.t * 70)) % track.length;
          track.at(d, pos);
          const [x, y] = v.toScreen(pos.x, pos.y);
          if (pass) this.drawOrb([0, 0, 1, 2, 2, 3, 4, 4, 5, 1, 1, 3][i % 12], x, y, R * k, d / R, pos.a);
          else this.orbs.drawShadow(g, x, y, R * k);
        }
      }
      const [kx, ky] = v.toScreen(500, 500);
      const look = title.look == null ? -1.2 + Math.sin(this.t * 0.7) * 1.1 : title.look;
      this.kizzy(kx, ky, 2.35, look, this.joy > 0 ? 'happy' : 'calm', 0, 1, true);
    }

    kizzy(x, y, size, angle, mood, cur, next, floor, zoom = false) {
      const g = this.g, k = this.view.scale * size;
      g.save();
      g.translate(x, y);
      g.scale(k, k);
      MZ.drawKizzy(g, {
        angle, t: this.t, mood, mouth: this.mouth, push: this.push, cur, next, floor,
        collar: this.collar, accessory: this.accessory, zoom, aiming: this.showAim && !floor, calm: calm.matches,
        orb: (c, ox, oy, r) => this.drawOrb(c, ox, oy, r, calm.matches ? 0 : this.t * 0.6, angle),
      });
      g.restore();
    }

    board(engine, dt) {
      const g = this.g, v = this.view, k = v.scale, s = engine.s, r = R * k;
      const danger = engine.danger();

      // The gumdrops at the end wake up as the chain gets close.
      const want = s.phase === 'lost' ? (engine.lostDone() ? 0 : 1) : danger;
      this.gape += (want - this.gape) * Math.min(1, dt * 7);
      const accent = MZ.WORLDS[this.level.world].look.accent;
      for (const track of this.tracks) {
        const [x, y] = v.toScreen(track.end.x, track.end.y);
        if (danger > 0 && s.phase === 'play') {
          g.globalAlpha = 0.25 + 0.25 * Math.sin(this.t * (6 + danger * 10));
          g.fillStyle = '#ff1f4f';
          g.beginPath();
          g.arc(x, y, (86 + 20 * Math.sin(this.t * (6 + danger * 10))) * k, 0, 7);
          g.fill();
          g.globalAlpha = 1;
        }
        g.save();
        g.translate(x, y);
        MZ.drawGobbler(g, 64 * k, this.gape, this.t, accent);
        g.restore();
      }

      // Orbs, in two layers so tunnels can sit between them.
      const under = [], over = [], pos = {};
      s.chains.forEach((chain, ci) => {
        const track = this.tracks[ci];
        for (const b of chain.balls) {
          if (b.d < -R) continue;
          let low = b.d < D * 1.4, skip = false;
          for (const [a, z] of track.tunnels) {
            if (b.d > a - D && b.d < z + D) low = true;
            if (b.d > a + D && b.d < z - D) skip = true;
          }
          if (skip) continue;
          track.at(b.d, pos);
          let [x, y] = v.toScreen(pos.x, pos.y);
          if (b.ht != null) {
            const q = (s.t - b.ht) / 0.12;
            if (q < 1) {
              const h = v.toScreen(b.hx, b.hy), e = 1 - (1 - q) * (1 - q);
              x = h[0] + (x - h[0]) * e;
              y = h[1] + (y - h[1]) * e;
            }
          }
          (low ? under : over).push([b, x, y, v.angle(pos.a)]);
        }
      });
      const drawAll = (list) => {
        for (const [, x, y] of list) this.orbs.drawShadow(g, x, y, r);
        for (const [b, x, y, a] of list) this.drawOrb(b.c, x, y, r, b.d / R, a);
        for (const [b, x, y] of list) if (b.p) this.badge(b, x, y, r);
      };
      drawAll(under);
      for (const [x, y, w, h] of this.coverBoxes) g.drawImage(this.covers, x, y, w, h, x, y, w, h);
      drawAll(over);

      if (s.treat) this.fish(s.treat);

      for (const shot of s.shots) {
        const [x, y] = v.toScreen(shot.x, shot.y);
        const a = v.angle(Math.atan2(shot.vy, shot.vx));
        g.save();
        g.translate(x, y);
        g.rotate(a);
        g.scale(k, k);
        g.globalAlpha = 0.72;
        g.lineCap = 'round';
        const trail = shot.rainbow ? RAINBOW : [MZ.COLORS[shot.c].glow];
        g.lineWidth = 44 / trail.length;
        for (let i = 0; i < trail.length; i++) {
          const offset = (i - (trail.length - 1) / 2) * g.lineWidth;
          g.strokeStyle = trail[i];
          g.beginPath();
          g.moveTo(0, offset);
          g.lineTo(shot.rainbow ? -126 + Math.abs(offset) : -90, offset);
          g.stroke();
        }
        if (shot.rainbow) this.sprite(this.orbs.gold, -96, -12, 32);
        g.restore();
        this.drawOrb(shot.rainbow ? MZ.Orbs.RAINBOW : shot.c, x, y, r, this.t * 12, a);
      }

      const [kx, ky] = v.toScreen(...this.level.kizzy);
      const busy = s.phase === 'play', zoom = busy && s.zoom > 0;
      const mood = s.phase === 'lost' ? 'lost' : danger > 0.25 ? 'scared' : this.joy > 0 ? 'happy' : 'calm';
      const cur = zoom ? MZ.Orbs.RAINBOW : s.cur;
      if (zoom) this.halo(kx, ky, k);
      this.kizzy(kx, ky, 1.2, v.angle(s.angle), mood, busy ? cur : null, busy ? s.next : null, false, zoom);

      if (this.sweep != null) { // sparkles race along the cleared track
        this.sweep += dt / 1.3;
        if (this.sweep < 1) {
          for (const track of this.tracks) {
            const p = track.at(this.sweep * track.length), q = v.toScreen(p.x, p.y);
            this.spark(q[0], q[1], Math.floor(this.t * 20) % 6, 4, 260, 26);
          }
        } else this.sweep = null;
      }
    }

    halo(x, y, k) {
      const g = this.g, step = 2 * Math.PI / RAINBOW.length;
      g.save();
      g.translate(x, y);
      g.scale(k, k);
      if (!calm.matches) g.rotate(this.t * 1.35);
      g.lineCap = 'round';
      g.lineWidth = 15;
      for (const color of RAINBOW) {
        g.strokeStyle = color;
        g.beginPath();
        g.arc(0, 0, 127, 0, step);
        g.stroke();
        this.sprite(this.orbs.gold, 132, 0, 31);
        g.rotate(step);
      }
      g.restore();
    }

    guide(engine) {
      const g = this.g, v = this.view, k = v.scale, s = engine.s;
      const hit = engine.preview(), laser = s.aim > 0;
      const reach = hit ? hit.dist : laser ? 2000 : 620;
      const color = hit?.color ?? s.cur;
      const ink = color === 5 ? '#9566b6' : MZ.COLORS[color].css;
      const angle = v.angle(s.angle);

      // The ray ends where the shot makes contact. A short leader points
      // from there to the slot where the moving chain will accept the toy.
      g.save();
      g.translate(...v.toScreen(...this.level.kizzy));
      g.scale(k, k);
      g.rotate(angle);
      if (laser) {
        g.lineCap = 'round';
        g.beginPath();
        g.moveTo(155, 0);
        g.lineTo(reach, 0);
        g.strokeStyle = ink;
        g.lineWidth = 20;
        g.globalAlpha = 0.7;
        g.stroke();
        g.strokeStyle = '#fff';
        g.lineWidth = 7;
        g.globalAlpha = 1;
        g.stroke();
      } else {
        g.strokeStyle = '#fff';
        g.lineWidth = 4;
        const drift = calm.matches ? 0 : (this.t * 110) % 40;
        for (let d = 177 + drift; d < reach - 4; d += 40) {
          g.globalAlpha = hit ? 0.9 : Math.max(0.1, 1 - (d - 175) / 450);
          g.fillStyle = s.zoom > 0 ? RAINBOW[Math.floor(d / 40) % RAINBOW.length] : ink;
          g.beginPath();
          g.arc(d, 0, 9, 0, 7);
          g.fill();
          g.stroke();
        }
      }
      g.restore();
      if (!hit) return;

      const target = hit.treat ? hit : hit.slot;
      const [x, y] = v.toScreen(target.x, target.y);
      const [ax, ay] = v.toScreen(hit.x, hit.y);
      g.save();
      g.translate(x, y);
      g.scale(k, k);
      g.lineCap = g.lineJoin = 'round';
      if (!hit.treat) {
        g.beginPath();
        g.moveTo((ax - x) / k, (ay - y) / k);
        g.lineTo(0, 0);
        g.lineWidth = 12;
        g.strokeStyle = '#411533';
        g.stroke();
        g.lineWidth = 6;
        g.strokeStyle = '#fff';
        g.stroke();
      }
      // Contrast both bright and dark tracks. A tick also works without colour.
      g.beginPath();
      g.arc(0, 0, hit.treat ? 53 : 20, 0, Math.PI * 2);
      g.strokeStyle = '#411533';
      g.lineWidth = 12;
      g.stroke();
      g.strokeStyle = hit.treat ? '#ffdd4f' : '#fff';
      g.lineWidth = 6;
      g.stroke();
      if (!hit.treat) {
        g.fillStyle = hit.match ? '#6affc6' : ink;
        g.fill();
        if (hit.match) {
          g.strokeStyle = '#103848';
          g.lineWidth = 6;
          g.beginPath();
          g.moveTo(-11, 0);
          g.lineTo(-3, 8);
          g.lineTo(11, -8);
          g.stroke();
        }
      }
      g.restore();
    }

    badge(b, x, y, r) {
      const g = this.g, pulse = 1 + 0.08 * Math.sin(this.t * 7);
      if (b.pt < 3 && Math.sin(this.t * 16) < 0) return; // about to expire
      g.save();
      g.translate(x, y);
      g.strokeStyle = '#fff';
      g.lineWidth = r * 0.15;
      g.beginPath();
      g.arc(0, 0, r * 1.16 * pulse, 0, 7);
      g.stroke();
      g.fillStyle = '#fff';
      g.beginPath();
      g.arc(0, 0, r * 0.56, 0, 7);
      g.fill();
      g.scale(r / 38, r / 38);
      g.fillStyle = g.strokeStyle = '#3a1257';
      g.lineWidth = 4.5;
      g.lineCap = g.lineJoin = 'round';
      g.beginPath();
      if (b.p === 'back') {
        for (const o of [-11, 1]) { g.moveTo(o + 10, -9); g.lineTo(o, 0); g.lineTo(o + 10, 9); g.closePath(); }
        g.fill();
      } else if (b.p === 'slow') {
        g.arc(0, 0, 13, 0, 7);
        g.moveTo(0, -7);
        g.lineTo(0, 0);
        g.lineTo(6, 3);
        g.stroke();
      } else if (b.p === 'bomb') {
        for (let i = 0; i < 16; i++) {
          const a = (i * Math.PI) / 8, q = i % 2 ? 7 : 16;
          g.lineTo(Math.cos(a) * q, Math.sin(a) * q);
        }
        g.fill();
      } else {
        g.arc(0, 0, 9, 0, 7);
        for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { g.moveTo(i * 6, j * 6); g.lineTo(i * 15, j * 15); }
        g.stroke();
      }
      g.restore();
    }

    // Kizzy's bonus treat: a golden fish cracker.
    fish(treat) {
      const g = this.g, k = this.view.scale;
      const [x, y] = this.view.toScreen(treat.x, treat.y);
      const pop = Math.min(1, (12 - treat.t) * 5), fade = treat.t < 2.5 && Math.sin(this.t * 14) < 0 ? 0.35 : 1;
      g.save();
      g.translate(x, y + Math.sin(this.t * 3) * 4 * k);
      this.sprite(this.orbs.gold, 0, 0, 82 * k * pop, this.t * 0.5);
      g.globalAlpha = fade;
      g.scale(k * pop, k * pop);
      g.rotate(Math.sin(this.t * 2.4) * 0.16);
      const q = g.createLinearGradient(0, -26, 0, 26);
      q.addColorStop(0, '#fff3a8');
      q.addColorStop(0.5, '#ffc21a');
      q.addColorStop(1, '#ef8200');
      g.fillStyle = q;
      g.strokeStyle = '#b85c00';
      g.lineWidth = 4;
      g.lineJoin = 'round';
      g.beginPath();
      g.moveTo(-40, 0);
      g.bezierCurveTo(-22, -32, 10, -28, 22, -6);
      g.lineTo(44, -22);
      g.quadraticCurveTo(36, 0, 44, 22);
      g.lineTo(22, 6);
      g.bezierCurveTo(10, 28, -22, 32, -40, 0);
      g.closePath();
      g.stroke();
      g.fill();
      g.fillStyle = '#5b2a00';
      g.beginPath();
      g.arc(-22, -5, 4.5, 0, 7);
      g.fill();
      g.strokeStyle = 'rgba(255,255,255,.85)';
      g.lineWidth = 4;
      g.lineCap = 'round';
      g.beginPath();
      g.moveTo(-18, -15);
      g.quadraticCurveTo(-6, -21, 6, -15);
      g.stroke();
      g.restore();
    }

    effects(dt, aimAngle) {
      const g = this.g, v = this.view, k = v.scale;
      const keep = [];
      for (const b of this.bits) {
        b.t += dt;
        const q = b.t / b.life;
        if (q >= 1) continue;
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        keep.push(b);
        if (b.ring) {
          g.globalAlpha = 1 - q;
          g.strokeStyle = b.c;
          g.lineWidth = 12 * k * (1 - q);
          g.beginPath();
          g.arc(b.x, b.y, b.r * (calm.matches ? 0.6 : 0.4 + 0.75 * Math.sqrt(q)), 0, 7);
          g.stroke();
        } else if (b.sprite) {
          b.vx *= 1 - dt * 2.5;
          b.vy += 1380 * k * dt;
          if (b.floor != null && b.y >= b.floor) {
            b.y = b.floor;
            b.floor = null;
            b.vy *= -0.46;
          }
          g.globalAlpha = Math.min(1, (1 - q) * 2.6);
          this.sprite(b.sprite, b.x, b.y, b.r * (1 - q * q * 0.6), b.spin + q * 7);
        } else if (b.paper) {
          g.globalAlpha = q > 0.8 ? (1 - q) * 5 : 1;
          g.save();
          g.translate(b.x + Math.sin(b.t * 4 + b.spin) * 14 * k, b.y);
          g.rotate(b.spin + b.t * 3);
          g.scale(1, Math.cos(b.t * 7 + b.spin));
          g.fillStyle = MZ.COLORS[b.c].css;
          g.fillRect(-b.r, -b.r * 0.6, b.r * 2, b.r * 1.2);
          g.restore();
        } else {
          b.vx *= 1 - 3 * dt;
          b.vy = b.vy * (1 - 3 * dt) + 420 * k * dt;
          g.globalAlpha = 1 - q * q;
          if (b.star) this.sprite(this.orbs.sparks[b.c], b.x, b.y, b.r * (1 - q * 0.6), b.spin + b.t * 3);
          else {
            g.fillStyle = MZ.COLORS[b.c].css;
            g.beginPath();
            g.arc(b.x, b.y, b.r * 0.34 * (1 - q * 0.7), 0, 7);
            g.fill();
          }
        }
      }
      g.globalAlpha = 1;
      this.bits = keep;

      this.notes = this.notes.filter((n) => (n.t += dt) < 1);
      for (const n of this.notes) {
        const size = n.size * k * Math.min(1, 0.4 + n.t * 6);
        const half = size * n.text.length * 0.33;
        const x = Math.max(half, Math.min(v.w - half, n.x));
        this.text(n.text, x, n.y - n.t * 80 * k, size, n.color, n.t > 0.65 ? (1 - n.t) / 0.35 : 1);
      }

      this.banners = this.banners.filter((b) => (b.t += dt) < b.life);
      this.banners.forEach((b, i) => {
        const mid = this.level.loop ? [v.w / 2, v.h / 2] : v.toScreen(500, 800);
        const kiz = v.toScreen(this.level.kizzy[0], this.level.kizzy[1]);
        const up = Math.abs(mid[1] - kiz[1]) < 260 * k ? -230 * k : 0; // keep off Kizzy
        const grow = calm.matches ? 1 : b.t < 0.14 ? b.t / 0.14 : 1 + 0.12 * Math.max(0, 1 - (b.t - 0.14) * 6);
        const size = Math.min((aimAngle == null ? 118 : 68) * k, (v.wide ? 1500 : 940) * k / (b.text.length * 0.68)) * grow;
        // While aiming, tuck banners along the opposite edge of the board.
        const side = Math.sin(aimAngle) > 0 ? -1 : 1;
        const y = aimAngle == null ? mid[1] + up - i * 120 * k : mid[1] + side * ((v.wide ? 440 : 740) - i * 82) * k;
        this.text(b.text, mid[0], y, size, b.color, b.t > b.life - 0.3 ? (b.life - b.t) / 0.3 : 1);
      });
    }
  }

  // A still of a level a few seconds in, for the level browser.
  let painter = null;
  MZ.poster = function (id, width, height, collar = 0, accessory = 0) {
    painter = painter || new Renderer(document.createElement('canvas'), document.createElement('canvas'));
    painter.collar = collar;
    painter.accessory = accessory;
    const e = new MZ.Engine(id, { seed: id + 1 }), pad = Math.min(width, height) * 0.035;
    e.s.powerIn = e.s.treatIn = 1e9;
    for (let i = 0; i < 240; i++) e.update(1 / 60);
    painter.layout(e.level, e.tracks, { left: pad, top: pad, width: width - 2 * pad, height: height - 2 * pad }, { width, height });
    painter.t = 1; // eyes open
    painter.drawFrame(0, e);
    const { w, h } = painter.view, c = MZ.makeCanvas(w, h), g = c.getContext('2d');
    g.drawImage(painter.ground, 0, 0);
    g.drawImage(painter.canvas, 0, 0);
    return c;
  };

  MZ.Renderer = Renderer;
  MZ.TITLE = TITLE;
  MZ.titleTracks = () => (titleTracks = titleTracks || [new MZ.Track({ points: ringPoints, smooth: 4 })]);
})(window);
