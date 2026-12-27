// Worlds and levels. Coordinates are in a 1000 x 1600 upright world; the
// renderer turns the whole board sideways when the phone is in landscape.
(function (root) {
  const MZ = (root.MZ = root.MZ || {});

  const { spiral, mirror, flip, turn, reverse, knot, wave, SHAPES } = MZ.shapes;

  // speed: orb units per second. target: points that fill the meter.
  // run: chance the next orb repeats the colour before it (higher is easier).
  const WORLDS = [
    {
      name: 'Gumdrop Garden',
      look: { bg: ['#ffd9ea', '#ff9fc6'], blob: ['#ffeef6', '#ffc1dc'], groove: ['#7d2458', '#a93a78'], stripe: '#ff3f86', accent: '#ff3f86', decor: ['#ff5b9a', '#ffd23f', '#5fd0ff', '#8be06a', '#b57bff'] },
      levels: [
        { tracks: [{ points: spiral({ rx: [430, 345], ry: [735, 610], a0: -112, turns: 1.12, pow: 0.75 }) }], kizzy: [500, 800], colors: 3, speed: 46, target: 1000, run: 0.46, start: 0.34, ace: 45 },
        { tracks: [{ points: SHAPES.snake }], kizzy: [500, 900], colors: 4, speed: 50, target: 1400, run: 0.44, start: 0.34, ace: 55 },
        { tracks: [{ points: spiral({ rx: [435, 290], ry: [740, 540], a0: 160, turns: 1.35, dir: -1, pow: 0.75 }) }], kizzy: [500, 800], colors: 4, speed: 56, target: 1800, run: 0.42, start: 0.36, ace: 65 },
      ],
    },
    {
      name: 'Lollipop Lagoon',
      look: { bg: ['#c9f7f4', '#6fdbe6'], blob: ['#e9fffc', '#a4ecee'], groove: ['#0c5372', '#157a99'], stripe: '#ff5f8f', accent: '#ff5f8f', decor: ['#ff6fa5', '#ffe14d', '#3fb6ff', '#ff9d3f', '#ffffff'] },
      levels: [
        { tracks: [{ points: SHAPES.doubleU }], kizzy: [500, 850], colors: 4, speed: 66, target: 2100, run: 0.4, start: 0.36, ace: 85 },
        { tracks: [{ points: SHAPES.heart, smooth: 40 }], kizzy: [500, 760], colors: 4, speed: 64, target: 2300, run: 0.38, start: 0.34, ace: 85 },
        { tracks: [{ points: spiral({ rx: [435, 270], ry: [740, 510], a0: 90, turns: 1.5, pow: 0.75 }), tunnels: [[0.3, 0.38], [0.62, 0.68]] }], kizzy: [500, 800], colors: 4, speed: 72, target: 2500, run: 0.38, start: 0.36, ace: 90 },
      ],
    },
    {
      name: 'Cupcake Canyon',
      look: { bg: ['#ffe9c4', '#ffb876'], blob: ['#fff6e2', '#ffd6a0'], groove: ['#6e2f1c', '#95492c'], stripe: '#ff6a3d', accent: '#e8432e', decor: ['#ff7fae', '#fff3d6', '#8a4b2f', '#ffcf3d', '#7fd6c2'] },
      levels: [
        { tracks: [{ points: SHAPES.zigzag }], kizzy: [480, 1230], colors: 4, speed: 76, target: 2700, run: 0.37, start: 0.34, ace: 95 },
        { tracks: [{ points: SHAPES.scallops, smooth: 8 }], kizzy: [500, 800], colors: 5, speed: 68, target: 2800, run: 0.38, start: 0.34, ace: 90 },
        { tracks: [{ points: SHAPES.columns }], kizzy: [500, 330], colors: 5, speed: 46, target: 2700, run: 0.37, start: 0.33, ace: 135 },
      ],
    },
    {
      name: 'Soda Pop Skies',
      look: { bg: ['#dcd6ff', '#9c93ff'], blob: ['#f3f0ff', '#c0b8ff'], groove: ['#33207a', '#5138a6'], stripe: '#ffb01f', accent: '#ff4fa3', decor: ['#ff77b7', '#8df0ff', '#fff27a', '#ffffff', '#7dffb8'] },
      levels: [
        { tracks: [{ points: SHAPES.catHead, smooth: 22 }], kizzy: [500, 880], colors: 5, speed: 83, target: 3100, run: 0.36, start: 0.33, ace: 145 },
        { tracks: [{ points: SHAPES.ribbon, tunnels: [[0.5, 0.55]] }], kizzy: [500, 1160], weave: true, colors: 5, speed: 76, target: 3200, run: 0.35, start: 0.33, ace: 135 },
        { tracks: [{ points: mirror(spiral({ rx: [438, 235], ry: [742, 470], a0: 180, turns: 1.85, pow: 0.75 })), tunnels: [[0.24, 0.3], [0.5, 0.56], [0.78, 0.82]] }], kizzy: [500, 800], colors: 5, speed: 80, target: 3500, run: 0.34, start: 0.34, ace: 130 },
      ],
    },
    {
      name: 'Rainbow Palace',
      look: { bg: ['#ffd3f3', '#c58bff'], blob: ['#fff0fc', '#e6b8ff'], groove: ['#3a1257', '#642a8c'], stripe: '#26c6ff', accent: '#d81bb0', decor: ['#ff4f8b', '#ffb13d', '#ffe94d', '#4fe08a', '#4fb8ff'] },
      levels: [
        { tracks: [{ points: SHAPES.half }, { points: turn(SHAPES.half) }], kizzy: [500, 800], colors: 5, speed: 32, target: 3700, run: 0.36, start: 0.3, ace: 140 },
        { tracks: [{ points: flip(SHAPES.doubleU), tunnels: [[0.2, 0.26], [0.7, 0.76]] }], kizzy: [500, 750], colors: 6, speed: 68, target: 3900, run: 0.36, start: 0.32, ace: 180 },
        { tracks: [{ points: spiral({ rx: [438, 218], ry: [742, 440], a0: -90, turns: 2, pow: 0.75 }), tunnels: [[0.33, 0.38], [0.66, 0.7]] }], kizzy: [500, 800], colors: 6, speed: 72, target: 4300, run: 0.34, start: 0.33, ace: 180 },
      ],
    },
    {
      name: 'Citrus Splash',
      look: { bg: ['#fff7b8', '#ffd54d'], blob: ['#fffde6', '#ffe98a'], groove: ['#0b5a55', '#13857a'], stripe: '#ff7a1a', accent: '#ff7a1a', decor: ['#ff9d1f', '#a4db3a', '#ff5f6d', '#ffffff', '#ffe600'] },
      levels: [
        { tracks: [{ points: SHAPES.fish, smooth: 30 }], kizzy: [500, 720], colors: 5, speed: 76, target: 3200, run: 0.36, start: 0.33, ace: 120 },
        { tracks: [{ points: reverse(spiral({ rx: [436, 262], ry: [741, 500], a0: -90, turns: 1.6, pow: 0.75 })) }], kizzy: [500, 800], colors: 5, speed: 83, target: 3300, run: 0.36, start: 0.33, ace: 120 },
        { tracks: [{ points: knot(3, 0.76, 0.24, 438, 735), smooth: 10 }], weave: true, kizzy: [500, 800], colors: 5, speed: 80, target: 3400, run: 0.36, start: 0.33, ace: 120 },
      ],
    },
    {
      name: 'Minty Frost',
      look: { bg: ['#eafff8', '#a5ecd6'], blob: ['#ffffff', '#c9f6e8'], groove: ['#4a2438', '#70394f'], stripe: '#16b99a', accent: '#0fa88b', decor: ['#ff6f9f', '#ffffff', '#5fd8c0', '#8a5a44', '#ffd45c'] },
      levels: [
        { tracks: [{ points: SHAPES.sideRows }], kizzy: [790, 800], colors: 5, speed: 63, target: 3500, run: 0.35, start: 0.32, ace: 160 },
        { tracks: [{ points: spiral({ rx: [438, 438], ry: [742, 742], a0: -82, turns: 0.94, pow: 0.75 }) }, { points: spiral({ rx: [318, 318], ry: [610, 610], a0: 98, turns: 0.92, dir: -1, pow: 0.78 }) }], kizzy: [500, 800], colors: 5, speed: 39, target: 3600, run: 0.36, start: 0.3, ace: 145 },
        { tracks: [{ points: SHAPES.snail }], kizzy: [500, 985], colors: 5, speed: 94, target: 3700, run: 0.35, start: 0.32, ace: 135 },
      ],
    },
    {
      name: 'Licorice Lane',
      look: { bg: ['#5b3a6e', '#2c1a3d'], blob: ['#6d4a82', '#442a58'], groove: ['#0f0a16', '#2a2036'], stripe: '#ff4fa3', accent: '#ff4fa3', decor: ['#ff5fb0', '#4fd8ff', '#ffe14d', '#7dff9a', '#ffffff'] },
      levels: [
        { tracks: [{ points: SHAPES.em, smooth: 20 }], kizzy: [500, 330], colors: 5, speed: 78, target: 3800, run: 0.35, start: 0.32, ace: 160 },
        { tracks: [{ points: SHAPES.hook }, { points: turn(SHAPES.hook) }], kizzy: [500, 800], colors: 6, speed: 35, target: 3900, run: 0.36, start: 0.3, ace: 180 },
        { tracks: [{ points: spiral({ rx: [438, 232], ry: [742, 500], a0: -90, turns: 1, pow: 0.75 }) }, { points: spiral({ rx: [438, 232], ry: [742, 500], a0: 90, turns: 1, pow: 0.75 }) }], kizzy: [500, 800], colors: 6, speed: 36, target: 4000, run: 0.36, start: 0.3, ace: 155 },
      ],
    },
    {
      name: 'Cotton Candy Clouds',
      look: { bg: ['#d6ecff', '#ffc9ec'], blob: ['#ffffff', '#ffe3f6'], groove: ['#24457f', '#3a67ad'], stripe: '#ff8ac6', accent: '#ff6db3', decor: ['#ff9bd0', '#9ad4ff', '#ffffff', '#ffe27a', '#c9a6ff'] },
      levels: [
        { tracks: [{ points: SHAPES.cloud, smooth: 20 }], kizzy: [500, 800], colors: 6, speed: 72, target: 4100, run: 0.36, start: 0.32, ace: 165 },
        { tracks: [{ points: SHAPES.castle }], kizzy: [500, 1080], colors: 6, speed: 69, target: 4200, run: 0.35, start: 0.32, ace: 235 },
        { tracks: [{ points: SHAPES.braid, smooth: 20 }], weave: true, kizzy: [500, 1043], colors: 6, speed: 75, target: 4300, run: 0.35, start: 0.31, ace: 235 },
      ],
    },
    {
      name: 'Starlight Sundae',
      look: { bg: ['#3b2a8c', '#120b3d'], blob: ['#4a38a6', '#241762'], groove: ['#7a1f6b', '#a83391'], stripe: '#ffd23f', accent: '#ffb01f', decor: ['#ffd23f', '#ff7fc4', '#7fe3ff', '#ffffff', '#b98cff'] },
      levels: [
        { tracks: [{ points: SHAPES.star, smooth: 26 }], kizzy: [500, 850], colors: 6, speed: 54, target: 4300, run: 0.36, start: 0.31, ace: 235 },
        { tracks: [{ points: wave(1) }, { points: mirror(wave(1)) }], weave: true, kizzy: [500, 800], colors: 6, speed: 39, target: 4400, run: 0.36, start: 0.3, ace: 240 },
        { tracks: [{ points: knot(5, 0.77, 0.23, 440, 742), smooth: 8 }], weave: true, kizzy: [500, 800], colors: 6, speed: 80, target: 4800, run: 0.35, start: 0.31, ace: 220 },
      ],
    },
  ];

  const LEVELS = [];
  WORLDS.forEach((w, wi) => w.levels.forEach((l, li) => {
    LEVELS.push(Object.assign(l, { id: LEVELS.length, world: wi, stage: li, name: `${w.name} ${li + 1}` }));
  }));

  MZ.WORLDS = WORLDS;
  MZ.LEVELS = LEVELS;

  // Built tracks are kept, since several screens ask for the same ones.
  const built = {};
  MZ.tracksFor = (id) => {
    if (!built[id]) {
      built[id] = LEVELS[id].tracks.map((t) => new MZ.Track(t));
      if (LEVELS[id].weave) MZ.weave(built[id]);
    }
    return built[id];
  };
})(typeof window !== 'undefined' ? window : globalThis);
