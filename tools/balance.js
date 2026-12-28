// node tools/balance.js [games per track per profile] > balance.json
// Use the same seeds for every profile. Each run gets a fresh save so badges
// and stars reflect the individual attempt, not earlier clears.
const assert = require('node:assert/strict');
const { Worker, isMainThread, parentPort } = require('node:worker_threads');
const { play } = require('./bot.js');
require('../js/progress.js');
const { LEVELS, SPECIALS, progress } = globalThis.MZ;

const expansion = ['swipe', 'tuna', 'rainbow', 'shield', 'feather', 'magnet',
  ...SPECIALS, 'superZoom', 'megaZoom'];
const profiles = {
  standard: { every: 1.5, error: 4 },
  fast: { every: 1, error: 2 },
  classic: { every: 1.5, error: 4, off: expansion },
  plain: { every: 1.5, error: 4, off: [...expansion, 'back', 'slow', 'bomb', 'aim', 'zoomies', 'fish'] },
  cozy: { every: 1.5, error: 4, mode: 'cozy' },
};

function measure({ profile, id, seeds }) {
  const { every, error, mode = 'adventure', off = [] } = profiles[profile];
  const settings = Object.fromEntries(off.map(key => [key, false]));
  const row = { name: LEVELS[id].name, wins: 0, losses: 0, timeouts: [], overlaps: [], threeStars: 0, paws: 0, seconds: 0, events: {} };
  for (const seed of seeds) {
    const run = profile + ' level ' + (id + 1) + ' seed ' + seed;
    const save = { reached: 0 };
    progress.restore(save);
    let state, overlap = false;
    const result = play(id, { every, error, seed, mode, settings,
      check(e) {
        if (overlap) return;
        for (const { balls } of e.s.chains) {
          for (let i = 1; i < balls.length; i++) {
            const gap = balls[i].d - balls[i - 1].d;
            const minimum = e.space(balls[i - 1], balls[i]);
            if (!(gap >= minimum - 0.01)) {
              row.overlaps.push({ seed, time: e.s.t, gap, minimum });
              overlap = true;
              return;
            }
          }
        }
      },
      onEvents(s, events) {
        state = s;
        progress.track(save, s, events);
        for (const { type, kind } of events) {
          if (!['powerShown', 'power', 'special', 'zoom', 'superZoom', 'megaZoom', 'rewind', 'treat', 'treatShown'].includes(type)) continue;
          const key = kind || ({ zoom: 'zoomies', treat: 'fish', treatShown: 'fish' })[type] || type;
          assert.notEqual(settings[key], false, run + ' triggered disabled ' + key);
          const event = kind ? type + '.' + kind : type;
          row.events[event] = (row.events[event] || 0) + 1;
        }
      },
    });
    assert.ok(Number.isFinite(result.score + result.t + result.peak), run);
    row.seconds += result.t;
    if (result.won) {
      row.wins++;
      progress.award(save, state);
      if (save.stars[id] === 3) row.threeStars++;
      if (save.paws[id]) {
        row.paws++;
        row.firstPawSeed ??= seed;
      }
      if (mode === 'cozy') {
        assert.ok(save.cozyWins[id] && !save.stars[id] && !save.paws[id], run);
      } else assert.ok(save.stars[id] && !save.cozyWins[id], run);
    } else if (result.lost) row.losses++;
    else row.timeouts.push(seed);
  }
  row.seconds = Math.round(row.seconds);
  return row;
}

function report(seeds, tracks) {
  const results = {};
  for (const [profile, options] of Object.entries(profiles)) {
    const rows = tracks[profile];
    const sum = key => rows.reduce((n, row) => n + row[key], 0);
    const events = {};
    for (const row of rows) {
      for (const [key, n] of Object.entries(row.events)) events[key] = (events[key] || 0) + n;
    }
    const games = seeds.length * rows.length;
    const wins = sum('wins'), losses = sum('losses');
    const timeouts = games - wins - losses;
    const overlaps = rows.reduce((n, row) => n + row.overlaps.length, 0);
    results[profile] = { options, games, wins, losses, timeouts, overlaps, threeStars: sum('threeStars'),
      paws: sum('paws'), meanSeconds: Math.round(sum('seconds') / games), events, tracks: rows };
    if (overlaps || timeouts || (profile === 'cozy' && losses)) process.exitCode = 1;
  }
  console.log(JSON.stringify({ seeds, results }, null, 2));
}

if (!isMainThread) {
  parentPort.on('message', job => parentPort.postMessage(measure(job)));
} else {
  const count = Number(process.argv[2] || 20);
  assert.ok(Number.isSafeInteger(count) && count > 0, 'Expected a positive game count');
  const seeds = Array.from({ length: count }, (_, i) => i * 7919 + 1);
  const tracks = {}, jobs = [];
  for (const profile of Object.keys(profiles)) {
    tracks[profile] = [];
    for (const { id } of LEVELS) jobs.push({ profile, id, seeds });
  }
  let remaining = jobs.length;
  const workers = Math.min(jobs.length, 12, require('node:os').availableParallelism());
  for (let i = 0; i < workers; i++) {
    const worker = new Worker(__filename);
    let job;
    function next() {
      job = jobs.pop();
      if (job) worker.postMessage(job);
      else worker.terminate();
    }
    worker.on('message', row => {
      tracks[job.profile][job.id] = row;
      if (!--remaining) report(seeds, tracks);
      next();
    });
    next();
  }
}
