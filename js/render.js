// Draws a running game. Two stacked canvases: the ground is painted once, and
// only the moving things are redrawn each frame.
(function (root) {
  const MZ = (root.MZ = root.MZ || {});
  const { R, D } = MZ;
  const FONT = 'Fraunces, Georgia, serif';
  const calm = root.matchMedia ? root.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
  const MAX_BITS = 420;
  const RAINBOW = ['#ff2978', '#ffcb28', '#56f5ac', '#2bc2ff', '#a15dff'];
  const POWERS = {
    back: 'Rewind!', slow: 'Slow down!', bomb: 'Boom!', aim: 'Laser eyes!',
    swipe: 'Paw swipe!', rainbow: 'Rainbow!', tuna: 'Tuna!', shield: 'Shield up!',
    feather: 'Feather!', magnet: 'Magnet!',
  };

  const paw = new Path2D('M-10 8 C-10 4 -4 -3 0 -3 C4 -3 10 4 10 8 Q10 14 0 11 Q-10 14 -10 8 Z');
  for (const [x, y] of [[-12, -3], [-5, -11], [5, -11], [12, -3]]) {
    paw.moveTo(x + 3.6, y);
    paw.ellipse(x, y, 3.6, 4.8, 0, 0, Math.PI * 2);
  }
  const shield = new Path2D('M0 -15 Q7 -10 13 -10 V-3 Q13 9 0 16 Q-13 9 -13 -3 V-10 Q-7 -10 0 -15Z');
  const fish = new Path2D('M-16 0 Q-5 -17 7 -4 L16 -11 V11 L7 4 Q-5 17 -16 0Z');
  const feather = new Path2D('M-11 10 Q-11 -14 14 -15 Q15 -7 12 -3 L6 -2 L10 1 Q5 9 -11 10 Z');
  const magnet = new Path2D('M-10 -11 V2 A10 10 0 0 0 10 2 V-11');
  const ice = new Path2D('M-35 -14 L-17 -36 H15 L36 -19 L37 13 L16 36 H-13 L-36 17Z');
  const gem = new Path2D('M-20 -3 L-11 -13 H11 L20 -3 L0 15Z');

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
      this.chuteOpen = 0;
      this.showAim = false;
      this.settings = {};
      this.idle = this.hold = 0;
      this.collar = 0;
      this.accessory = 0;
    }

    get reduced() { return calm.matches || !!this.settings.reduced; }
    get quiet() { return this.reduced || !!this.settings.battery; }
    get particles() { return this.settings.particles === 'off' ? 0 : this.quiet || this.settings.particles === 'low' ? 1 : 2; }

    // rect: the area (CSS pixels) the board must fit in. size: the whole
    // picture, if that isn't the screen.
    layout(level, tracks, rect, size) {
      const { width: cw, height: ch } = size || this.canvas.getBoundingClientRect();
      const groundHeight = size ? ch : this.ground.getBoundingClientRect().height;
      let dpr = Math.min(size ? 2 : 3, root.devicePixelRatio || 1);
      dpr = Math.min(dpr, Math.sqrt(4.2e6 / Math.max(1, cw * groundHeight)));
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
      const groundH = Math.round(groundHeight * dpr);
      const key = [level.id, view.w, view.h, groundH, ox.toFixed(1), oy.toFixed(1), k.toFixed(4)].join();
      this.level = level;
      this.tracks = tracks;
      if (key === this.key) return;
      this.view = view;
      this.swipe = null;
      this.key = key;
      this.canvas.width = this.ground.width = view.w;
      this.canvas.height = view.h;
      this.ground.height = groundH;
      this.ground.getContext('2d').drawImage(MZ.paintGround(level, tracks, view, groundH), 0, 0);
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
      if (!this.particles || this.reduced) return;
      if (this.particles === 1) n = Math.ceil(n / 4);
      for (let i = 0; i < n && this.bits.length < MAX_BITS; i++) {
        const a = Math.random() * 7, v = (0.25 + Math.random()) * power * k;
        this.bits.push({
          x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, c: color, t: 0,
          life: 0.35 + Math.random() * 0.5, r: (size || 22) * (0.5 + Math.random()) * k, spin: Math.random() * 6, star: Math.random() < 0.55,
        });
      }
    }
    ring(x, y, color, size) {
      if (this.particles && this.bits.length < MAX_BITS) this.bits.push({ ring: true, x, y, vx: 0, vy: 0, c: color, t: 0, life: 0.4, r: size * this.view.scale });
    }
    burst(x, y, color, depth = 0) {
      const k = this.view.scale;
      this.ring(x, y, MZ.COLORS[color].css, 62);
      if (!this.particles || this.reduced) return;
      const start = Math.random() * Math.PI * 2;
      // The curls scatter quickly, the heavier tufts arc down and bounce.
      const count = this.particles === 1 ? 2 : 6 + Math.min(6, depth * 2);
      for (let i = 0; i < count && this.bits.length < MAX_BITS; i++) {
        const tuft = i % 3 === 0;
        const a = start + (i + Math.random() * 0.4) * Math.PI * 2 / count;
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
      if (!this.particles || this.reduced) return;
      const count = this.particles === 1 ? 22 : 110;
      for (let i = 0; i < count && this.bits.length < MAX_BITS; i++) {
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
        case 'shoot': this.mouth = 1; this.push = 1; this.hold = 0; break;
        case 'land': this.spark(at[0], at[1], ev.c, 4, 170, 14); break;
        case 'free':
          this.ring(...at, '#fff', 75);
          this.spark(...at, ev.kind === 'frozen' ? 1 : 2, 10, 210, 18);
          break;
        case 'powerShown':
        case 'special':
          if (at) this.ring(...at, '#fff7ad', 66);
          break;
        case 'pop':
          if (ev.hidden) break;
          this.burst(at[0], at[1], ev.c, ev.depth);
          break;
        case 'match':
          this.note(at[0], at[1], '+' + ev.points, css(ev.c), 44 + Math.min(40, ev.points / 12));
          if (ev.depth) {
            this.joy = 1.4;
            this.banner(`Combo x${ev.depth + 1}!`, css(ev.c));
            this.ring(...at, '#fff5a9', 98 + 26 * Math.min(5, ev.depth));
            this.spark(...at, 2, 8 + Math.min(24, 5 * ev.depth), 540, 36);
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
            this.shake = this.quiet ? 0 : 1;
            this.spark(at[0], at[1], 2, 40, 760, 40);
            this.ring(at[0], at[1], '#ffcd0a', 260);
          } else if (ev.kind === 'swipe') this.swipe = { at, t: 0 };
          else if (ev.kind === 'rainbow') RAINBOW.forEach((color, i) => this.ring(...at, color, 185 + i * 22));
          this.banner(POWERS[ev.kind] || 'Power up!', '#ff3f86', 0.9);
          break;
        case 'rewind':
          if (ev.shield) this.banner('Shield save!', '#057cac', 1.2);
          break;
        case 'zoom':
        case 'superZoom':
        case 'megaZoom':
          this.banner({ zoom: 'Zoomies!', superZoom: 'Super Zoomies!', megaZoom: 'Mega Zoomies!' }[ev.type], '#9c32ec', 1.2);
          if (ev.type === 'megaZoom' && at) this.swipe = { at, t: 0 };
          this.ring(...this.view.toScreen(...this.level.kizzy), '#fff6b0', 192);
          if (ev.type !== 'zoom') RAINBOW.forEach((_, i) => this.spark(...this.view.toScreen(...this.level.kizzy), i, 7, 620, 32));
          break;
        case 'full': this.joy = 2.5; this.banner('KizZoomah!', '#ff2f8e', 2); this.confetti(); break;
        case 'round': this.joy = 2; this.banner(`Round ${ev.n}!`, '#ff2f8e', 1.8); this.confetti(); break;
        case 'won':
          this.joy = 9;
          this.sweep = this.quiet || !this.particles ? null : 0;
          this.confetti();
          break;
        case 'lost': this.shake = this.quiet ? 0 : 1; break;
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
      g.strokeStyle = this.settings.contrast ? '#220e3d' : color;
      g.lineWidth = size * 0.24;
      g.strokeText(str, x, y + size * 0.05);
      g.fillStyle = '#fff';
      g.fillText(str, x, y);
      g.globalAlpha = 1;
    }

    drawOrb(c, x, y, r, roll, a, squeeze = 0) {
      const still = this.quiet;
      this.orbs.draw(this.g, c, x, y, r, still ? 0 : roll, still ? 0 : a,
        still ? 0 : this.t, still ? 0 : squeeze, this.settings.contrast, this.particles > 0);
    }

    drawFrame(dt, engine, title) {
      const g = this.g, v = this.view, k = v.scale;
      this.t += dt;
      this.hold = this.showAim && !title ? this.hold + dt : 0;
      this.mouth = Math.max(0, this.mouth - dt * 5);
      this.push = Math.max(0, this.push - dt * 8);
      this.joy = Math.max(0, this.joy - dt);
      this.shake = Math.max(0, this.shake - dt * 2.4);
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.clearRect(0, 0, v.w, v.h);
      if (this.shake > 0 && !this.quiet) g.translate(Math.sin(this.t * 71) * this.shake * 16 * k, Math.cos(this.t * 83) * this.shake * 16 * k);

      if (!this.level.loop) {
        const active = this.settings.environments !== false && !this.quiet;
        MZ.drawEnvironment(g, this.level, v, active ? this.t : 0);
      }
      if (this.particles === 2 && !this.settings.contrast) for (const [x, y, p, per] of this.twinkles) {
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

    titleScene({ ring, look, aiming }) {
      const v = this.view, k = v.scale, g = this.g;
      const { radius, size, kizzy } = MZ.TITLE;
      const [x, y] = v.toScreen(...kizzy);
      const target = aiming ? ring.target(look) : -1;
      ring.slots.forEach(({ color, refill }, i) => {
        const a = ring.angle(i);
        const px = x + Math.cos(a) * radius * k, py = y + Math.sin(a) * radius * k;
        const r = R * k * (1 - refill);
        if (r > 0) {
          this.orbs.drawShadow(g, px, py, r);
          this.drawOrb(color, px, py, r, a * radius / R, a + Math.PI / 2);
        }
        if (i === target) {
          g.beginPath();
          g.arc(px, py, 42 * k, 0, Math.PI * 2);
          g.strokeStyle = '#fff';
          g.lineWidth = 7 * k;
          g.stroke();
        }
      });
      const shot = ring.shot;
      this.look = shot ? ring.angle(shot.index) : look ?? 2.22;
      this.kizzy(x, y, size, this.look, this.joy > 0 ? 'happy' : 'calm',
        shot ? null : ring.current, shot ? ring.current : ring.next, true, { aiming });
      if (shot) {
        const start = MZ.HOLD * size / 1.2;
        const distance = (start + (radius - start) * shot.progress) * k;
        const r = R * k * (1 + (size / 1.2 - 1) * (1 - shot.progress));
        this.drawOrb(shot.color, x + Math.cos(this.look) * distance, y + Math.sin(this.look) * distance,
          r, shot.progress * Math.PI, this.look);
      }
    }

    kizzy(x, y, size, angle, mood, cur, next, floor, cues = {}) {
      const g = this.g, k = this.view.scale * size;
      g.save();
      g.translate(x, y);
      g.scale(k, k);
      MZ.drawKizzy(g, {
        angle, t: this.t, mood, mouth: this.mouth, push: this.push, cur, next, floor,
        collar: this.collar, accessory: this.accessory, aiming: this.showAim && !floor, calm: !!this.quiet,
        idle: floor ? this.idle : 0, hold: this.hold, ...cues,
        orb: (c, ox, oy, r) => this.drawOrb(c, ox, oy, r, this.t * 0.6, angle),
      });
      g.restore();
    }

    board(engine, dt) {
      const g = this.g, v = this.view, k = v.scale, s = engine.s, r = R * k;
      const danger = engine.danger();
      const [cx, cy] = this.level.kizzy, [kx, ky] = v.toScreen(cx, cy);
      let nearest = 260 * 260;
      const still = this.quiet, t = still ? 0 : this.t;

      // The candy chute opens wider as the chain approaches.
      const want = s.phase === 'lost' ? (engine.lostDone() ? 0 : 1) : danger;
      this.chuteOpen += (want - this.chuteOpen) * Math.min(1, dt * 7);
      const accent = MZ.WORLDS[this.level.world].look.accent;
      for (const track of this.tracks) {
        const [x, y] = v.toScreen(track.end.x, track.end.y);
        if (danger > 0 && s.phase === 'play') {
          const pulse = Math.sin(t * (6 + danger * 10));
          g.globalAlpha = 0.25 + 0.25 * pulse;
          g.fillStyle = '#ff1f4f';
          g.beginPath();
          g.arc(x, y, (86 + 20 * pulse) * k, 0, 7);
          g.fill();
          g.globalAlpha = 1;
        }
        g.save();
        g.translate(x, y);
        MZ.drawChute(g, 64 * k, this.chuteOpen, t, accent);
        if (s.shield) {
          g.scale(k, k);
          g.beginPath();
          g.arc(0, 0, 74 + 3 * Math.sin(t * 5), 0, 7);
          g.fillStyle = 'rgba(79,225,255,.26)';
          g.fill();
          g.strokeStyle = '#09789f';
          g.lineWidth = 10;
          g.stroke();
          g.strokeStyle = '#cbffff';
          g.lineWidth = 5;
          g.stroke();
          g.translate(0, 61);
          g.scale(1.6, 1.6);
          g.lineWidth = 3;
          g.fillStyle = '#09789f';
          g.fill(shield);
          g.stroke(shield);
        }
        g.restore();
      }

      // Orbs, in two layers so tunnels can sit between them.
      const under = [], over = [], pos = {};
      s.chains.forEach((chain, ci) => {
        const track = this.tracks[ci];
        const impacts = still ? [] : chain.balls.filter(b => b.ht != null && s.t - b.ht < 0.5);
        for (const b of chain.balls) {
          if (b.d < -R) continue;
          let low = b.d < D * 1.4, skip = false;
          for (const [a, z] of track.tunnels) {
            if (b.d > a - D && b.d < z + D) low = true;
            if (b.d > a + D && b.d < z - D) skip = true;
          }
          if (skip) continue;
          track.at(b.d, pos);
          nearest = Math.min(nearest, (pos.x - cx) ** 2 + (pos.y - cy) ** 2);
          let [x, y] = v.toScreen(pos.x, pos.y);
          if (b.ht != null) {
            const q = (s.t - b.ht) / 0.12;
            if (q < 1) {
              const h = v.toScreen(b.hx, b.hy), e = 1 - (1 - q) * (1 - q);
              x = h[0] + (x - h[0]) * e;
              y = h[1] + (y - h[1]) * e;
            }
          }
          // A short compression wave travels outward from an insertion. Its
          // displacement stays in the yarn, never in the collision positions.
          let squeeze = 0;
          for (const impact of impacts) {
            const steps = Math.abs(b.d - impact.d) / D;
            const age = s.t - impact.ht - steps * 0.04;
            if (steps > 5 || age < 0 || age > 0.3) continue;
            squeeze += Math.sin(age * 32) * 0.36 * Math.exp(-age * 10 - steps * 0.24);
          }
          (low ? under : over).push([b, x, y, v.angle(pos.a), Math.min(0.25, squeeze)]);
        }
      });
      const drawAll = (list) => {
        for (const [, x, y] of list) this.orbs.drawShadow(g, x, y, r);
        for (const [b, x, y, a, squeeze] of list) {
          const c = b.special === 'wild' ? MZ.Orbs.RAINBOW : b.special === 'mystery' ? MZ.Orbs.MYSTERY : b.c;
          this.drawOrb(c, x, y, r, b.d / R, a, squeeze);
        }
        for (const [b, x, y, a] of list) {
          if (b.special) this.special(b, x, y, r, a);
          if (b.p) this.badge(b, x, y, r, a);
        }
      };
      drawAll(under);
      for (const [x, y, w, h] of this.coverBoxes) g.drawImage(this.covers, x, y, w, h, x, y, w, h);
      drawAll(over);

      if (s.treat) this.fish(s.treat);

      for (const shot of s.shots) {
        const [x, y] = v.toScreen(shot.x, shot.y);
        const a = v.angle(Math.atan2(shot.vy, shot.vx));
        const distance = (shot.x - cx) ** 2 + (shot.y - cy) ** 2;
        nearest = Math.min(nearest, distance);
        if (!still && this.particles) this.trail(shot, x, y, a);
        this.drawOrb(shot.rainbow ? MZ.Orbs.RAINBOW : shot.c, x, y, r, Math.sqrt(distance) / (R * 3), a, -0.10);
      }

      const busy = s.phase === 'play', zoom = busy && s.zoom > 0;
      const mood = s.phase === 'lost' ? 'lost' : danger > 0.25 ? 'scared' : this.joy > 0 ? 'happy' : 'calm';
      const cur = zoom ? MZ.Orbs.RAINBOW : s.cur;
      if (zoom) this.halo(kx, ky, k, s.zoomStage);
      this.kizzy(kx, ky, 1.2, v.angle(s.angle), mood, busy ? cur : null, busy ? s.next : null, false, {
        zoom, zoomStage: s.zoomStage, danger, near: 1 - Math.sqrt(nearest) / 260,
        won: s.phase === 'won' ? s.phaseT : undefined,
        worldClear: s.phase === 'won' && this.level.stage === 2,
      });
      // Timed powers stay opposite the loaded pom, clear of the aim guide.
      if (busy && (s.magnet > 0 || s.feather > 0)) {
        const angle = v.angle(s.angle) + Math.PI;
        if (s.magnet > 0) this.timer(kx, ky, angle - 0.29, 'magnet', s.magnet / 10);
        if (s.feather > 0) this.timer(kx, ky, angle + 0.29, 'feather', s.feather / 6);
      }
      if (this.swipe) this.pawSwipe(dt, kx, ky);

      if (this.sweep != null && dt > 0) { // sparkles race along the cleared track
        this.sweep += dt / 1.3;
        if (this.sweep < 1) {
          for (const track of this.tracks) {
            const p = track.at(this.sweep * track.length), q = v.toScreen(p.x, p.y);
            this.spark(q[0], q[1], Math.floor(this.t * 20) % 6, 4, 260, 26);
          }
        } else {
          this.sweep = null;
          this.ring(kx, ky, '#ffdd50', 225);
          this.spark(kx, ky, 2, 32, 650, 42);
        }
      }
    }

    trail(shot, x, y, a) {
      const g = this.g, k = this.view.scale;
      g.save();
      g.translate(x, y);
      g.rotate(a);
      g.scale(k, k);
      const colors = shot.rainbow ? RAINBOW : [MZ.COLORS[shot.c].glow];
      const length = shot.rainbow ? 144 : 106;
      for (let i = 0; i < colors.length; i++) {
        const offset = (i / colors.length - 0.5) * 44;
        const dye = g.createLinearGradient(0, 0, -length, 0);
        dye.addColorStop(0, colors[i]);
        dye.addColorStop(1, colors[i] + '00');
        g.fillStyle = dye;
        g.beginPath();
        g.moveTo(0, offset);
        g.lineTo(0, offset + 44 / colors.length);
        g.lineTo(-length, offset * 0.3);
        g.fill();
      }
      if (this.particles === 2) for (let i = 0; i < 4; i++) {
        const q = (this.t * 4 + i / 4) % 1;
        const y = Math.sin(shot.id + i * 7 + q * 9) * (14 + q * 12);
        g.globalAlpha = 1 - q;
        this.sprite(i % 2 ? this.orbs.gold : this.orbs.threads[shot.c], -32 - length * q, y, i % 2 ? 21 : 12, q * 6);
      }
      g.restore();
    }

    pawSwipe(dt, x, y) {
      const g = this.g, k = this.view.scale, [tx, ty] = this.swipe.at;
      const q = (this.swipe.t += dt) / 0.42;
      if (q >= 1 || this.quiet) { this.swipe = null; return; }
      g.save();
      g.translate(tx, ty);
      g.rotate(Math.atan2(ty - y, tx - x) + Math.PI / 2);
      g.scale(k, k);
      g.globalAlpha = Math.min(1, (1 - q) * 2);
      g.lineCap = 'round';
      for (const i of [-1, 0, 1]) {
        g.beginPath();
        g.moveTo(-90, 107 + i * 36);
        g.quadraticCurveTo(55, 65 + i * 36, 126, -119 + i * 36);
        g.strokeStyle = '#ff6fa5';
        g.lineWidth = 17;
        g.stroke();
        g.strokeStyle = '#fff';
        g.lineWidth = 9;
        g.stroke();
      }
      g.translate(210 * q - 90, 110 - 225 * q * q);
      g.scale(3, 3);
      g.lineWidth = 3;
      g.stroke(paw);
      g.fillStyle = '#ff5a9c';
      g.fill(paw);
      g.restore();
    }

    halo(x, y, k, stage) {
      const g = this.g, step = 2 * Math.PI / RAINBOW.length;
      g.save();
      g.translate(x, y);
      g.scale(k, k);
      if (!this.quiet) g.rotate(this.t * 1.35);
      g.lineCap = 'round';
      g.lineWidth = 15;
      for (const color of RAINBOW) {
        g.strokeStyle = color;
        g.beginPath();
        g.arc(0, 0, 127, 0, step);
        g.stroke();
        if (stage >= 2) {
          g.lineWidth = 6;
          g.beginPath();
          g.arc(0, 0, 150, 0.08, step - 0.08);
          g.stroke();
          g.lineWidth = 15;
        }
        if (stage === 3) {
          g.save();
          g.translate(171, 0);
          g.fillStyle = '#fff8bb';
          g.fill(paw);
          g.restore();
        }
        if (this.particles) this.sprite(this.orbs.gold, 132, 0, 31);
        g.rotate(step);
      }
      g.restore();
    }

    guide(engine) {
      const g = this.g, v = this.view, k = v.scale, s = engine.s;
      const enhanced = this.settings.enhancedAim !== false;
      const hit = enhanced ? engine.preview() : null, laser = s.aim > 0;
      const reach = hit ? hit.dist : laser || enhanced ? 2000 : 620;
      const color = hit?.color ?? s.cur;
      const ink = color === 5 ? '#9566b6' : MZ.COLORS[color].css;
      const angle = v.angle(s.angle);

      // The ray ends where the shot makes contact. A short leader points
      // from there to the slot where the moving chain will accept the toy.
      g.save();
      g.translate(...v.toScreen(...this.level.kizzy));
      g.scale(k, k);
      g.rotate(angle);
      if (s.feather > 0) {
        for (const angle of [-0.14, 0.14]) {
          g.save();
          g.rotate(angle);
          g.setLineDash([16, 18]);
          g.beginPath();
          g.moveTo(158, 0);
          g.lineTo(Math.min(580, reach), 0);
          g.strokeStyle = '#3a1257';
          g.lineWidth = 9;
          g.stroke();
          g.strokeStyle = '#fff';
          g.lineWidth = 5;
          g.stroke();
          g.restore();
        }
      }
      if (laser || this.settings.contrast) {
        g.lineCap = 'round';
        g.beginPath();
        g.moveTo(155, 0);
        g.lineTo(reach, 0);
        g.strokeStyle = this.settings.contrast || enhanced ? '#28143c' : ink;
        g.lineWidth = laser ? 20 : 14;
        g.globalAlpha = this.settings.contrast ? 1 : 0.7;
        g.stroke();
        g.strokeStyle = '#fff';
        g.lineWidth = 7;
        g.globalAlpha = 1;
        g.stroke();
      } else {
        g.strokeStyle = '#fff';
        g.lineWidth = 4;
        const drift = this.quiet ? 0 : (this.t * 110) % 40;
        for (let d = 177 + drift; d < reach - 4; d += 40) {
          g.globalAlpha = hit ? 0.9 : enhanced ? 0.75 : Math.max(0.1, 1 - (d - 175) / 450);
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
      if (!hit.treat) g.scale(1.55, 1.55);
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

    special(b, x, y, r, a = 0) {
      const g = this.g;
      g.save();
      g.translate(x, y);
      g.scale(r / 38, r / 38);
      g.lineJoin = g.lineCap = 'round';
      if (b.special === 'tangled') {
        g.beginPath();
        for (const a of [-0.74, 0.59]) {
          g.moveTo(40 * Math.cos(a), 40 * Math.sin(a));
          g.ellipse(0, 0, 40, 20, a, 0, Math.PI * 2);
        }
        g.strokeStyle = '#582440';
        g.lineWidth = 8;
        g.stroke();
        g.strokeStyle = '#ffe2ae';
        g.lineWidth = 4;
        g.stroke();
      } else if (b.special === 'frozen') {
        g.fillStyle = '#cfffff44';
        g.fill(ice);
        g.lineWidth = 9;
        g.strokeStyle = '#0464b8';
        g.stroke(ice);
        g.lineWidth = 5;
        g.strokeStyle = '#dbffff';
        g.stroke(ice);
        g.translate(31 * Math.sin(a), -31 * Math.cos(a));
        g.beginPath();
        for (let i = 0; i < 3; i++) {
          g.moveTo(-14, 0);
          g.lineTo(14, 0);
          g.rotate(Math.PI / 3);
        }
        g.lineWidth = 9;
        g.strokeStyle = '#0464b8';
        g.stroke();
        g.lineWidth = 4;
        g.strokeStyle = '#fff';
        g.stroke();
      } else if (b.special === 'linked') {
        g.translate(30 * Math.sin(a), -30 * Math.cos(a));
        g.beginPath();
        for (const side of [-1, 1]) {
          const x = side * (b.freed ? 17 : 9);
          g.moveTo(x + 12, 0);
          g.ellipse(x, 0, 12, 9, 0, 0, Math.PI * 2);
        }
        g.strokeStyle = '#412252';
        g.lineWidth = 11;
        g.stroke();
        g.strokeStyle = b.freed ? '#92ffca' : '#ffdb42';
        g.lineWidth = 5;
        g.stroke();
      } else if (b.special === 'diamond') {
        g.translate(29 * Math.sin(a), -29 * Math.cos(a));
        g.fillStyle = '#90efff';
        g.fill(gem);
        g.strokeStyle = '#330959';
        g.lineWidth = 5;
        g.stroke(gem);
        g.strokeStyle = '#fff';
        g.lineWidth = 3;
        g.beginPath();
        g.moveTo(-16, -3); g.lineTo(16, -3);
        g.moveTo(-6, -9); g.lineTo(0, 10); g.lineTo(6, -9);
        g.stroke();
      }
      g.restore();
    }

    timer(kx, ky, a, power, fraction) {
      const k = this.view.scale, g = this.g;
      const x = kx + Math.cos(a) * 127 * k, y = ky + Math.sin(a) * 127 * k;
      g.save();
      g.translate(x, y);
      g.scale(k * 1.4, k * 1.4);
      this.icon(power);
      g.strokeStyle = '#ffbc19';
      g.lineWidth = 4;
      g.beginPath();
      g.arc(0, 0, 23, -Math.PI / 2, -Math.PI / 2 + fraction * 2 * Math.PI);
      g.stroke();
      g.restore();
    }

    badge(b, x, y, r, a = 0) {
      const t = this.quiet ? 0 : this.t;
      const g = this.g, pulse = 1 + 0.065 * Math.sin(t * (b.pt < 3 ? 12 : 6));
      g.save();
      g.translate(x, y);
      g.strokeStyle = b.pt < 3 ? '#ffe049' : '#fff';
      g.lineWidth = r * 0.12;
      g.beginPath();
      g.arc(0, 0, r * 1.06 * pulse, 0, 7);
      g.stroke();
      // Keep the matching mark uncovered, even when motion is disabled.
      g.translate(r * 0.95 * Math.sin(a), -r * 0.95 * Math.cos(a));
      g.scale(r / 38, r / 38);
      this.icon(b.p);
      g.restore();
    }

    icon(power) {
      const g = this.g;
      g.fillStyle = '#fff';
      g.strokeStyle = '#3a1257';
      g.lineWidth = 3;
      g.beginPath();
      g.arc(0, 0, 20, 0, 7);
      g.fill();
      g.stroke();
      g.fillStyle = g.strokeStyle = '#3a1257';
      g.lineWidth = 4.5;
      g.lineCap = g.lineJoin = 'round';
      g.beginPath();
      if (power === 'back') {
        for (const o of [-11, 1]) { g.moveTo(o + 10, -9); g.lineTo(o, 0); g.lineTo(o + 10, 9); g.closePath(); }
        g.fill();
      } else if (power === 'slow') {
        g.arc(0, 0, 13, 0, 7);
        g.moveTo(0, -7);
        g.lineTo(0, 0);
        g.lineTo(6, 3);
        g.stroke();
      } else if (power === 'bomb') {
        for (let i = 0; i < 16; i++) {
          const a = (i * Math.PI) / 8, q = i % 2 ? 7 : 16;
          g.lineTo(Math.cos(a) * q, Math.sin(a) * q);
        }
        g.fill();
      } else if (power === 'swipe') g.fill(paw);
      else if (power === 'rainbow') {
        g.lineWidth = 5;
        for (const [i, c] of ['#e62a69', '#ffa812', '#1489af'].entries()) {
          g.beginPath();
          g.strokeStyle = c;
          g.arc(0, 7, 15 - i * 5, Math.PI, 2 * Math.PI);
          g.stroke();
        }
      } else if (power === 'tuna') g.fill(fish);
      else if (power === 'shield') g.fill(shield);
      else if (power === 'feather') {
        g.fill(feather);
        g.moveTo(-13, 13); g.lineTo(-6, 6);
        g.stroke();
        g.strokeStyle = '#fff';
        g.lineWidth = 2;
        g.beginPath();
        g.moveTo(-7, 6); g.lineTo(9, -9);
        g.stroke();
      } else if (power === 'magnet') {
        g.lineWidth = 7;
        g.stroke(magnet);
        g.strokeStyle = '#ef457e';
        g.moveTo(10, -11); g.lineTo(10, -7);
        g.moveTo(-10, -11); g.lineTo(-10, -7);
        g.stroke();
      } else {
        g.arc(0, 0, 9, 0, 7);
        for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { g.moveTo(i * 6, j * 6); g.lineTo(i * 15, j * 15); }
        g.stroke();
      }
    }

    // Kizzy's bonus treat: a golden fish cracker.
    fish(treat) {
      const g = this.g, k = this.view.scale;
      const [x, y] = this.view.toScreen(treat.x, treat.y);
      const t = this.quiet ? 0 : this.t;
      const pop = this.quiet ? 1 : Math.min(1, (12 - treat.t) * 5), fade = treat.t < 2.5 && Math.sin(t * 14) < 0 ? 0.35 : 1;
      g.save();
      g.translate(x, y + Math.sin(t * 3) * 4 * k);
      if (this.particles) this.sprite(this.orbs.gold, 0, 0, 82 * k * pop, t * 0.5);
      g.globalAlpha = fade;
      g.scale(k * pop, k * pop);
      g.rotate(Math.sin(t * 2.4) * 0.16);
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
        if (!this.particles || (this.reduced && !b.ring)) continue;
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
          g.arc(b.x, b.y, b.r * (this.reduced ? 0.6 : 0.4 + 0.75 * Math.sqrt(q)), 0, 7);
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
        const size = n.size * k * (this.reduced ? 1 : Math.min(1, 0.4 + n.t * 6));
        const half = size * n.text.length * 0.33;
        const x = Math.max(half, Math.min(v.w - half, n.x));
        this.text(n.text, x, n.y - (this.reduced ? 0 : n.t * 80 * k), size, n.color, n.t > 0.65 ? (1 - n.t) / 0.35 : 1);
      }

      this.banners = this.banners.filter((b) => (b.t += dt) < b.life);
      this.banners.forEach((b, i) => {
        const mid = this.level.loop ? [v.w / 2, v.h / 2] : v.toScreen(500, 800);
        const kiz = v.toScreen(this.level.kizzy[0], this.level.kizzy[1]);
        const up = Math.abs(mid[1] - kiz[1]) < 260 * k ? -230 * k : 0; // keep off Kizzy
        const grow = this.reduced ? 1 : b.t < 0.14 ? b.t / 0.14 : 1 + 0.12 * Math.max(0, 1 - (b.t - 0.14) * 6);
        const size = Math.min((aimAngle == null ? 118 : 68) * k, (v.wide ? 1500 : 940) * k / (b.text.length * 0.68)) * grow;
        // While aiming, tuck banners along the opposite edge of the board.
        const side = Math.sin(aimAngle) > 0 ? -1 : 1;
        const y = aimAngle == null ? mid[1] + up - i * 120 * k : mid[1] + side * ((v.wide ? 440 : 740) - i * 82) * k;
        this.text(b.text, mid[0], y, size, b.color, b.t > b.life - 0.3 ? (b.life - b.t) / 0.3 : 1);
      });
    }
  }

  // Settings use the same silhouettes as the toys on the board.
  let stamps;
  MZ.stamp = function (kind) {
    const c = MZ.makeCanvas(96, 96);
    stamps ||= new Renderer(null, c);
    stamps.g = c.getContext('2d');
    stamps.orbs ||= new MZ.Orbs(32);
    const color = kind === 'wild' ? MZ.Orbs.RAINBOW : kind === 'mystery' ? MZ.Orbs.MYSTERY : 0;
    const power = Object.hasOwn(POWERS, kind), y = power ? 55 : 49, r = power ? 32 : 38;
    stamps.drawOrb(color, 48, y, r, 0, 0);
    if (power) stamps.badge({ p: kind }, 48, y, r);
    else stamps.special({ special: kind }, 48, y, r);
    return c;
  };

  // Share the expensive ground, cover and sprite caches. Only the visible
  // card needs to call animate, and inactive cards keep their last frame.
  let painter = null;
  MZ.poster = function (id, width, height, collar = 0, accessory = 0, settings = {}) {
    painter = painter || new Renderer(document.createElement('canvas'), document.createElement('canvas'));
    const pad = Math.min(width, height) * 0.035;
    const rect = { left: pad, top: pad, width: width - 2 * pad, height: height - 2 * pad };
    const make = () => {
      const e = new MZ.Engine(id, { seed: id + 1, settings });
      e.s.powerIn = e.s.treatIn = e.s.specialIn = 1e9;
      for (let i = 0; i < 240; i++) e.update(1 / 60);
      return e;
    };
    let e = make(), elapsed = 0, t = 1;
    const c = MZ.makeCanvas(1, 1), g = c.getContext('2d');
    const draw = () => {
      painter.collar = collar;
      painter.accessory = accessory;
      painter.settings = settings;
      painter.layout(e.level, e.tracks, rect, { width, height });
      painter.t = t;
      painter.drawFrame(0, e);
      const { w, h } = painter.view;
      if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
      g.drawImage(painter.ground, 0, 0);
      g.drawImage(painter.canvas, 0, 0);
    };
    draw();
    c.animate = (dt) => {
      if (settings.reduced || settings.battery || calm.matches) return;
      elapsed += dt;
      if (elapsed < 1 / 24) return;
      t += elapsed;
      e.update(elapsed * 0.7);
      e.drain();
      if (e.danger() > 0) e = make();
      e.s.angle = -Math.PI / 2 + Math.sin(t * 0.7) * 1.8;
      elapsed = 0;
      draw();
    };
    return c;
  };

  MZ.Renderer = Renderer;
})(window);
