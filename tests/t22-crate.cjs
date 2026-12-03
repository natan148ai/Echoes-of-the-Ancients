// 2.2: the first gust comes in the lane, and the crate gives shelter. (Whether a new player finds it unaided
// needs a playtest; here we check the timing and that the shelter works.)
const { withGame, check } = require('./helpers.cjs');

(async () => {
  await withGame(async ({ page, url, errors }) => {
    await page.goto(url + '?test');
    await page.waitForFunction(() => window.__frames > 3);
    const pos = () => page.evaluate(() => ({ x: __game.tam.pos.x, z: __game.tam.pos.y, phase: __game.wind.phase, hits: __game.wind.hits }));

    // Player 1 takes the lantern and just walks east along the lane, ignoring the warning.
    await page.keyboard.press('Enter');
    await page.keyboard.down('ArrowRight');
    await page.waitForFunction(() => __game.wind.phase === 'warn', null, { timeout: 5000 });
    const atWarn = await pos();
    await page.waitForFunction(() => __game.wind.hits > 0 || __game.wind.phase === 'lull' && __game.wind.t > 1, null, { timeout: 5000 });
    await page.keyboard.up('ArrowRight');
    await page.waitForTimeout(900);
    const after = await pos();
    check('first warning comes while Tam is in the lane, before the crate', atWarn.x > -31 && atWarn.x < -26, `x=${atWarn.x.toFixed(1)} (crate at -26)`);
    check('walking on through the gust: blown back to the last shelter passed (the crate\'s lee)', after.hits === 1 && Math.abs(after.x + 26) < 0.6 && after.z > 19.7, `hits ${after.hits}, back at (${after.x.toFixed(1)}, ${after.z.toFixed(1)})`);

    // Player 2: on the warning, step into the crate's lee and wait.
    await page.goto(url + '?test');
    await page.waitForFunction(() => window.__frames > 3);
    await page.keyboard.press('Enter');
    await page.keyboard.down('ArrowRight');
    await page.waitForFunction(() => __game.tam.pos.x > -26.1, null, { timeout: 5000 });
    await page.keyboard.up('ArrowRight');
    await page.keyboard.down('ArrowDown'); await page.waitForTimeout(150); await page.keyboard.up('ArrowDown');
    const behind = await pos();
    await page.waitForFunction(() => __game.wind.phase === 'gust', null, { timeout: 6000 });
    await page.waitForFunction(() => __game.wind.phase === 'lull', null, { timeout: 4000 });
    const safe = await pos();
    check('behind the crate the gust passes over Tam', safe.hits === 0 && Math.abs(safe.x - behind.x) < 0.01, `hits ${safe.hits} at (${safe.x.toFixed(2)}, ${safe.z.toFixed(2)})`);
    await page.keyboard.down('ArrowRight'); await page.waitForTimeout(1200); await page.keyboard.up('ArrowRight');
    const on = await pos();
    check('…then walks on in the lull', on.x > -23 && on.hits === 0, `x=${on.x.toFixed(1)}`);
    await page.screenshot({ path: `${__dirname}/../test-shots/crate.png` });
    check('no console errors', errors.length === 0, errors.join(' | '));
  });
})();
