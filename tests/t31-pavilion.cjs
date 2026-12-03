// 3.1: at the curve by the river, the keeper's other hand and his lever are in the same frame, no searching,
// in all five window sizes.
const { withGame, check } = require('./helpers.cjs');
const SIZES = [[1920, 1080], [1366, 768], [2560, 1440], [3440, 1440], [1024, 640]];
// Points along the curve: leaving the alley, along the river path, turning north to the pavilion.
const CURVE = [[-20, 6.6], [-17.5, 6], [-14.5, 6], [-14, 3]];

(async () => {
  await withGame(async ({ page, url, errors }) => {
    await page.goto(url + '?test');
    await page.waitForFunction(() => window.__frames > 3);
    await page.evaluate(() => { __game.skipTo('alley'); __game.baker.finish(); __game.wind.enabled = false; });
    for (const [w, h] of SIZES) {
      await page.setViewportSize({ width: w, height: h });
      for (const [x, z] of CURVE) {
        const r = await page.evaluate(async ([x, z]) => {
          const g = __game, raf = () => new Promise((r) => requestAnimationFrame(r));
          g.tam.pos.set(x, z);
          for (let i = 0; i < 4; i++) await raf();
          const t0 = performance.now(); while (!g.camera.settled && performance.now() - t0 < 2000) await raf();
          const k = g.keeper, inView = (v) => { const p = g.project([v.x, v.y, v.z]); return Math.max(Math.abs(p[0]), Math.abs(p[1])); };
          const leverTop = k.grip, leverBase = { x: -12.9, y: 1.3, z: -1.5 };
          const worst = Math.max(inView(k.grip), inView(k.otherShoulder), inView(leverBase), inView(leverTop), inView({ x: k.pos.x, y: 2.9, z: k.pos.y }));
          return { worst, zone: g.camera.zone, holding: k.state === 'holding', arm: k.otherShoulder.distanceTo(k.grip) };
        }, [x, z]);
        check(`${w}x${h} at (${x}, ${z}): hand on the lever and the lever in frame`, r.holding && r.worst <= 0.95, `zone ${r.zone}, max |ndc| ${r.worst.toFixed(2)}, arm ${r.arm.toFixed(2)} m`);
      }
      if (w === 1920) await page.screenshot({ path: `${__dirname}/../test-shots/pavilion-curve.png` });
    }
    check('no console errors', errors.length === 0, errors.join(' | '));
  });
})();
