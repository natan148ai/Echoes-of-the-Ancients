// 0.3: in all five window sizes the whole play area is visible, uncropped.
const { withGame, check } = require('./helpers.cjs');
const SIZES = [[1920, 1080], [1366, 768], [2560, 1440], [3440, 1440], [1024, 640]];

const fs = require('fs');
fs.mkdirSync(`${__dirname}/../test-shots`, { recursive: true });
(async () => {
  await withGame(async ({ page, url, errors }) => {
    await page.goto(url);
    await page.waitForFunction(() => window.__frames > 3);
    for (const [w, h] of SIZES) {
      await page.setViewportSize({ width: w, height: h });
      await page.waitForTimeout(300);
      const r = await page.evaluate(async () => {
        const g = window.__game;
        const { min, max } = g.bounds;
        let worst = 0;
        for (let i = 0; i < 8; i++) {
          const v = g.project([i & 1 ? max[0] : min[0], i & 2 ? max[1] : min[1], i & 4 ? max[2] : min[2]]);
          worst = Math.max(worst, Math.abs(v[0]), Math.abs(v[1]));
        }
        const c = g.renderer.domElement;
        return { worst, cw: c.clientWidth, ch: c.clientHeight };
      });
      check(`${w}x${h} play area inside view`, r.worst <= 1 && r.cw === w && r.ch === h, `max |ndc| = ${r.worst.toFixed(3)}, canvas ${r.cw}x${r.ch}`);
      await page.screenshot({ path: `${__dirname}/../test-shots/cam-${w}x${h}.png` });
    }
    check('no console errors', errors.length === 0, errors.join(' | '));
  });
})();
