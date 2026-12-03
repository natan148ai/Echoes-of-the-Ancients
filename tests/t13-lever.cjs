// 1.3: Enter holds the lever, bridge steadies and wind doesn't push; Enter again releases and it sways again.
const { withGame, check } = require('./helpers.cjs');

(async () => {
  await withGame(async ({ page, url, errors }) => {
    await page.goto(url + '?test');
    await page.waitForFunction(() => window.__frames > 3);
    // Plank motion over 1 s (max |rotation| across planks).
    const motion = () => page.evaluate(async () => {
      let m = 0; const t0 = performance.now();
      while (performance.now() - t0 < 1000) {
        for (const p of __game.bridge.planks) m = Math.max(m, Math.abs(p.rotation.x));
        await new Promise((r) => requestAnimationFrame(r));
      }
      return m;
    });
    const before = await motion();
    // Walk to the lever: put Tam on the east bank next to it, then press Enter.
    await page.evaluate(() => __game.tam.pos.set(13.0, 1.4));
    await page.keyboard.press('Enter');
    await page.waitForTimeout(200);
    const held = await page.evaluate(() => __game.lever.held && __game.bridge.held);
    await page.waitForTimeout(2500);
    const during = await motion();
    // Try to walk while holding: Tam should not move.
    const p0 = await page.evaluate(() => __game.tam.pos.x);
    await page.keyboard.down('ArrowLeft'); await page.waitForTimeout(500); await page.keyboard.up('ArrowLeft');
    const p1 = await page.evaluate(() => __game.tam.pos.x);
    // Wind does not push while held, even on the open deck (forced here to prove it).
    const pushed = await page.evaluate(async () => {
      const g = __game, raf = () => new Promise((r) => requestAnimationFrame(r));
      const h = g.wind.hits, keep = g.tam.pos.clone();
      g.tam.pos.set(6, 0); g.wind.t = 5.5 + 1.25 + 0.3;
      for (let i = 0; i < 30; i++) await raf();
      const n = g.wind.hits - h; g.tam.pos.copy(keep); return n;
    });
    await page.keyboard.press('Enter');
    await page.waitForTimeout(2500);
    const released = await page.evaluate(() => !__game.lever.held && !__game.bridge.held);
    const after = await motion();
    check('Enter near lever holds it', held);
    check('bridge sways before', before > 0.05, before.toFixed(3));
    check('bridge steady while held', during < 0.005, during.toFixed(4));
    check('Tam stays at the lever while holding', Math.abs(p1 - p0) < 0.01);
    check('wind does not push while held', pushed === 0);
    check('Enter again releases', released);
    check('bridge sways again after release', after > 0.05, after.toFixed(3));
    check('no console errors', errors.length === 0, errors.join(' | '));
  });
})();
