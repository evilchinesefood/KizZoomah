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
    let cur = pts;
    for (let p = 0; p < passes; p++) {
      const nxt = cur.map((q) => q.slice());
      for (let i = 1; i < cur.length - 1; i++) {
        nxt[i][0] = (cur[i - 1][0] + 2 * cur[i][0] + cur[i + 1][0]) / 4;
        nxt[i][1] = (cur[i - 1][1] + 2 * cur[i][1] + cur[i + 1][1]) / 4;
      }
      cur = nxt;
    }
    return cur;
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
      if (def.cross) {
        for (const [low, high] of this.selfCrossings()) {
          this.tunnels.push([low - 105, low + 105]);
          this.bridges.push([high - 66, high + 66]);
        }
      }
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

    // Where the track runs over itself, as [earlier, later] distances. The
    // earlier pass goes underground.
    selfCrossings() {
      const found = [], p = this.pts, J = 5;
      for (let i = 0; i + J < p.length; i += J) {
        const hits = this.crossings(p[i][0], p[i][1], p[i + J][0], p[i + J][1]);
        const later = hits.find((d) => d > i * STEP + 200);
        if (later) found.push([i * STEP, later]);
      }
      return found;
    }

    // Distances along the track where the segment p->q crosses it.
    crossings(px, py, qx, qy) {
      const hits = [], p = this.pts, J = 5;
      const rx = qx - px, ry = qy - py;
      for (let i = 0; i + J < p.length; i += J) {
        const a = p[i], b = p[i + J];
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

  MZ.Track = Track;
  MZ.TRACK_STEP = STEP;
})(typeof window !== 'undefined' ? window : globalThis);
