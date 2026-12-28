// Renders the game's sounds exactly as the browser would play them, reports how
// loud each one is, and can save them as WAV files to listen to.
// Usage: node tools/listen.js [folder]   (needs a server on port 8123)
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');

const EFFECTS = {
  tap: [1, [[0, 'tap']]], shoot: [1, [[0, 'shoot']]], land: [1, [[0, 'land']]], swap: [1, [[0, 'swap']]], knock: [1, [[0, 'knock']]],
  match3: [2, [[0, 'match', { n: 3, depth: 0 }]]], match6: [2, [[0, 'match', { n: 6, depth: 0 }]]],
  combo2: [2, [[0, 'match', { n: 4, depth: 1 }]]], combo4: [2, [[0, 'match', { n: 5, depth: 3 }]]],
  gap: [1.5, [[0, 'gap']]], streak: [1.5, [[0, 'streak']]], treat: [2, [[0, 'treat']]], treatShown: [1.5, [[0, 'treatShown']]],
  back: [2, [[0, 'power', { kind: 'back' }]]], slow: [2, [[0, 'power', { kind: 'slow' }]]], bomb: [2, [[0, 'power', { kind: 'bomb' }]]], aim: [2, [[0, 'power', { kind: 'aim' }]]],
  full: [3, [[0, 'full']]], round: [2, [[0, 'round']]], won: [4, [[0, 'won']]], lost: [3, [[0, 'lost']]], life: [2, [[0, 'life']]],
  gulp: [1, [[0, 'gulp']]], beat: [1, [[0, 'beat', { danger: 1 }]]], mew: [1.5, [[0, 'mew']]], mrrp: [1.5, [[0, 'mrrp']]], sad: [2, [[0, 'sad']]], greet: [1.5, [[0, 'meow']]], worry: [1.5, [[0, 'worry']]], purr: [3, [[0, 'purr']]],
};

function wav(chans, rate) {
  const n = chans[0].length, b = Buffer.alloc(44 + n * 4);
  b.write('RIFF', 0); b.writeUInt32LE(36 + n * 4, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(2, 22);
  b.writeUInt32LE(rate, 24); b.writeUInt32LE(rate * 4, 28); b.writeUInt16LE(4, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 4, 40);
  for (let i = 0; i < n; i++) for (let c = 0; c < 2; c++) b.writeInt16LE(Math.max(-32768, Math.min(32767, Math.round(chans[c][i] * 32767))), 44 + i * 4 + c * 2);
  return b;
}

(async () => {
  const dir = process.argv[2], browser = await chromium.launch();
  const open = async () => { const p = await browser.newPage(); await p.goto('http://localhost:8123/'); return p; };
  const pages = await Promise.all([open(), open(), open()]), page = pages[0];
  const jobs = Object.entries(EFFECTS).map(([name, [sec, list]]) => ({ name, sec, list }));
  const songs = await page.evaluate(() => MZ.SONGS.map((s) => ({ name: s.name, world: [-1, ...Array(10).keys()].find((w) => MZ.song.forWorld(w) === s) })));
  for (const s of songs) jobs.push({ name: 'song-' + s.name.toLowerCase(), sec: 40, world: s.world });
  const rows = [];
  const work = async (page) => { for (let job; (job = jobs.pop());) {
    const r = await page.evaluate(async ({ sec, list, world }) => {
      const out = await MZ.audio.record(sec, ({ schedule, sound }) => (list ? list.forEach(([, n, e]) => sound(n, e)) : schedule(sec - 1)), world);
      const L = out.getChannelData(0), R = out.getChannelData(1), sr = out.sampleRate;
      let peak = 0, bad = 0;
      for (let i = 0; i < L.length; i++) { const v = Math.max(Math.abs(L[i]), Math.abs(R[i])); if (!Number.isFinite(v)) bad++; peak = Math.max(peak, v); }
      // Loudest 0.2 s, and how much of it survives a phone speaker (above 300 Hz).
      const loud = (x) => { const w = Math.floor(sr * 0.2); let m = 0; for (let i = 0; i + w <= x.length; i += w >> 1) { let e = 0; for (let k = i; k < i + w; k++) e += x[k] * x[k]; m = Math.max(m, e / w); } return 10 * Math.log10(m + 1e-12); };
      const a = 1 / (1 + (2 * Math.PI * 300) / sr), y = new Float32Array(L.length);
      for (let pass = 0, x = L; pass < 2; pass++) { let px = 0, py = 0; const z = new Float32Array(L.length); for (let i = 0; i < x.length; i++) { py = a * (py + x[i] - px); px = x[i]; z[i] = py; } x = z; y.set(z); }
      const pack = (d) => { const b = new Uint8Array(new Int16Array(Float32Array.from(d, (v) => Math.max(-1, Math.min(1, v)) * 32767)).buffer); let s = ''; for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192)); return btoa(s); };
      return { peak, bad, loud: loud(L), phone: loud(y), sr, l: pack(L), r: pack(R) };
    }, job);
    rows.push({ sound: job.name, peak: +r.peak.toFixed(2), 'loudness dB': +r.loud.toFixed(1), 'on a phone dB': +r.phone.toFixed(1), broken: r.bad });
    if (dir) {
      const back = (s) => { const b = Buffer.from(s, 'base64'); return Float32Array.from(new Int16Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)), (v) => v / 32767); };
      fs.writeFileSync(path.join(dir, job.name + '.wav'), wav([back(r.l), back(r.r)], r.sr));
    }
  } };
  await Promise.all(pages.map(work));
  console.table(rows);
  await browser.close();
  if (rows.some((r) => r.broken || r.peak > 1.05 || r.peak < 0.02)) { console.error('A sound is silent, clipped or broken.'); process.exit(1); }
})();
