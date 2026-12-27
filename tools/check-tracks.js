// Measures every track (fit, spacing between lanes, clearance around Kizzy)
// and writes an SVG contact sheet. Usage: node tools/check-tracks.js [out.svg]
require('../js/path.js');
require('../js/tracks.js');
require('../js/levels.js');
const { LEVELS, tracksFor, W, H } = globalThis.MZ;

function laneGap(tracks) {
  let worst = 1e9;
  tracks.forEach((t, ti) => {
    tracks.forEach((u, ui) => {
      for (let i = 0; i < t.pts.length; i += 4) {
        for (let j = ui === ti ? i + 60 : 0; j < u.pts.length; j += 4) {
          const di = i * 4, dj = j * 4;
          if (t.inTunnel(di) || u.inTunnel(dj)) continue;
          const g = Math.hypot(t.pts[i][0] - u.pts[j][0], t.pts[i][1] - u.pts[j][1]);
          if (g < worst) worst = g;
        }
      }
    });
  });
  return worst;
}

function tightest(t) {
  let worst = 1e9;
  for (let d = 40; d < t.length - 40; d += 8) {
    const a = t.at(d - 32), b = t.at(d + 32);
    worst = Math.min(worst, Math.hypot(a.x - b.x, a.y - b.y));
  }
  return worst;
}

function report() {
  return LEVELS.map((l) => {
    const tracks = tracksFor(l.id);
    const all = tracks.flatMap((t) => t.pts);
    return {
      id: l.id,
      name: l.name,
      orbs: tracks.map((t) => Math.round(t.length / 64)).join('+'),
      laneGap: Math.round(laneGap(tracks)),
      kizzy: Math.round(Math.min(...tracks.map((t) => t.distanceTo(...l.kizzy)))),
      edge: Math.round(Math.min(...all.map(([x, y]) => Math.min(x, y, W - x, H - y)))),
      chord: Math.round(Math.min(...tracks.map(tightest))),
    };
  });
}

module.exports = { report };

if (require.main === module) {
  console.table(report());
  if (process.argv[2]) {
    const cells = LEVELS.map((l, i) => {
      const x = (i % 8) * 1080, y = Math.floor(i / 8) * 1720;
      const lines = tracksFor(l.id).map((t) => {
        const d = (from, to) => 'M' + t.pts.slice(from / 4, to / 4).filter((_, k) => k % 3 === 0).map((p) => p.map(Math.round).join(' ')).join('L');
        return `<path d="${d(0, t.length)}" fill="none" stroke="#e58" stroke-width="80"/>` +
          t.tunnels.map(([a, b]) => `<path d="${d(a, b)}" fill="none" stroke="#333" stroke-width="90"/>`).join('') +
          t.bridges.map(([a, b]) => `<path d="${d(a, b)}" fill="none" stroke="#e58" stroke-width="80"/>`).join('') +
          `<circle cx="${t.start.x}" cy="${t.start.y}" r="50" fill="#2a2"/><circle cx="${t.end.x}" cy="${t.end.y}" r="50" fill="#a22"/>`;
      }).join('');
      return `<g transform="translate(${x},${y})"><rect width="1000" height="1600" fill="#fff"/>${lines}<circle cx="${l.kizzy[0]}" cy="${l.kizzy[1]}" r="130" fill="#334"/><text x="20" y="1680" font-size="70">${l.id} ${l.name}</text></g>`;
    });
    require('fs').writeFileSync(process.argv[2], `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 8640 6880" width="1728" height="1376"><rect width="8640" height="6880" fill="#ddd"/>${cells.join('')}</svg>`);
  }
}
