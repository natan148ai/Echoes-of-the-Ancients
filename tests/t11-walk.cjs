// 1.1: Tam can walk the bridge end to end with the arrows and never falls off.
const { withGame, check } = require('./helpers.cjs');

(async () => {
  await withGame(async ({ page, url, errors }) => {
    await page.goto(url + '?test');
    await page.waitForFunction(() => window.__frames > 3);
    await page.evaluate(() => { if (__game.wind) __game.wind.enabled = false; });
    const k = page.keyboard;
    const pos = () => page.evaluate(() => ({ x: __game.tam.pos.x, z: __game.tam.pos.y, off: __game.tam.offWalk }));
    const hold = async (key, ms) => { await k.down(key); await page.waitForTimeout(ms); await k.up(key); };

    await hold('ArrowUp', 400);
    await k.down('ArrowRight');
    let maxAbsZOnDeck = 0, wiggles = 0;
    for (let i = 0; i < 80; i++) {
      // Push against both rails on the way.
      if (i % 10 === 3) { await hold(i % 20 === 3 ? 'ArrowDown' : 'ArrowUp', 700); wiggles++; }
      await page.waitForTimeout(100);
      const p = await pos();
      if (p.x > -11.8 && p.x < 11.8 && Math.abs(p.x) > 1.2) maxAbsZOnDeck = Math.max(maxAbsZOnDeck, Math.abs(p.z));
      if (p.x > 13) break;
    }
    await k.up('ArrowRight');
    const end = await pos();
    check('reached the far end', end.x > 12.5, `x=${end.x.toFixed(2)}`);
    check('stayed on the deck between rails', maxAbsZOnDeck <= 0.91, `max |z| on deck ${maxAbsZOnDeck.toFixed(2)}`);
    check('never left walkable ground', end.off === 0, `off-walk frames ${end.off}`);
    await hold('ArrowLeft', 9000);
    const back = await pos();
    check('walks back to the start bank', back.x < -12, `x=${back.x.toFixed(2)}`);
    check('no console errors', errors.length === 0, errors.join(' | '));
  });
})();
