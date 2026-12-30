// A refillable toy ring, independent of level rules, progress and saves.
(function (root) {
  const MZ = (root.MZ = root.MZ || {});
  const pattern = [0, 0, 1, 2, 2, 3, 4, 4, 5, 1, 1, 3];
  const count = pattern.length * 3, step = 2 * Math.PI / count;
  const radius = 375, size = 2.35;
  const flight = 0.16;
  const wrap = i => (i + count) % count;

  class HomeRing {
    constructor() {
      this.rotation = 0;
      this.slots = Array.from({ length: count }, (_, i) => ({ color: pattern[i % pattern.length], refill: 0 }));
      this.current = 0;
      this.next = 1;
      this.shot = null;
    }

    angle(i) { return this.rotation + i * step; }

    target(angle) {
      return wrap(Math.round((angle - this.rotation) / step) % count);
    }

    fire(angle) {
      if (this.shot) return false;
      this.shot = { index: this.target(angle), color: this.current, progress: 0 };
      this.current = this.next;
      this.next = (this.next + 1) % 6;
      return true;
    }

    update(dt, quiet) {
      if (!quiet) this.rotation = (this.rotation + dt * 70 / radius) % (2 * Math.PI);
      for (const slot of this.slots) slot.refill = Math.max(0, slot.refill - dt * 4);
      if (!this.shot) return;
      this.shot.progress += quiet ? 1 : dt / flight;
      if (this.shot.progress < 1) return;
      const { index, color } = this.shot;
      this.shot = null;
      // Every shot pops its target. A color match pops the whole connected group.
      const hits = new Set([index]);
      if (this.slots[index].color === color) {
        for (const dir of [-1, 1]) {
          let i = wrap(index + dir);
          while (!hits.has(i) && this.slots[i].color === color) {
            hits.add(i);
            i = wrap(i + dir);
          }
        }
      }
      return Array.from(hits, i => {
        const slot = this.slots[i], old = slot.color;
        slot.color = (old + 1 + i % 3) % 6;
        slot.refill = quiet ? 0 : 1;
        return { angle: this.angle(i), color: old };
      });
    }
  }

  MZ.HomeRing = HomeRing;
  MZ.TITLE = { id: 40, world: 0, kizzy: [500, 500], loop: true, radius, size };
})(typeof window === 'undefined' ? globalThis : window);
