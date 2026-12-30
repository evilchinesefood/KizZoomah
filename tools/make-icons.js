// Draws the home screen icons from the game's own Kizzy.
// Usage: serve the folder on port 8123, then: node tools/make-icons.js
const { chromium } = require('playwright');
const path = require('path');
(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN });
  const page = await browser.newPage();
  await page.goto(process.env.URL || 'http://localhost:8123/');
  await page.evaluate(() => Promise.all([...document.images].map(img => img.decode())));
  for (const size of [64, 180, 192, 512]) {
    const url = await page.evaluate((n) => {
      // Render the favicon at high resolution before downsampling for small tabs.
      const side = n === 64 ? 256 : n;
      const c = MZ.makeCanvas(side, side), g = c.getContext('2d');
      g.scale(side / n, side / n);
      const q = g.createLinearGradient(0, 0, n * 0.4, n);
      q.addColorStop(0, '#ffa3c9');
      q.addColorStop(1, '#ff3f86');
      g.fillStyle = q;
      g.fillRect(0, 0, n, n);
      const orbs = n === 64 ? null : new MZ.Orbs(n * 0.12);
      for (let i = 0; orbs && i < 14; i++) {
        const a = (i / 14) * Math.PI * 2 + 0.2;
        orbs.draw(g, [0, 2, 1, 3, 4, 5, 2][i % 7], n / 2 + Math.cos(a) * n * 0.53, n / 2 + Math.sin(a) * n * 0.53, n * 0.118, i, a);
      }
      // The drawing origin is below her eyes. Centre the ear-to-chin silhouette.
      const scale = n / (n === 64 ? 154 : 204);
      g.translate(n / 2, n / 2 + 23 * scale);
      g.scale(scale, scale);
      MZ.drawKizzy(g, { angle: -Math.PI / 2, t: 1, bare: true, mood: 'calm' });
      if (side === n) return c.toDataURL('image/png');
      const small = MZ.makeCanvas(n, n), ctx = small.getContext('2d');
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(c, 0, 0, n, n);
      return small.toDataURL('image/png');
    }, size);
    require('fs').writeFileSync(path.join(__dirname, '..', 'icons', `icon-${size}.png`), Buffer.from(url.split(',')[1], 'base64'));
  }
  await browser.close();
})();
