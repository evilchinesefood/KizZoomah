// Game rules, with no drawing and no browser APIs, so it can run in tests.
//
// Each chain is a list of orbs ordered from the back (nearest the entrance) to
// the front (nearest the hole). An orb stores only its distance `d` along the
// track. Orbs that touch form a segment and share one velocity:
//   - the rearmost segment drives itself forward and pushes whatever it meets
//   - a segment in front of a gap stands still, unless the two orbs facing each
//     other across the gap match, in which case it is pulled back
// All state lives in `this.s` as plain JSON so a game can be saved and resumed.
(function (root) {
  const MZ = (root.MZ = root.MZ || {});
  const { R, D } = MZ;

  const STEP = 1 / 120;
  const TOUCH = 0.6; // slack when deciding whether two orbs touch
  const SHOT_SPEED = 2300;
  const RELOAD = 0.16;
  const GROW = 0.11; // seconds for a landed orb to squeeze into the row
  const PULL = 1700; // acceleration across a matching gap
  const PULL_MAX = 1300;
  const BLAST = 215;
  const HOLD = 124; // how far from her centre Kizzy holds the loaded orb
  const POWERS = ['back', 'slow', 'bomb', 'aim'];
  const POWER_LIFE = 14;
  const TREAT_LIFE = 12;
  const EXTRA_LIFE = 50000;
  const ZOOM_MATCHES = 8, ZOOM_SECONDS = 6;

  const spots = {}; // where treats can appear on each level

  class Engine {
    // opts: {mode: 'adventure' | 'endless', seed, state}
    constructor(levelId, opts) {
      opts = opts || {};
      this.level = MZ.LEVELS[levelId];
      this.tracks = MZ.tracksFor(levelId);
      this.events = [];
      this.acc = 0;
      this.treatSpots = spots[levelId] = spots[levelId] || this.findTreatSpots();
      this.s = opts.state || this.fresh(opts);
      // Existing saves start with an empty meter. Never reroll the loaded toys.
      this.s.charge ??= 0;
      this.s.zoom ??= 0;
    }

    fresh(opts) {
      const s = {
        levelId: this.level.id,
        mode: opts.mode || 'adventure',
        rng: (opts.seed == null ? Math.floor(Math.random() * 2 ** 31) : opts.seed) >>> 0,
        t: 0,
        phase: 'play', // play, lost, won
        phaseT: 0,
        score: 0, // earned in this level
        fill: 0, // points toward the current meter
        round: 1, // endless mode only
        full: false,
        chains: this.tracks.map(() => ({ balls: [], rolled: false, v: 0 })),
        shots: [],
        cur: 0,
        next: 0,
        angle: -Math.PI / 2,
        reload: 0,
        back: 0,
        slow: 0,
        aim: 0,
        powerIn: 9,
        treat: null,
        treatIn: 16,
        treatAt: 0,
        streak: 0,
        bestCombo: 0,
        id: 1,
      };
      this.s = s;
      s.cur = this.randInt(this.colors());
      s.next = this.randInt(this.colors());
      return s;
    }

    // --- small helpers -----------------------------------------------------

    rand() {
      const s = this.s;
      s.rng = (s.rng + 0x6d2b79f5) >>> 0;
      let t = s.rng;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    }
    randInt(n) { return Math.floor(this.rand() * n); }
    emit(type, data) { this.events.push(Object.assign({ type }, data)); }
    drain() { const e = this.events; this.events = []; return e; }

    colors() {
      const s = this.s;
      if (s.mode === 'endless') return Math.min(6, 4 + Math.floor((s.round - 1) / 3));
      return this.level.colors;
    }
    speed() {
      const s = this.s;
      // Endless starts gently on every track and climbs without a ceiling.
      if (s.mode === 'endless') return this.level.speed * 0.9 * (1 + 0.075 * (s.round - 1));
      return this.level.speed;
    }
    target() {
      const s = this.s;
      return s.mode === 'endless' ? 1200 + 200 * (s.round - 1) : this.level.target;
    }
    space(a, b) { return ((a.w + b.w) / 2) * D; }
    touching(balls, i) {
      return i > 0 && i < balls.length && balls[i].d - balls[i - 1].d <= this.space(balls[i - 1], balls[i]) + TOUCH;
    }
    hidden(track, d) { return d < R * 0.9 || track.inTunnel(d); }

    // 0 when the front orb is far away, 1 when it reaches the hole.
    danger() {
      let worst = 0;
      this.s.chains.forEach((c, i) => {
        const b = c.balls[c.balls.length - 1];
        if (b) worst = Math.max(worst, b.d / this.tracks[i].length);
      });
      return Math.max(0, Math.min(1, (worst - 0.72) / 0.28));
    }

    onBoard() {
      const set = new Set();
      this.s.chains.forEach((c) => c.balls.forEach((b) => b.d > -D && set.add(b.c)));
      return [...set].sort();
    }

    findTreatSpots() {
      const [kx, ky] = this.level.kizzy;
      const all = [];
      for (let y = 100; y <= 1500; y += 40) {
        for (let x = 90; x <= 910; x += 40) {
          if (Math.hypot(x - kx, y - ky) < 260) continue;
          if (this.tracks.every((t) => t.distanceTo(x, y) > 88)) all.push([x, y]);
        }
      }
      const picked = [];
      while (all.length && picked.length < 6) {
        const score = (p) => Math.min(1e9, ...picked.map((q) => Math.hypot(p[0] - q[0], p[1] - q[1])));
        const best = all.reduce((a, b) => (score(b) > score(a) ? b : a));
        if (picked.length && score(best) < 130) break;
        picked.push(best);
      }
      return picked;
    }

    // --- player actions ----------------------------------------------------

    aimAt(x, y) {
      const [kx, ky] = this.level.kizzy;
      if (Math.hypot(x - kx, y - ky) > 4) this.s.angle = Math.atan2(y - ky, x - kx);
    }

    shoot() {
      const s = this.s;
      if (s.phase !== 'play' || s.reload > 0) return false;
      const [kx, ky] = this.level.kizzy;
      const rainbow = s.zoom > 0;
      const v = SHOT_SPEED * (s.aim > 0 ? 1.5 : rainbow ? 1.3 : 1);
      const c = Math.cos(s.angle), q = Math.sin(s.angle);
      s.shots.push({ id: s.id++, c: s.cur, rainbow, x: kx + c * HOLD, y: ky + q * HOLD, vx: c * v, vy: q * v, gaps: [] });
      s.cur = s.next;
      s.next = this.pickShooterColor();
      s.reload = rainbow ? RELOAD / 2 : RELOAD;
      this.emit('shoot', { x: kx, y: ky });
      return true;
    }

    swap() {
      const s = this.s;
      if (s.phase !== 'play') return;
      [s.cur, s.next] = [s.next, s.cur];
      this.emit('swap', {});
    }

    pickShooterColor() {
      const on = this.onBoard();
      return on.length ? on[this.randInt(on.length)] : this.randInt(this.colors());
    }

    // Quick line of sight for the bot, ignoring travel time.
    trace(maxDist) {
      const s = this.s;
      const [kx, ky] = this.level.kizzy;
      const c = Math.cos(s.angle), q = Math.sin(s.angle);
      let best = maxDist || 2200, hit = null;
      const pos = {};
      s.chains.forEach((chain, ci) => {
        const track = this.tracks[ci];
        const reach = D * 0.95;
        let clear = -Infinity; // orbs before this distance can't be near the line
        for (const b of chain.balls) {
          if (b.d < clear || this.hidden(track, b.d)) continue;
          track.at(b.d, pos);
          const dx = pos.x - kx, dy = pos.y - ky;
          const off = Math.abs(dx * q - dy * c);
          if (off >= reach) { clear = b.d + off - reach; continue; }
          const along = dx * c + dy * q;
          if (along < 60) continue;
          const at = along - Math.sqrt(reach * reach - off * off);
          if (at < best) { best = at; hit = { x: pos.x, y: pos.y, c: b.c }; }
        }
      });
      return { x: kx + c * best, y: ky + q * best, dist: best, hit };
    }

    // Simulate this release on a private board. A ray alone misses moving
    // targets, pulls across gaps, and other shots that land during flight.
    preview() {
      const s = this.s;
      if (s.phase !== 'play') return null;
      const state = {
        ...s, treat: s.treat && { ...s.treat },
        chains: s.chains.map(c => ({ ...c, balls: c.balls.map(b => ({ ...b })) })),
        shots: s.shots.map(b => ({ ...b, gaps: b.gaps.slice() })),
      };
      const future = new Engine(s.levelId, { state });
      while (state.reload > 0 && state.phase === 'play') future.tick(STEP);
      future.probe = state.id;
      if (!future.shoot()) return null;
      // Even a diagonal shot across the entire board takes under one second.
      for (let i = 0; i < 1 / STEP && state.phase === 'play'; i++) {
        future.tick(STEP);
        if (future.prediction) {
          if (future.prediction.treat || future.prediction.match != null) break;
        } else if (!state.shots.some(b => b.id === future.probe)) break;
      }
      return future.prediction || null;
    }

    // --- simulation --------------------------------------------------------

    update(dt) {
      this.acc += Math.min(dt, 0.1);
      while (this.acc >= STEP) {
        this.acc -= STEP;
        this.tick(STEP);
      }
    }

    tick(dt) {
      const s = this.s;
      s.t += dt;
      s.phaseT += dt;
      if (s.phase === 'lost') return this.tickLost(dt);
      if (s.phase === 'won') return;

      s.reload = Math.max(0, s.reload - dt);
      s.back = Math.max(0, s.back - dt);
      s.slow = Math.max(0, s.slow - dt);
      s.aim = Math.max(0, s.aim - dt);
      s.zoom = Math.max(0, s.zoom - dt);

      s.chains.forEach((c, i) => this.tickChain(c, this.tracks[i], dt));
      this.tickShots(dt);
      this.tickPowers(dt);
      this.tickTreat(dt);
      this.refreshShooter();
      this.checkMeter();
      this.checkEnd();
    }

    spawn(chain) {
      const s = this.s, balls = chain.balls;
      while (!s.full && (!balls.length || balls[0].d > -D)) {
        const last = balls[0];
        let run = 0;
        while (last && run < balls.length && balls[run].c === last.c) run++;
        let c;
        if (last && run < 4 && this.rand() < this.level.run) c = last.c;
        else {
          c = this.randInt(this.colors());
          if (last && c === last.c) c = (c + 1 + this.randInt(this.colors() - 1)) % this.colors();
        }
        balls.unshift({ id: s.id++, c, d: last ? Math.min(last.d - D, -D) : -D, v: chain.v, w: 1 });
      }
    }

    tickChain(chain, track, dt) {
      const s = this.s, balls = chain.balls, L = track.length;
      this.spawn(chain);
      if (!balls.length) return;

      for (const b of balls) {
        if (b.w < 1) {
          b.w = Math.min(1, b.w + dt / GROW);
          if (b.w === 1) b.land = 1;
        }
        if (b.hold > 0) b.hold -= dt;
      }

      // 1. Split into touching segments and work out each one's velocity.
      const segs = [];
      for (let i = 0; i < balls.length; i++) {
        if (i && this.touching(balls, i)) segs[segs.length - 1].to = i;
        else segs.push({ from: i, to: i });
      }
      const front = balls[balls.length - 1].d;
      if (!chain.rolled && front >= L * this.level.start) chain.rolled = true;
      let drive = this.speed();
      if (!chain.rolled) drive = 780;
      else {
        if (front > L * 0.8) drive *= 0.72; // a little mercy near the hole
        const lead = balls[segs[0].to].d;
        if (!s.full && lead < L * 0.22) drive *= 3; // hurry in when the back is empty
        if (s.slow > 0) drive *= 0.42;
      }
      segs.forEach((g, k) => {
        const first = balls[g.from];
        let goal = 0, acc = 1500;
        if (k === 0) { goal = drive; acc = chain.rolled ? 700 : 2600; }
        const prev = balls[g.from - 1];
        if (s.back > 0 && chain.rolled) { goal = -250; acc = 900; }
        else if (k > 0 && prev.c === first.c) {
          if (first.hold > 0) goal = 0;
          else { goal = -PULL_MAX; acc = PULL; }
        }
        g.v = first.v + Math.max(-acc * dt, Math.min(acc * dt, goal - first.v));
        for (let i = g.from; i <= g.to; i++) {
          balls[i].v = g.v;
          balls[i].d += g.v * dt;
        }
      });
      chain.v = segs[0].v;

      // 2. Resolve contact, always yielding toward the front.
      const met = [];
      for (let i = 1; i < balls.length; i++) {
        const need = balls[i - 1].d + this.space(balls[i - 1], balls[i]);
        if (balls[i].d < need) balls[i].d = need;
      }
      for (let k = 1; k < segs.length; k++) {
        const i = segs[k].from;
        if (!this.touching(balls, i)) continue;
        // Two segments met: share momentum, which gives the recoil.
        const a = segs[k - 1], b = segs[k];
        const na = a.to - a.from + 1, nb = b.to - b.from + 1;
        const v = Math.max(-420, (a.v * na + b.v * nb) / (na + nb));
        for (let j = a.from; j <= b.to; j++) balls[j].v = v;
        b.from = a.from;
        b.v = v;
        met.push(balls[i]);
      }

      // 3. Matches from orbs that landed or segments that closed up.
      // A match replaces chain.balls, so it is read afresh each time.
      for (const b of met) {
        const i = chain.balls.indexOf(b);
        if (i < 1) continue;
        this.emit('knock', { at: this.where(track, b.d) });
        const depth = b.combo || 0;
        b.combo = 0;
        if (chain.balls[i - 1].c === b.c) this.tryMatch(chain, track, i, { depth });
      }
      for (const b of chain.balls.filter((o) => o.land)) {
        b.land = 0;
        const i = chain.balls.indexOf(b);
        if (i < 0) continue;
        const ok = this.tryMatch(chain, track, i, { depth: 0, gaps: b.gaps, shot: true });
        if (b.id === this.probe) this.prediction.match = ok;
        if (!ok) s.streak = 0;
        delete b.gaps;
      }
    }

    where(track, d) { const p = track.at(d); return { x: p.x, y: p.y }; }

    tryMatch(chain, track, i, how) {
      const balls = chain.balls, c = balls[i].c;
      let a = i, b = i;
      while (a > 0 && balls[a - 1].c === c && this.touching(balls, a)) a--;
      while (b < balls.length - 1 && balls[b + 1].c === c && this.touching(balls, b + 1)) b++;
      const n = b - a + 1;
      if (n < 3) return false;

      const s = this.s;
      const mid = track.at((balls[a].d + balls[b].d) / 2);
      let points = n * 10;
      if (how.depth) points += how.depth * 100;
      if (how.shot) {
        s.streak++;
        if (s.streak >= 5) {
          const extra = 100 + 10 * (s.streak - 5);
          points += extra;
          this.emit('streak', { n: s.streak, points: extra });
        }
        if (how.gaps && how.gaps.length) {
          const extra = how.gaps.reduce((sum, g) => sum + g, 0) * how.gaps.length;
          points += extra;
          this.emit('gap', { x: mid.x, y: mid.y, points: extra, n: how.gaps.length });
        }
      }
      s.bestCombo = Math.max(s.bestCombo, how.depth + 1);
      if (s.zoom === 0 && ++s.charge >= ZOOM_MATCHES) {
        s.charge = 0;
        s.zoom = ZOOM_SECONDS;
        this.emit('zoom', {});
      }
      this.emit('match', { x: mid.x, y: mid.y, c, n, points, depth: how.depth });
      this.score(points);
      this.remove(chain, track, new Set(balls.slice(a, b + 1)), how.depth);
      return true;
    }

    remove(chain, track, gone, depth) {
      const s = this.s, balls = chain.balls, powers = [];
      for (const b of gone) {
        const p = track.at(b.d);
        this.emit('pop', { x: p.x, y: p.y, c: b.c, a: p.a, hidden: this.hidden(track, b.d), depth });
        if (b.p) powers.push({ kind: b.p, x: p.x, y: p.y });
      }
      const left = [];
      let cut = false;
      for (const b of balls) {
        if (gone.has(b)) { cut = left.length > 0; continue; }
        if (cut) {
          const prev = left[left.length - 1];
          b.hold = 0.13;
          b.combo = prev.c === b.c ? depth + 1 : 0;
          cut = false;
        }
        left.push(b);
      }
      chain.balls = left;
      for (const p of powers) this.usePower(p, depth);
    }

    usePower(p, depth) {
      const s = this.s;
      this.emit('power', p);
      if (p.kind === 'back') s.back = 2.6;
      if (p.kind === 'slow') s.slow = 8;
      if (p.kind === 'aim') s.aim = 12;
      if (p.kind === 'bomb') {
        s.chains.forEach((chain, i) => {
          const track = this.tracks[i];
          const hit = new Set(chain.balls.filter((b) => {
            if (this.hidden(track, b.d)) return false;
            const q = track.at(b.d);
            return Math.hypot(q.x - p.x, q.y - p.y) < BLAST;
          }));
          if (!hit.size) return;
          this.score(hit.size * 10);
          this.remove(chain, track, hit, depth);
        });
      }
    }

    score(n) {
      const s = this.s;
      s.score += n;
      if (!s.full) s.fill += n;
      this.emit('score', { n });
    }

    tickShots(dt) {
      const s = this.s, keep = [];
      for (const shot of s.shots) {
        const x0 = shot.x, y0 = shot.y;
        shot.x += shot.vx * dt;
        shot.y += shot.vy * dt;
        if (this.hitTreat(shot)) continue;
        if (this.landShot(shot)) continue;
        this.noteGaps(shot, x0, y0);
        if (shot.x < -300 || shot.x > 1300 || shot.y < -300 || shot.y > 1900) {
          s.streak = 0;
          this.emit('miss', {});
          continue;
        }
        keep.push(shot);
      }
      s.shots = keep;
    }

    // Flying between two orbs pays a bonus, more for a tighter squeeze.
    noteGaps(shot, x0, y0) {
      this.s.chains.forEach((chain, i) => {
        const track = this.tracks[i];
        for (const d of track.crossings(x0, y0, shot.x, shot.y)) {
          if (track.inTunnel(d)) continue;
          const k = chain.balls.findIndex((b) => b.d > d);
          if (k < 1) continue;
          const size = chain.balls[k].d - chain.balls[k - 1].d - D;
          shot.gaps.push(Math.max(30, Math.min(250, Math.round((290 - size * 0.4) / 10) * 10)));
        }
      });
    }

    landShot(shot) {
      const s = this.s, pos = {};
      let best = (D * 0.95) ** 2, at = null;
      s.chains.forEach((chain, ci) => {
        const track = this.tracks[ci];
        let clear = -Infinity; // orbs before this distance are out of reach
        chain.balls.forEach((b, i) => {
          if (b.d < clear || this.hidden(track, b.d)) return;
          track.at(b.d, pos);
          const h = (pos.x - shot.x) ** 2 + (pos.y - shot.y) ** 2;
          if (h < best) { best = h; at = { chain, track, i, x: pos.x, y: pos.y, a: pos.a }; }
          else clear = b.d + Math.sqrt(h) - D;
        });
      });
      if (!at) return false;

      const balls = at.chain.balls;
      const ahead = (shot.x - at.x) * Math.cos(at.a) + (shot.y - at.y) * Math.sin(at.a) > 0;
      const idx = ahead ? at.i + 1 : at.i;
      const prev = balls[idx - 1], next = balls[idx];
      const room = prev && next ? next.d - prev.d : Infinity;
      const w = Math.max(0, Math.min(1, room / D - 1));
      const side = ((1 + w) / 2) * D;
      const ball = {
        id: shot.id, c: shot.rainbow ? balls[at.i].c : shot.c, w,
        d: ahead ? prev.d + side : next.d - side,
        v: balls[at.i].v,
        hx: shot.x, hy: shot.y, ht: s.t, // where it hit, so it can glide in
        gaps: shot.gaps,
      };
      if (w === 1) ball.land = 1;
      if (shot.id === this.probe) {
        const [kx, ky] = this.level.kizzy;
        this.prediction = {
          x: shot.x, y: shot.y, dist: Math.hypot(shot.x - kx, shot.y - ky),
          hit: { x: at.x, y: at.y, c: balls[at.i].c },
          slot: this.where(at.track, ball.d), color: ball.c,
        };
      }
      balls.splice(idx, 0, ball);
      // Landing in a gap can cut a combo that was waiting to close there.
      if (next && next.combo && next.c !== ball.c) next.combo = 0;
      this.emit('land', { x: shot.x, y: shot.y, c: ball.c });
      return true;
    }

    tickPowers(dt) {
      const s = this.s;
      for (const chain of s.chains) {
        for (const b of chain.balls) {
          if (b.p && (b.pt -= dt) <= 0) { delete b.p; delete b.pt; }
        }
      }
      s.powerIn -= dt;
      if (s.powerIn > 0) return;
      s.powerIn = 7 + this.rand() * 8;
      const pool = [];
      s.chains.forEach((chain, i) => chain.balls.forEach((b) => {
        if (!b.p && !this.hidden(this.tracks[i], b.d)) pool.push(b);
      }));
      if (pool.length < 8) return;
      const b = pool[this.randInt(pool.length)];
      b.p = POWERS[this.randInt(POWERS.length)];
      b.pt = POWER_LIFE;
    }

    tickTreat(dt) {
      const s = this.s;
      if (s.treat) {
        s.treat.t -= dt;
        if (s.treat.t <= 0) s.treat = null;
        return;
      }
      s.treatIn -= dt;
      if (s.treatIn > 0 || !this.treatSpots.length || s.full) return;
      s.treatIn = 14 + this.rand() * 12;
      s.treatAt = (s.treatAt + 1 + this.randInt(this.treatSpots.length)) % this.treatSpots.length;
      const [x, y] = this.treatSpots[s.treatAt];
      s.treat = { x, y, t: TREAT_LIFE };
      this.emit('treatShown', { x, y });
    }

    hitTreat(shot) {
      const s = this.s, t = s.treat;
      if (!t || Math.hypot(t.x - shot.x, t.y - shot.y) > 66) return false;
      if (shot.id === this.probe) {
        const [kx, ky] = this.level.kizzy;
        this.prediction = { treat: true, x: t.x, y: t.y, dist: Math.hypot(t.x - kx, t.y - ky) };
      }
      this.emit('treat', { x: t.x, y: t.y, points: 500 });
      s.treat = null;
      this.score(500);
      return true;
    }

    // Kizzy never holds a colour that has already been cleared away.
    refreshShooter() {
      const s = this.s;
      if (!s.chains.some((c) => c.balls.length)) return;
      const on = this.onBoard();
      if (!on.length) return;
      if (!on.includes(s.cur)) s.cur = on[this.randInt(on.length)];
      if (!on.includes(s.next)) s.next = on[this.randInt(on.length)];
    }

    checkMeter() {
      const s = this.s;
      if (s.full || s.fill < this.target()) return;
      if (s.mode === 'endless') {
        s.fill = 0;
        s.round++;
        s.back = Math.max(s.back, 1.6);
        this.emit('round', { n: s.round });
      } else {
        s.full = true;
        s.back = Math.max(s.back, 1.3);
        // Orbs still waiting outside the entrance never come in.
        s.chains.forEach((c) => (c.balls = c.balls.filter((b) => b.d > -R)));
        this.emit('full', {});
      }
    }

    checkEnd() {
      const s = this.s;
      const over = s.chains.findIndex((c, i) => {
        const b = c.balls[c.balls.length - 1];
        return b && b.d >= this.tracks[i].length;
      });
      if (over >= 0) {
        s.phase = 'lost';
        s.phaseT = 0;
        s.shots = [];
        this.emit('lost', this.where(this.tracks[over], this.tracks[over].length));
        return;
      }
      // Shots still in the air don't hold up a win, or fast tapping would.
      if (s.full && s.chains.every((c) => !c.balls.length)) {
        s.shots = [];
        s.phase = 'won';
        s.phaseT = 0;
        s.treat = null;
        const time = s.t < this.level.ace ? Math.round((this.level.ace - s.t) * 2) * 10 + 500 : 0;
        s.timeBonus = time;
        if (time) this.score(time);
        this.emit('won', { time });
      }
    }

    // After a loss the rest of the chain is slurped up.
    tickLost(dt) {
      const s = this.s;
      const v = Math.min(3200, 300 + s.phaseT * 2600);
      s.chains.forEach((c, i) => {
        const L = this.tracks[i].length;
        for (const b of c.balls) b.d += v * dt;
        while (c.balls.length && c.balls[c.balls.length - 1].d >= L) {
          c.balls.pop();
          this.emit('gulp', { i });
        }
      });
    }

    lostDone() {
      const s = this.s;
      return s.phase === 'lost' && s.phaseT > 0.6 && s.chains.every((c) => !c.balls.length);
    }
  }

  MZ.Engine = Engine;
  MZ.ZOOM_MATCHES = ZOOM_MATCHES;
  MZ.ZOOM_SECONDS = ZOOM_SECONDS;
  MZ.EXTRA_LIFE = EXTRA_LIFE;
  MZ.HOLD = HOLD;
  MZ.POWERS = POWERS;
})(typeof window !== 'undefined' ? window : globalThis);
