// 1.5: Space plays short-short-long with rings of light; keeper raises a hand. Visible without sound. Fast double press fires once.
const { withGame, check } = require('./helpers.cjs');
const { waitGame, settle } = require('./bot.cjs');

(async () => {
  await withGame(async ({ page, url, errors }) => {
    await page.goto(url + '?test');
    await page.waitForFunction(() => window.__frames > 3);
    // Mute: block audio entirely, so only the visuals remain.
    await page.evaluate(() => { window.AudioContext = undefined; window.webkitAudioContext = undefined; __game.skipTo('bridge'); __game.wind.enabled = false; __game.tam.pos.set(-8, 0); });

    const watch = page.evaluate(async () => {
      const g = __game, raf = () => new Promise((r) => requestAnimationFrame(r));
      const spawns = []; let seen = 0, maxArm = 0; const t0 = __game.time;
      while (__game.time - t0 < 3.5) {   // game time: robust to slow frames
        await raf();
        if (g.signal.rings.length > 0 && g.signal.fired > seen) { seen = g.signal.fired; spawns.push([performance.now(), g.signal.rings[g.signal.rings.length - 1].userData.life]); }
        maxArm = Math.max(maxArm, -g.keeper.shoulder.rotation.x);
      }
      return { spawns, maxArm, count: g.signal.count };
    });
    await page.waitForTimeout(100);
    await page.keyboard.press('Space');
    await page.waitForTimeout(80);
    await page.keyboard.press('Space');            // fast double press
    await page.waitForTimeout(330);
    await page.screenshot({ path: `${__dirname}/../test-shots/signal-rings.png` });
    await page.waitForTimeout(700);
    await page.screenshot({ path: `${__dirname}/../test-shots/signal-hand.png` });
    const r = await watch;
    const gaps = r.spawns.slice(1).map((s, i) => s[0] - r.spawns[i][0]);
    check('three rings: short, short, long', r.spawns.length === 3 && r.spawns[2][1] > r.spawns[0][1] && r.spawns[0][1] === r.spawns[1][1], `lifes ${r.spawns.map((s) => s[1]).join(', ')}; gaps ${gaps.map((x) => x.toFixed(0)).join(', ')} ms`);
    check('keeper raised a hand', r.maxArm > 2.5, `arm angle ${r.maxArm.toFixed(2)} rad`);
    check('fast double press fires once', r.count === 1, `signals ${r.count}`);
    check('works with audio unavailable', errors.length === 0, errors.join(' | '));

    // After the lock, a new press works again.
    await page.keyboard.press('Space');
    await waitGame(page, 0.2);
    const n = await page.evaluate(() => __game.signal.count);
    check('next press after the signal works', n === 2, `signals ${n}`);
  });
})();
