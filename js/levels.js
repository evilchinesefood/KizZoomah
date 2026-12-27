// Worlds and levels. Coordinates are in a 1000 x 1600 upright world; the
// renderer turns the whole board sideways when the phone is in landscape.
(function (root) {
  const MZ = (root.MZ = root.MZ || {});

  const rad = (deg) => (deg * Math.PI) / 180;

  // Rounded spiral. pow < 1 squares it off so it fills a tall screen better.
  function spiral(o) {
    const pts = [];
    const steps = Math.ceil(o.turns * 28);
    const p = o.pow || 0.8;
    const dir = o.dir || 1;
    const sq = (v) => Math.sign(v) * Math.abs(v) ** p;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const a = rad(o.a0) + dir * t * o.turns * Math.PI * 2;
      const rx = o.rx[0] + (o.rx[1] - o.rx[0]) * t;
      const ry = o.ry[0] + (o.ry[1] - o.ry[0]) * t;
      pts.push([(o.cx || 500) + rx * sq(Math.cos(a)), (o.cy || 800) + ry * sq(Math.sin(a))]);
    }
    return pts;
  }

  // A frilly cupcake case: one wavy lap, then a smooth one inside it.
  const scallops = [];
  for (let i = 0; i <= 150; i++) {
    const lap = (i / 150) * 1.5, a = rad(-70) + lap * Math.PI * 2;
    const f = Math.max(0, Math.min(1, (lap - 0.78) / 0.3)), inward = f * f * (3 - 2 * f);
    const r = (1 + 0.05 * Math.cos(12 * a) * (1 - inward)) * (1 - 0.35 * inward);
    scallops.push([500 + 405 * r * Math.cos(a), 800 + 690 * r * Math.sin(a)]);
  }

  const heart = [
    [190, 1090], [110, 860], [70, 620], [95, 330], [265, 125], [410, 190], [500, 360], [590, 190],
    [735, 125], [905, 330], [930, 620], [850, 930], [710, 1240], [600, 1430], [500, 1500], [420, 1400],
    [365, 1230], [300, 980], [245, 720], [250, 510], [345, 420],
  ];

  const mirror = (pts) => pts.map(([x, y]) => [1000 - x, y]);
  const flip = (pts) => pts.map(([x, y]) => [x, 1600 - y]);
  const turn = (pts) => pts.map(([x, y]) => [1000 - x, 1600 - y]);

  const doubleU = [
    [80, 1500], [80, 1200], [80, 800], [85, 380], [210, 130], [500, 80], [790, 130], [915, 380],
    [920, 800], [920, 1200], [900, 1440], [800, 1500], [715, 1400], [710, 1100], [710, 800], [690, 460],
    [500, 330], [310, 460], [290, 800], [290, 1100], [300, 1330],
  ];
  const zigzag = [
    [80, 90], [500, 90], [850, 95], [925, 185], [850, 275], [500, 280], [150, 285], [75, 375],
    [150, 465], [500, 470], [850, 475], [925, 565], [850, 655], [500, 660], [150, 665], [75, 755],
    [150, 845], [500, 850], [850, 860], [930, 960], [930, 1250], [900, 1480],
  ];
  const columns = [
    [85, 90], [80, 500], [80, 1000], [85, 1430], [180, 1520], [275, 1430], [280, 1100], [285, 700],
    [385, 600], [485, 700], [490, 1100], [495, 1430], [590, 1520], [685, 1430], [690, 1100], [695, 700],
    [800, 600], [905, 700], [915, 1000], [900, 1430],
  ];
  const catHead = [
    [370, 1520], [190, 1430], [85, 1180], [80, 800], [80, 420], [95, 130], [170, 75], [330, 290],
    [500, 325], [670, 290], [830, 75], [905, 130], [920, 420], [920, 800], [910, 1150], [800, 1400],
    [640, 1450], [450, 1385], [290, 1290], [215, 1060], [210, 800], [255, 590], [500, 480], [745, 590],
    [790, 800], [780, 1050], [700, 1260],
  ];
  const ribbon = [
    [80, 100], [420, 85], [800, 100], [920, 280], [860, 510], [680, 660], [500, 800], [320, 940],
    [120, 1090], [80, 1290], [200, 1500], [500, 1520], [800, 1500], [920, 1290], [880, 1090], [680, 940],
    [500, 800], [320, 660], [150, 500], [110, 340], [220, 235], [450, 215],
  ];
  const snake = [
    [80, 95], [500, 85], [840, 105], [925, 230], [820, 345], [500, 350], [200, 370], [85, 540],
    [80, 850], [90, 1250], [230, 1480], [500, 1520], [770, 1480], [910, 1250], [920, 850], [900, 600],
  ];
  const half = [
    [420, 80], [200, 110], [90, 320], [80, 800], [90, 1280], [200, 1490], [420, 1510], [500, 1420],
    [430, 1330], [280, 1270], [215, 1050], [210, 800], [230, 560],
  ];

  // speed: orb units per second. target: points that fill the meter.
  // run: chance the next orb repeats the colour before it (higher is easier).
  const WORLDS = [
    {
      name: 'Gumdrop Garden',
      look: { bg: ['#ffd9ea', '#ff9fc6'], blob: ['#ffeef6', '#ffc1dc'], groove: ['#7d2458', '#a93a78'], stripe: '#ff3f86', accent: '#ff3f86', decor: ['#ff5b9a', '#ffd23f', '#5fd0ff', '#8be06a', '#b57bff'] },
      levels: [
        { tracks: [{ points: spiral({ rx: [430, 345], ry: [735, 610], a0: -112, turns: 1.12, pow: 0.75 }) }], kizzy: [500, 800], colors: 3, speed: 46, target: 1000, run: 0.46, start: 0.34, ace: 45 },
        { tracks: [{ points: snake }], kizzy: [500, 900], colors: 4, speed: 50, target: 1400, run: 0.44, start: 0.34, ace: 55 },
        { tracks: [{ points: spiral({ rx: [435, 290], ry: [740, 540], a0: 160, turns: 1.35, dir: -1, pow: 0.75 }) }], kizzy: [500, 800], colors: 4, speed: 56, target: 1800, run: 0.42, start: 0.36, ace: 65 },
      ],
    },
    {
      name: 'Lollipop Lagoon',
      look: { bg: ['#c9f7f4', '#6fdbe6'], blob: ['#e9fffc', '#a4ecee'], groove: ['#0c5372', '#157a99'], stripe: '#ff5f8f', accent: '#ff5f8f', decor: ['#ff6fa5', '#ffe14d', '#3fb6ff', '#ff9d3f', '#ffffff'] },
      levels: [
        { tracks: [{ points: doubleU }], kizzy: [500, 850], colors: 4, speed: 66, target: 2100, run: 0.4, start: 0.36, ace: 85 },
        { tracks: [{ points: heart, smooth: 40 }], kizzy: [500, 760], colors: 4, speed: 64, target: 2300, run: 0.38, start: 0.34, ace: 85 },
        { tracks: [{ points: spiral({ rx: [435, 270], ry: [740, 510], a0: 90, turns: 1.5, pow: 0.75 }), tunnels: [[0.3, 0.38], [0.62, 0.68]] }], kizzy: [500, 800], colors: 4, speed: 72, target: 2500, run: 0.38, start: 0.36, ace: 90 },
      ],
    },
    {
      name: 'Cupcake Canyon',
      look: { bg: ['#ffe9c4', '#ffb876'], blob: ['#fff6e2', '#ffd6a0'], groove: ['#6e2f1c', '#95492c'], stripe: '#ff6a3d', accent: '#e8432e', decor: ['#ff7fae', '#fff3d6', '#8a4b2f', '#ffcf3d', '#7fd6c2'] },
      levels: [
        { tracks: [{ points: zigzag }], kizzy: [480, 1230], colors: 4, speed: 73, target: 2700, run: 0.37, start: 0.34, ace: 115 },
        { tracks: [{ points: scallops, smooth: 8 }], kizzy: [500, 800], colors: 5, speed: 66, target: 2800, run: 0.38, start: 0.34, ace: 120 },
        { tracks: [{ points: columns }], kizzy: [500, 330], colors: 5, speed: 50, target: 2700, run: 0.37, start: 0.33, ace: 150 },
      ],
    },
    {
      name: 'Soda Pop Skies',
      look: { bg: ['#dcd6ff', '#9c93ff'], blob: ['#f3f0ff', '#c0b8ff'], groove: ['#33207a', '#5138a6'], stripe: '#ffb01f', accent: '#ff4fa3', decor: ['#ff77b7', '#8df0ff', '#fff27a', '#ffffff', '#7dffb8'] },
      levels: [
        { tracks: [{ points: catHead, smooth: 22 }], kizzy: [500, 880], colors: 5, speed: 78, target: 3100, run: 0.36, start: 0.33, ace: 150 },
        { tracks: [{ points: ribbon, cross: true, tunnels: [[0.5, 0.55]] }], kizzy: [500, 1160], colors: 5, speed: 74, target: 3200, run: 0.35, start: 0.33, ace: 160 },
        { tracks: [{ points: mirror(spiral({ rx: [438, 235], ry: [742, 470], a0: 180, turns: 1.85, pow: 0.75 })), tunnels: [[0.24, 0.3], [0.5, 0.56], [0.78, 0.82]] }], kizzy: [500, 800], colors: 5, speed: 83, target: 3500, run: 0.34, start: 0.34, ace: 150 },
      ],
    },
    {
      name: 'Rainbow Palace',
      look: { bg: ['#ffd3f3', '#c58bff'], blob: ['#fff0fc', '#e6b8ff'], groove: ['#3a1257', '#642a8c'], stripe: '#26c6ff', accent: '#d81bb0', decor: ['#ff4f8b', '#ffb13d', '#ffe94d', '#4fe08a', '#4fb8ff'] },
      levels: [
        { tracks: [{ points: half }, { points: turn(half) }], kizzy: [500, 800], colors: 5, speed: 42, target: 3700, run: 0.36, start: 0.3, ace: 155 },
        { tracks: [{ points: flip(doubleU), tunnels: [[0.2, 0.26], [0.7, 0.76]] }], kizzy: [500, 750], colors: 6, speed: 76, target: 3900, run: 0.36, start: 0.32, ace: 190 },
        { tracks: [{ points: spiral({ rx: [438, 218], ry: [742, 440], a0: -90, turns: 2, pow: 0.75 }), tunnels: [[0.33, 0.38], [0.66, 0.7]] }], kizzy: [500, 800], colors: 6, speed: 78, target: 4300, run: 0.34, start: 0.33, ace: 200 },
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
  MZ.tracksFor = (id) => (built[id] = built[id] || LEVELS[id].tracks.map((t) => new MZ.Track(t)));
})(typeof window !== 'undefined' ? window : globalThis);
