// 0.4: under artificial load the resolution drops and fps returns above 45.
const { withGame, check } = require('./helpers.cjs');
const STRESS = Number(process.argv[2] || 10);

(async () => {
  await withGame(async ({ page, url, errors }) => {
    await page.goto(url);
    await page.waitForFunction(() => window.__frames > 3);
    await page.waitForTimeout(4000);
    const base = await page.evaluate(() => ({ fps: __game.perf.fps, scale: __game.perf.scale }));
    console.log(`baseline: fps ${base.fps.toFixed(1)} scale ${base.scale.toFixed(2)}`);

    await page.goto(url + `?stress=${STRESS}`);
    await page.waitForFunction(() => window.__frames > 3);
    await page.keyboard.press('F3');
    await page.waitForTimeout(1500);
    const early = await page.evaluate(() => ({ fps: __game.perf.fps, scale: __game.perf.scale }));
    console.log(`stress ${STRESS}, first second: fps ${early.fps.toFixed(1)} scale ${early.scale.toFixed(2)}`);
    await page.waitForTimeout(14000);
    const late = await page.evaluate(() => ({ fps: __game.perf.fps, scale: __game.perf.scale, overlay: document.querySelector('#perf').textContent }));
    console.log(`after 15s: fps ${late.fps.toFixed(1)} scale ${late.scale.toFixed(2)} overlay "${late.overlay.replace('\n', ' / ')}"`);
    check('load drops fps below 45 at full resolution', early.fps < 45, early.fps.toFixed(1));
    check('resolution went down', late.scale < 1, late.scale.toFixed(2));
    check('fps back above 45', late.fps > 45, late.fps.toFixed(1));
    check('F3 overlay shows numbers', /fps \d+/.test(late.overlay));
    check('no console errors', errors.length === 0, errors.join(' | '));
  });
})();
