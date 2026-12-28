// Plays levels automatically, to find rule bugs and to tune difficulty.
// Usage: node tools/bot.js [games per level] [seconds between shots] [aim error in degrees]
require('../js/path.js');
require('../js/tracks.js');
require('../js/levels.js');
require('../js/engine.js');
const { Engine, LEVELS } = globalThis.MZ;

// Picks an angle and says whether swapping first is better.
function choose(e, random = Math.random, { noSwap, huntFish } = {}) {
  const s = e.s, [kx, ky] = e.level.kizzy;
  let best = { value: -1, angle: random() * Math.PI * 2, swap: false };
  const keep = s.angle;
  if (huntFish && s.treat) {
    const dx = s.treat.x - kx, dy = s.treat.y - ky;
    s.angle = Math.atan2(dy, dx);
    const clear = !e.trace(Math.hypot(dx, dy)).hit, angle = s.angle;
    s.angle = keep;
    if (clear) return { value: Infinity, angle, swap: false };
  }
  s.chains.forEach((chain, ci) => {
    const track = e.tracks[ci], balls = chain.balls;
    for (let i = 0; i < balls.length; i++) {
      if (e.hidden(track, balls[i].d)) continue;
      const p = track.at(balls[i].d);
      s.angle = Math.atan2(p.y - ky, p.x - kx);
      const seen = e.trace(3000).hit;
      if (!seen || Math.hypot(seen.x - p.x, seen.y - p.y) > 2) continue;
      const target = balls[i];
      // Mystery pom-poms conceal their colour from the bot too. Prefer a
      // visible match, then try revealing one instead of firing into space.
      if (target.special === 'mystery') {
        if (best.value < 0) best = { value: 0, angle: s.angle, swap: false };
        continue;
      }
      const hand = s.zoom > 0 ? [target.c] : noSwap ? [s.cur] : [s.cur, s.next];
      hand.forEach((mine, k) => {
        const matches = ball => ball.special !== 'mystery' && (ball.c === mine || ball.special === 'wild');
        if (!matches(target)) return;
        let a = i, b = i;
        while (a > 0 && matches(balls[a - 1]) && e.touching(balls, a)) a--;
        while (b < balls.length - 1 && matches(balls[b + 1]) && e.touching(balls, b + 1)) b++;
        const n = b - a + 1;
        const left = balls[a - 1], right = balls[b + 1];
        const chained = left && right && left.special !== 'mystery' && right.special !== 'mystery' && e.compatible(left, right);
        const front = target.d / track.length;
        const power = balls.slice(a, b + 1).some((o) => o.p) ? 8 : 0;
        const value = (n >= 2 ? 20 + n + (chained ? 12 : 0) + power : 5 + n) + front * 6 - k;
        if (value > best.value) best = { value, angle: s.angle, swap: k === 1 };
      });
    }
  });
  s.angle = keep;
  return best;
}

function play(levelId, opts) {
  const o = Object.assign({ every: 0.9, error: 1.5, seed: 1, mode: 'adventure', limit: 900 }, opts);
  const e = new Engine(levelId, { seed: o.seed, mode: o.mode, settings: o.settings });
  // Use a separate stream for taps so timing and aim are reproducible.
  let seed = o.seed + 17;
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const rnd = () => random() + random() - 1;
  let wait = 1.5, peak = 0;
  while (e.s.t < o.limit && e.s.phase === 'play') {
    e.update(1 / 60);
    if (o.check) o.check(e);
    peak = Math.max(peak, e.danger());
    if ((wait -= 1 / 60) <= 0) {
      const pick = choose(e, random, o);
      if (pick.swap) e.swap();
      e.s.angle = pick.angle + rnd() * o.error * Math.PI / 180;
      e.shoot();
      wait = o.every * (0.7 + random() * 0.6);
    }
    const events = e.drain();
    if (o.onEvents && events.length) o.onEvents(e.s, events);
  }
  return { won: e.s.phase === 'won', lost: e.s.phase === 'lost', t: e.s.t, score: e.s.score, round: e.s.round, combo: e.s.bestCombo, peak };
}

module.exports = { play, choose };

// One worker per level, spread over the available cores.
const { Worker, isMainThread, parentPort, workerData } = require('worker_threads');
const avg = (a) => (a.length ? Math.round(a.reduce((x, y) => x + y, 0) / a.length) : '-');

function measure({ id, games, every, error, endless }) {
  const l = LEVELS[id], r = [], z = [];
  for (let g = 0; g < games; g++) {
    if (endless) z.push(play(id, { every, error, seed: g + 5, mode: 'endless' }));
    else r.push(play(id, { every, error, seed: g * 7919 + 1 }));
  }
  if (endless) return { level: l.name, round: avg(z.map((x) => x.round)), time: avg(z.map((x) => x.t)), score: avg(z.map((x) => x.score)) };
  const wins = r.filter((x) => x.won);
  return {
    level: l.name, win: Math.round((100 * wins.length) / games) + '%', stuck: r.filter((x) => !x.won && !x.lost).length,
    winTime: avg(wins.map((x) => x.t)), lossTime: avg(r.filter((x) => x.lost).map((x) => x.t)),
    threeStars: wins.filter(x => x.t < l.ace && x.combo >= 2).length,
    score: avg(wins.map((x) => x.score)), danger: avg(r.map((x) => x.peak * 100)),
  };
}

if (!isMainThread && workerData && workerData.bot) {
  parentPort.on('message', (job) => parentPort.postMessage([job.id, measure(job)]));
} else if (require.main === module) {
  const games = +process.argv[2] || 12, every = +process.argv[3] || 0.9, error = +process.argv[4] || 1.5;
  const endless = process.argv[5] === 'endless';
  console.log(`${games} games per level, a shot every ${every}s, ${error} degrees of error${endless ? ', endless' : ''}`);
  const jobs = LEVELS.map((l) => ({ id: l.id, games, every, error, endless })).reverse(), rows = [];
  for (let i = 0; i < Math.min(jobs.length, require('os').cpus().length); i++) {
    const w = new Worker(__filename, { workerData: { bot: true } });
    const give = () => (jobs.length ? w.postMessage(jobs.shift()) : w.terminate());
    w.on('message', ([id, row]) => {
      rows[id] = row;
      if (rows.filter(Boolean).length === LEVELS.length) console.table(rows);
      give();
    });
    w.on('error', (err) => { console.error(err); process.exit(1); });
    give();
  }
}
