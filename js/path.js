// Track geometry. A track is a smooth curve sampled by distance, so the game
// can ask "where is the point 1234 units along the track?" in constant time.
(function (root) {
  const MZ = (root.MZ = root.MZ || {});

  MZ.W = 1000; // world size, always described upright (portrait)
  MZ.H = 1600;
  MZ.R = 32; // orb radius
  MZ.D = 64; // orb diameter

  const STEP = 4; // distance between stored samples

  function catmull(points) {
    const out = [];
    const n = points.length;
    for (let i = 0; i < n - 1; i++) {
      const p0 = points[Math.max(0, i - 1)];
      const p1 = points[i];
      const p2 = points[i + 1];
      const p3 = points[Math.min(n - 1, i + 2)];
      for (let k = 0; k < 24; k++) {
        const t = k / 24, t2 = t * t, t3 = t2 * t;
        out.push([0, 1].map((a) =>
          0.5 * (2 * p1[a] + (p2[a] - p0[a]) * t +
            (2 * p0[a] - 5 * p1[a] + 4 * p2[a] - p3[a]) * t2 +
            (3 * p1[a] - p0[a] - 3 * p2[a] + p3[a]) * t3)));
      }
    }
    out.push(points[n - 1].slice());
    return out;
  }

  function resample(pts, step) {
    const out = [pts[0].slice()];
    let carry = 0;
    for (let i = 1; i < pts.length; i++) {
      const [ax, ay] = pts[i - 1], [bx, by] = pts[i];
      const len = Math.hypot(bx - ax, by - ay);
      let at = step - carry;
      while (at <= len) {
        const t = at / len;
        out.push([ax + (bx - ax) * t, ay + (by - ay) * t]);
        at += step;
      }
      carry = len - (at - step);
    }
    return out;
  }

  // Rounds off corners that would be too tight for a row of orbs.
  function relax(pts, passes) {
    const n = pts.length;
    let x = Float64Array.from(pts, (q) => q[0]), y = Float64Array.from(pts, (q) => q[1]);
    let u = x.slice(), v = y.slice();
    for (let p = 0; p < passes; p++) {
      for (let i = 1; i < n - 1; i++) {
        u[i] = (x[i - 1] + 2 * x[i] + x[i + 1]) / 4;
        v[i] = (y[i - 1] + 2 * y[i] + y[i + 1]) / 4;
      }
      [x, u, y, v] = [u, x, v, y];
    }
    return Array.from(x, (q, i) => [q, y[i]]);
  }

  class Track {
    // def: {points, smooth, tunnels: [[from, to]] as fractions of the length}
    constructor(def) {
      let pts = resample(catmull(def.points), 10);
      pts = relax(pts, def.smooth == null ? 40 : def.smooth);
      pts = resample(pts, STEP);
      this.pts = pts;
      this.length = (pts.length - 1) * STEP;
      this.tunnels = (def.tunnels || []).map(([a, b]) => [a * this.length, b * this.length]);
      this.bridges = []; // stretches that pass over a tunnel
      this.start = this.at(0);
      this.end = this.at(this.length);
    }

    at(d, out) {
      out = out || {};
      const p = this.pts, n = p.length - 1;
      if (d <= 0) {
        const dx = (p[1][0] - p[0][0]) / STEP, dy = (p[1][1] - p[0][1]) / STEP;
        out.x = p[0][0] + dx * d;
        out.y = p[0][1] + dy * d;
        out.a = Math.atan2(dy, dx);
        return out;
      }
      const f = Math.min(d / STEP, n - 1e-6), i = Math.floor(f), t = f - i;
      const a = p[i], b = p[i + 1];
      out.x = a[0] + (b[0] - a[0]) * t;
      out.y = a[1] + (b[1] - a[1]) * t;
      const q = p[Math.min(n, i + 3)], o = p[Math.max(0, i - 2)];
      out.a = Math.atan2(q[1] - o[1], q[0] - o[0]);
      return out;
    }

    inTunnel(d) {
      for (const [a, b] of this.tunnels) if (d > a && d < b) return true;
      return false;
    }

    // Distances along the track where the segment p->q crosses it.
    crossings(px, py, qx, qy) {
      const hits = [], p = this.pts, J = 5;
      const rx = qx - px, ry = qy - py;
      const near = Math.hypot(rx, ry) + J * STEP;
      for (let i = 0; i + J < p.length; i += J) {
        const a = p[i], b = p[i + J];
        // Too far away to cross here, or anywhere in the next stretch.
        const away = Math.hypot(a[0] - px, a[1] - py) - near;
        if (away > 0) { i += Math.floor(away / (J * STEP)) * J; continue; }
        const sx = b[0] - a[0], sy = b[1] - a[1];
        const den = rx * sy - ry * sx;
        if (Math.abs(den) < 1e-9) continue;
        const t = ((a[0] - px) * sy - (a[1] - py) * sx) / den;
        const u = ((a[0] - px) * ry - (a[1] - py) * rx) / den;
        if (t >= 0 && t < 1 && u >= 0 && u < 1) hits.push((i + u * J) * STEP);
      }
      return hits;
    }

    distanceTo(x, y) {
      let best = 1e9;
      for (let i = 0; i < this.pts.length; i += 3) {
        const q = this.pts[i];
        const h = (q[0] - x) ** 2 + (q[1] - y) ** 2;
        if (h < best) best = h;
      }
      return Math.sqrt(best);
    }
  }

  // Where tracks cross, one strand dives under the other. Going along a strand
  // it alternates under, over, under, so the whole thing looks woven.
  MZ.weave = function (tracks) {
    const J = 5, found = [];
    tracks.forEach((t, ti) => {
      for (let i = 0; i + J < t.pts.length; i += J) {
        const p = t.pts[i], q = t.pts[i + J], d = i * STEP;
        tracks.forEach((u, ui) => {
          if (ui < ti) return;
          for (const e of u.crossings(p[0], p[1], q[0], q[1])) {
            if (ui === ti && e < d + 200) continue;
            found.push({ a: [t, d + (J * STEP) / 2], b: [u, e] });
          }
        });
      }
    });
    const visits = new Map(tracks.map((t) => [t, []]));
    found.forEach((x) => { visits.get(x.a[0]).push([x.a[1], x]); visits.get(x.b[0]).push([x.b[1], x]); });
    visits.forEach((list) => list.sort((m, n) => m[0] - n[0]));
    for (const x of found) {
      const [t, d] = x.a, [u, e] = x.b;
      const turn = Math.abs(Math.sin(t.at(d).a - u.at(e).a)), cos = Math.sqrt(1 - turn * turn);
      const half = (50 * (1 + cos)) / Math.max(0.35, turn); // where the lanes stop overlapping
      const first = visits.get(t).findIndex((v) => v[1] === x && v[0] === d) % 2 === 0;
      const [low, high] = first ? [x.a, x.b] : [x.b, x.a];
      low[0].tunnels.push([low[1] - half - 12, low[1] + half + 12]);
      high[0].bridges.push([high[1] - half - 4, high[1] + half + 4]);
    }
    return tracks;
  };

  MZ.Track = Track;
  MZ.TRACK_STEP = STEP;
})(typeof window !== 'undefined' ? window : globalThis);
