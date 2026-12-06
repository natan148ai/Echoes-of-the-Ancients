// 0.3: in all five window sizes the whole play area of every camera zone is visible, uncropped.
const { withGame, check } = require('./helpers.cjs');
const SIZES = [[1920, 1080], [1366, 768], [2560, 1440], [3440, 1440], [1024, 640]];

const fs = require('fs');
fs.mkdirSync(`${__dirname}/../test-shots`, { recursive: true });
(async () => {
  await withGame(async ({ page, url, errors }) => {
    await page.goto(url + '?test');
    await page.waitForFunction(() => window.__frames > 3);
    for (const [w, h] of SIZES) {
      await page.setViewportSize({ width: w, height: h });
      await page.waitForTimeout(300);
      for (const zone of ['open', 'village', 'river', 'bridge']) {
        const r = await page.evaluate(async (zone) => {
          const g = window.__game, raf = () => new Promise((r) => requestAnimationFrame(r));
          g.cameraLock = zone; g.camera.setZone(zone, true); await raf(); await raf();
          const { min, max } = g.zones[zone];
          let worst = 0;
          for (let i = 0; i < 8; i++) {
            const v = g.project([i & 1 ? max[0] : min[0], i & 2 ? max[1] : min[1], i & 4 ? max[2] : min[2]]);
            worst = Math.max(worst, Math.abs(v[0]), Math.abs(v[1]));
          }
          const c = g.renderer.domElement;
          return { worst, cw: c.clientWidth, ch: c.clientHeight };
        }, zone);
        check(`${w}x${h} zone "${zone}" fully in view`, r.worst <= 1 && r.cw === w && r.ch === h, `max |ndc| = ${r.worst.toFixed(3)}`);
        if (w === 1920 || w === 1024) await page.screenshot({ path: `${__dirname}/../test-shots/cam-${zone}-${w}x${h}.png` });
      }
    }
    check('no console errors', errors.length === 0, errors.join(' | '));
  });
})();
