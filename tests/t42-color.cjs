// 4.1: toon look, grey "sad" world; colour returns when the keeper crosses the door.
// Plays the real ending (hold lever, signal in lulls), then compares screenshot colour (chroma) before and after.
const { withGame, check } = require('./helpers.cjs');

const saturation = (page, png) => page.evaluate(async (b64) => {
  const img = new Image(); img.src = 'data:image/png;base64,' + b64; await img.decode();
  const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
  const g = c.getContext('2d'); g.drawImage(img, 0, 0);
  const d = g.getImageData(0, 0, c.width, c.height).data; let sum = 0, n = 0;
  for (let i = 0; i < d.length; i += 4 * 17) { const mx = Math.max(d[i], d[i + 1], d[i + 2]), mn = Math.min(d[i], d[i + 1], d[i + 2]); sum += (mx - mn) / 255; /* chroma: grey-blue palette stays low, warm colours high */ n++; }
  return sum / n;
}, png.toString('base64'));

(async () => {
  await withGame(async ({ page, url, errors }) => {
    await page.goto(url + '?test');
    await page.waitForFunction(() => window.__frames > 3);
    await page.evaluate(() => { __game.perf.setScale(1); __game.perf.lockScale = true; __game.skipTo('finale'); });
    const info = await page.evaluate(() => ({ toon: __game.look.registry.every((m) => m.isMeshToonMaterial), n: __game.look.registry.length, fog: !!__game.scene.fog }));
    check(`all ${info.n} world materials are toon materials with a sad/fixed pair`, info.toon && info.n > 30);
    check('scene has fog', info.fog);
    await page.waitForTimeout(500);
    const before = await saturation(page, await page.screenshot());
    check('world is grey before the keeper crosses', await page.evaluate(() => __game.look.amount === 0));
    // Sample every frame: when he crosses, and how the colour amount moves after that.
    await page.evaluate(() => { window.__look = []; const f = () => { __look.push([__game.time, __game.keeper.crossed, __game.look.amount]); requestAnimationFrame(f); }; f(); });
    await page.keyboard.press('Enter');
    for (let tries = 0; tries < 5; tries++) {
      await page.waitForFunction(() => __game.wind.phase === 'lull' && __game.wind.t < 0.3, null, { timeout: 12000 });
      await page.keyboard.press('Space');
      await page.waitForFunction(() => ['stopped', 'arrived', 'entering', 'inside'].includes(__game.keeper.state), null, { timeout: 12000 });
      if ((await page.evaluate(() => __game.keeper.state)) !== 'stopped') break;
    }
    await page.waitForFunction(() => __game.keeper.crossed, null, { timeout: 15000 });
    await page.waitForTimeout(3500);
    const s = await page.evaluate(() => __look);
    const i = s.findIndex((r) => r[1]);
    const full = s.find((r) => r[2] >= 1);
    check(`colour was grey until he crossed (amount ${s[Math.max(0, i - 1)][2]})`, i > 0 && s[i - 1][2] === 0);
    check(`colour fully back ${(full[0] - s[i][0]).toFixed(1)} s after crossing`, full && full[0] - s[i][0] > 2 && full[0] - s[i][0] < 4);
    const done = await page.evaluate(() => ({ amount: __game.look.amount,
      all: __game.look.registry.every((m) => Math.abs(m.color.r - m.userData.fixed.r) + Math.abs(m.color.g - m.userData.fixed.g) + Math.abs(m.color.b - m.userData.fixed.b) < 1e-4) }));
    check('after ~3 s every object shows its fixed colour', done.amount === 1 && done.all);
    const after = await saturation(page, await page.screenshot());
    check(`screenshot colour (chroma) before ${before.toFixed(2)} → after ${after.toFixed(2)}`, after > before * 2 && after - before > 0.1);
    check('no page errors', errors.length === 0);
  });
})();
