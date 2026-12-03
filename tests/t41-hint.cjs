// Space hint: shown once, only near the keeper; gone after Space (or 8 s) and never again.
const { withGame, check } = require('./helpers.cjs');
(async () => {
  await withGame(async ({ page, url, errors }) => {
    await page.goto(url + '?test');
    await page.waitForFunction(() => window.__frames > 3);
    const shown = () => page.evaluate(() => __game.spaceHint.el.style.display === 'block');
    await page.evaluate(() => { __game.skipTo('alley'); __game.baker.finish(); __game.wind.enabled = false; __game.tam.pos.set(-20, 12); });
    await page.waitForTimeout(500);
    const far = await shown();
    await page.evaluate(() => __game.tam.pos.set(-15, 3));
    await page.waitForTimeout(500);
    const near = await shown();
    const text = await page.evaluate(() => __game.spaceHint.el.textContent);
    await page.screenshot({ path: `${__dirname}/../test-shots/space-hint.png` });
    await page.keyboard.press('Space');
    await page.waitForTimeout(300);
    const afterSpace = await shown();
    await page.evaluate(() => __game.tam.pos.set(-20, 12)); await page.waitForTimeout(400);
    await page.evaluate(() => __game.tam.pos.set(-15, 3)); await page.waitForTimeout(400);
    const again = await shown();
    check('no hint away from the keeper', !far);
    check('hint appears near the keeper', near && text.includes('Space'), text);
    check('Space dismisses it', !afterSpace);
    check('it never comes back', !again);
    check('no console errors', errors.length === 0, errors.join(' | '));
  });
})();
