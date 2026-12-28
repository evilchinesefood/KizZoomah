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
  // World numbers here follow the map (one-based).
  const POWER_WORLD = { back: 1, slow: 1, bomb: 1, aim: 1, swipe: 1, tuna: 2, rainbow: 3, shield: 4, feather: 5, magnet: 6 };
  const SPECIAL_WORLD = { wild: 2, tangled: 3, frozen: 4, mystery: 5, linked: 7, diamond: 8 };
  const POWERS = Object.keys(POWER_WORLD), SPECIALS = Object.keys(SPECIAL_WORLD);
  const BLOCKERS = ['tangled', 'frozen', 'linked', 'mystery'];
  const POWER_LIFE = 14;
  const TREAT_LIFE = 12;
  const EXTRA_LIFE = 50000;
  const ZOOM_MATCHES = 8, ZOOM_SECONDS = 6;

  const spots = {}; // where treats can appear on each level

  class Engine {
    // opts: {mode: 'adventure' | 'endless' | 'cozy', seed, state, settings}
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
      this.s.zoomStage ??= this.s.zoom ? 1 : 0;
      this.s.zoomLimit ??= ZOOM_SECONDS;
      this.s.zoomMatches ??= 0;
      this.s.megaUsed ??= this.s.zoomStage === 3;
      this.s.feather ??= 0;
      this.s.magnet ??= 0;
      this.s.shield ??= false;
      this.s.retreat ??= 0;
      this.s.specialIn ??= 6.5;
      this.s.firstSpecial ??= true;
      this.s.firstPower ??= true;
      this.configure(opts.settings);
    }

    enabled(kind) {
      return this.settings[kind] !== false && (kind !== 'tuna' || this.settings.zoomies !== false);
    }

    // Apply settings immediately to a live board or a resumed save. Leave
    // automatic retreat at the end of a round independent of the Back power.
    configure(settings = {}) {
      this.settings = settings;
      const s = this.s;
      for (const key of ['back', 'slow', 'aim', 'magnet', 'feather']) if (!this.enabled(key)) s[key] = 0;
      if (!this.enabled('fish')) s.treat = null;
      if (!this.enabled('shield')) s.shield = false;
      if (!this.enabled('feather')) s.shots = s.shots.filter(shot => !shot.side);
      if (!this.enabled('zoomies')) {
        this.endZoom();
        s.charge = 0;
        for (const shot of s.shots) shot.rainbow = false;
      } else if (!this.enabled('superZoom') && s.zoomStage > 1) {
        s.zoomStage = 1;
        s.zoomMatches = 0;
        s.zoomLimit = ZOOM_SECONDS;
        s.zoom = Math.max(0, s.zoom - 3);
        if (!s.zoom) this.endZoom();
      } else if (!this.enabled('megaZoom') && s.zoomStage === 3) s.zoomStage = 2;
      for (const chain of s.chains) {
        for (const b of chain.balls) {
          if (b.p && !this.enabled(b.p)) { delete b.p; delete b.pt; }
          if (b.special && !this.enabled(b.special)) this.free(b);
        }
      }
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
        powerIn: opts.mode === 'cozy' ? 6 : 9,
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
      if (s.mode === 'cozy') return Math.min(5, this.level.colors);
      return this.level.colors;
    }
    speed() {
      const s = this.s;
      // Endless starts gently on every track and climbs without a ceiling.
      if (s.mode === 'endless') return this.level.speed * 0.9 * (1 + 0.075 * (s.round - 1));
      if (s.mode === 'cozy') return this.level.speed * 0.65;
      return this.level.speed;
    }
    target() {
      const s = this.s;
      return s.mode === 'endless' ? 1200 + 200 * (s.round - 1) : this.level.target;
    }
    space(a, b) { return ((a.w + b.w) / 2) * D; }
    compatible(a, b) {
      return a.c === b.c || a.special === 'wild' || b.special === 'wild';
    }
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
      const spread = s.feather > 0 ? [0, -0.14, 0.14] : [0];
      for (const offset of spread) {
        const c = Math.cos(s.angle + offset), q = Math.sin(s.angle + offset);
        s.shots.push({ id: s.id++, c: s.cur, rainbow, side: offset !== 0, x: kx + c * HOLD, y: ky + q * HOLD, vx: c * v, vy: q * v, gaps: [] });
      }
      s.cur = s.next;
      s.next = this.pickShooterColor();
      s.reload = rainbow ? RELOAD / 2 : RELOAD;
      this.emit('shoot', { x: kx, y: ky, count: spread.length });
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
      const future = new Engine(s.levelId, { state, settings: this.settings });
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
      s.retreat = Math.max(0, s.retreat - dt);
      s.slow = Math.max(0, s.slow - dt);
      s.aim = Math.max(0, s.aim - dt);
      s.feather = Math.max(0, s.feather - dt);
      s.magnet = Math.max(0, s.magnet - dt);
      if (s.zoom > 0 && (s.zoom -= dt) <= 0) this.endZoom();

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
        if ((s.back > 0 || s.retreat > 0) && chain.rolled) { goal = -250; acc = 900; }
        else if (k > 0 && this.compatible(prev, first)) {
          if (s.magnet > 0) { goal = -PULL_MAX * 1.6; acc = PULL * 3; }
          else if (first.hold > 0) goal = 0;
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
        if (this.compatible(chain.balls[i - 1], b)) this.tryMatch(chain, track, i, { depth });
      }
      for (const b of chain.balls.filter((o) => o.land)) {
        b.land = 0;
        const i = chain.balls.indexOf(b);
        if (i < 0) continue;
        const ok = this.tryMatch(chain, track, i, { depth: 0, gaps: b.gaps, shot: true });
        if (b.id === this.probe) this.prediction.match = ok;
        if (!ok && !b.side) s.streak = 0;
        delete b.gaps;
      }
    }

    where(track, d) { const p = track.at(d); return { x: p.x, y: p.y }; }

    endZoom() {
      const s = this.s;
      s.zoom = s.zoomMatches = s.zoomStage = 0;
      s.megaUsed = false;
      s.zoomLimit = ZOOM_SECONDS;
    }

    startZoom() {
      const s = this.s;
      s.charge = 0;
      if (!s.zoom) {
        s.zoomStage = 1;
        s.zoomMatches = 0;
        this.emit('zoom', {});
      }
      s.zoom = s.zoomLimit;
    }

    // Return true just once, when the combo earns a Mega swipe. Resolve
    // the original match before the swipe so it cannot pop anything twice.
    advanceZoom(depth, mid) {
      const s = this.s;
      if (!this.enabled('zoomies')) return false;
      if (s.zoom === 0) {
        if (++s.charge >= ZOOM_MATCHES) this.startZoom();
      } else if (s.zoomStage === 1 && this.enabled('superZoom') && ++s.zoomMatches >= 4) {
        s.zoomStage = 2;
        s.zoomLimit += 3;
        s.zoom += 3;
        this.emit('superZoom', { x: mid.x, y: mid.y });
      } else if (s.zoomStage === 2 && !s.megaUsed && this.enabled('megaZoom') && depth >= 2) {
        s.zoomStage = 3;
        s.megaUsed = true;
        this.emit('megaZoom', { x: mid.x, y: mid.y });
        return true;
      }
      return false;
    }

    multiplier() { return this.s.zoomStage >= 2 ? 2 : 1; }

    tryMatch(chain, track, i, how) {
      const balls = chain.balls;
      // A wild can bridge a single colour. When the gap closes on a
      // wild, choose the longest run rather than its original body colour.
      let c = balls[i].c;
      if (balls[i].special === 'wild') {
        let longest = 0;
        for (const step of [-1, 1]) {
          let color, length = 0;
          for (let j = i + step; this.touching(balls, Math.max(j, j - step)); j += step) {
            if (balls[j].special !== 'wild') {
              color ??= balls[j].c;
              if (balls[j].c !== color) break;
            }
            length++;
          }
          if (color != null && length > longest) { c = color; longest = length; }
        }
      }
      const matches = ball => ball.c === c || ball.special === 'wild';
      let a = i, b = i;
      while (a > 0 && matches(balls[a - 1]) && this.touching(balls, a)) a--;
      while (b < balls.length - 1 && matches(balls[b + 1]) && this.touching(balls, b + 1)) b++;
      const n = b - a + 1;
      if (n < 3) return false;

      const s = this.s;
      const mid = track.at((balls[a].d + balls[b].d) / 2);
      const mega = this.advanceZoom(how.depth, mid);
      const hit = balls.slice(a, b + 1);
      // A feather can complete the centre shot's match before the centre
      // toy finishes growing, so it may never get its own landing check.
      if (this.prediction && hit.some(o => o.id === this.probe)) this.prediction.match = true;
      let points = n * 10;
      if (how.depth) points += how.depth * 100 + hit.filter(o => o.special === 'diamond').length * 200;
      if (how.shot) {
        s.streak++;
        if (s.streak >= 5) {
          const extra = 100 + 10 * (s.streak - 5);
          points += extra;
          this.emit('streak', { n: s.streak, points: extra * this.multiplier() });
        }
        if (how.gaps && how.gaps.length) {
          const extra = how.gaps.reduce((sum, g) => sum + g, 0) * how.gaps.length;
          points += extra;
          this.emit('gap', { x: mid.x, y: mid.y, points: extra * this.multiplier(), n: how.gaps.length });
        }
      }
      s.bestCombo = Math.max(s.bestCombo, how.depth + 1);
      points *= this.multiplier();
      this.emit('match', { x: mid.x, y: mid.y, c, n, points, depth: how.depth });
      this.score(points);
      this.remove(chain, track, new Set(hit), how.depth);
      if (mega) this.blast(mid, how.depth, BLAST * 2);
      return true;
    }

    free(b, track) {
      if (track) this.emit('free', { kind: b.special, ...this.where(track, b.d) });
      delete b.special;
      delete b.freed;
      delete b.link;
    }

    releaseSpecials(balls, track, gone) {
      // Decide all survivors against the same match, including simultaneous
      // hits on both ends of a link. A first hit leaves that end in place.
      const hit = new Set(gone);
      balls.forEach((b, i) => {
        if (!b.special) return;
        if (b.special === 'frozen' || b.special === 'mystery') {
          const near = (hit.has(balls[i - 1]) && this.touching(balls, i)) ||
            (hit.has(balls[i + 1]) && this.touching(balls, i + 1));
          if (!near && !hit.has(b)) return;
          if (b.special === 'frozen') gone.delete(b);
          this.free(b, track);
        } else if (hit.has(b) && b.special === 'tangled') {
          gone.delete(b);
          this.free(b, track);
        } else if (hit.has(b) && b.special === 'linked') {
          const mate = balls.find(o => o !== b && o.special === 'linked' && o.link === b.link);
          if (mate && !hit.has(mate) && !mate.freed) {
            gone.delete(b);
            if (!b.freed) this.emit('free', { kind: b.special, ...this.where(track, b.d) });
            b.freed = true;
          } else if (mate) gone.add(mate);
        }
      });
    }

    remove(chain, track, gone, depth) {
      const s = this.s, balls = chain.balls, powers = [];
      this.releaseSpecials(balls, track, gone);
      for (const b of gone) {
        if (b.id === this.probe && this.prediction) this.prediction.match ??= false;
        const p = track.at(b.d);
        this.emit('pop', { x: p.x, y: p.y, c: b.c, a: p.a, hidden: this.hidden(track, b.d), depth, special: b.special });
        if (b.p) powers.push({ kind: b.p, x: p.x, y: p.y, c: b.c, d: b.d, ci: s.chains.indexOf(chain) });
      }
      const left = [];
      let cut = false;
      for (const b of balls) {
        if (gone.has(b)) { cut = left.length > 0; continue; }
        if (cut) {
          const prev = left[left.length - 1];
          b.hold = 0.13;
          b.combo = this.compatible(prev, b) ? depth + 1 : 0;
          cut = false;
        }
        left.push(b);
      }
      chain.balls = left;
      for (const p of powers) this.usePower(p, depth);
    }

    blast(p, depth, radius) {
      this.s.chains.forEach((chain, i) => {
        if (p.kind === 'swipe' && p.ci !== i) return;
        const track = this.tracks[i];
        let hit = chain.balls.filter(b => {
          if (this.hidden(track, b.d)) return false;
          if (p.kind === 'rainbow') return b.c === p.c;
          if (p.kind === 'swipe') return true;
          const q = track.at(b.d);
          return Math.hypot(q.x - p.x, q.y - p.y) < radius;
        });
        if (p.kind === 'swipe') {
          hit.sort((a, b) => Math.abs(a.d - p.d) - Math.abs(b.d - p.d));
          hit = hit.slice(0, 8);
        }
        if (!hit.length) return;
        this.score(hit.length * 10 * this.multiplier());
        this.remove(chain, track, new Set(hit), depth);
      });
    }

    usePower(p, depth = 0) {
      if (!this.enabled(p.kind)) return;
      const s = this.s;
      this.emit('power', p);
      if (p.kind === 'back') s.back = 2.6;
      if (p.kind === 'slow') s.slow = 8;
      if (p.kind === 'aim') s.aim = 12;
      if (p.kind === 'tuna') this.startZoom();
      if (p.kind === 'shield') s.shield = true;
      if (p.kind === 'feather') s.feather = 6;
      if (p.kind === 'magnet') s.magnet = 10;
      if (['bomb', 'swipe', 'rainbow'].includes(p.kind)) this.blast(p, depth, BLAST);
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
          if (!shot.side) s.streak = 0;
          this.emit('miss', { side: !!shot.side });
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
      const target = balls[at.i];
      if (target.special === 'mystery') this.free(target, at.track);
      // A stray feather cannot wedge an unwanted colour into the chain.
      if (shot.side && !shot.rainbow && !this.compatible(target, shot)) {
        this.emit('land', { x: shot.x, y: shot.y, c: shot.c, side: true });
        return true;
      }
      const ahead = (shot.x - at.x) * Math.cos(at.a) + (shot.y - at.y) * Math.sin(at.a) > 0;
      const idx = ahead ? at.i + 1 : at.i;
      const prev = balls[idx - 1], next = balls[idx];
      // A feather may arrive beside another shot before it has grown.
      // Reserve the actual space occupied by the two neighbours.
      const room = prev && next ? next.d - prev.d - this.space(prev, next) : Infinity;
      const w = Math.max(0, Math.min(1, room / D));
      const side = ((target.w + w) / 2) * D;
      const ball = {
        id: shot.id, c: shot.rainbow ? balls[at.i].c : shot.c, w,
        d: ahead ? prev.d + side : next.d - side,
        v: balls[at.i].v,
        hx: shot.x, hy: shot.y, ht: s.t, // where it hit, so it can glide in
        gaps: shot.gaps, side: !!shot.side,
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
      if (next && next.combo && !this.compatible(next, ball)) next.combo = 0;
      this.emit('land', { x: shot.x, y: shot.y, c: ball.c, side: !!shot.side });
      return true;
    }

    tickPowers(dt) {
      const s = this.s;
      let powers = 0, specials = 0;
      for (const chain of s.chains) {
        for (const b of chain.balls) {
          if (b.p && (b.pt -= dt) <= 0) { delete b.p; delete b.pt; }
          if (b.p) powers++;
          if (b.special) specials++;
        }
      }
      if (s.full) return;
      const cozy = s.mode === 'cozy';
      if ((s.specialIn -= dt) <= 0) {
        s.specialIn = 12;
        if (specials < 3) this.decorate(true);
      }
      if ((s.powerIn -= dt) <= 0) {
        s.powerIn = cozy ? 5 + this.rand() * 3 : 7 + this.rand() * 8;
        if (powers < (cozy ? 3 : 2)) this.decorate(false);
      }
    }

    decorate(special) {
      const s = this.s, world = this.level.world + 1;
      const unlocks = special ? SPECIAL_WORLD : POWER_WORLD;
      const kinds = (special ? SPECIALS : POWERS).filter(kind => {
        if (!this.enabled(kind) || unlocks[kind] > world) return false;
        if (kind === 'shield' && (s.shield || s.mode === 'cozy')) return false;
        return s.mode !== 'cozy' || !BLOCKERS.includes(kind);
      });
      if (!kinds.length) return;
      const pool = [];
      s.chains.forEach((chain, i) => {
        const track = this.tracks[i];
        for (const b of chain.balls) {
          if (b.w === 1 && !b.p && !b.special && !this.hidden(track, b.d)) pool.push({ b, track });
        }
      });
      if (pool.length < 8) return;
      const { b, track } = pool[this.randInt(pool.length)];
      const first = special ? 'firstSpecial' : 'firstPower';
      const intro = s[first] ? kinds.filter(kind => unlocks[kind] === world) : [];
      const kind = intro.length === 1 ? intro[0] : kinds[this.randInt(kinds.length)];
      if (special) {
        if (kind === 'linked') {
          const mates = pool.filter(o => o.track === track && o.b !== b);
          if (!mates.length) return;
          const mate = mates[this.randInt(mates.length)].b;
          mate.special = kind;
          b.link = mate.link = b.id;
        }
        b.special = kind;
      } else {
        b.p = kind;
        b.pt = POWER_LIFE;
      }
      s[first] = false;
      this.emit(special ? 'special' : 'powerShown', { kind, ...this.where(track, b.d) });
    }

    tickTreat(dt) {
      const s = this.s;
      if (!this.enabled('fish')) return;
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
      const points = 500 * this.multiplier();
      this.emit('treat', { x: t.x, y: t.y, points, side: !!shot.side });
      s.treat = null;
      this.score(points);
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
        s.retreat = Math.max(s.retreat, 1.6);
        this.emit('round', { n: s.round });
      } else {
        s.full = true;
        s.retreat = Math.max(s.retreat, 1.3);
        // Orbs still waiting outside the entrance never come in.
        s.chains.forEach((c, i) => {
          c.balls = c.balls.filter((b) => b.d > -R);
          // A last frozen orb or a link to a discarded mate must be playable.
          for (const b of c.balls) if (BLOCKERS.includes(b.special)) this.free(b, this.tracks[i]);
        });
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
        if (s.mode === 'cozy' || s.shield) {
          // Ease all tracks back together. A shot expanding right at the
          // edge must have enough space to finish before the shield expires.
          s.chains.forEach((c, i) => {
            if (!c.balls.length) return;
            const delta = Math.max(0, c.balls.at(-1).d - this.tracks[i].length + 2 * D);
            for (const b of c.balls) { b.d -= delta; b.v = Math.min(0, b.v); }
          });
          s.retreat = 2.6;
          this.emit('rewind', { shield: s.shield });
          s.shield = false;
          return;
        }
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
        const time = s.mode !== 'cozy' && s.t < this.level.ace ? Math.round((this.level.ace - s.t) * 2) * 10 + 500 : 0;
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
  MZ.SPECIALS = SPECIALS;
  MZ.POWER_WORLD = POWER_WORLD;
  MZ.SPECIAL_WORLD = SPECIAL_WORLD;
})(typeof window !== 'undefined' ? window : globalThis);
