// 2.3: the baker answers the signal with a hum and a raised hand. The cart is stuck; a plank frees it.
// After helping, the cart moves in the lulls and Tam can walk the alley in its lee without being blown.
const { withGame, check } = require('./helpers.cjs');
const { waitGame, settle } = require('./bot.cjs');

(async () => {
  await withGame(async ({ page, url, errors }) => {
    await page.goto(url + '?test');
    await page.waitForFunction(() => window.__frames > 3);
    await page.evaluate(() => {
      const O = OscillatorNode.prototype.start; window.__tones = [];
      OscillatorNode.prototype.start = function (t) { window.__tones.push([this.type, this.frequency.value]); return O.call(this, t); };
      __game.interact.items.find((i) => i.id === 'lantern').act();
      __game.tam.pos.set(-22.0, 20.6);            // at the alley mouth, by the plank
    });
    const st = () => page.evaluate(() => ({ x: __game.tam.pos.x, z: __game.tam.pos.y, cart: __game.baker.state, cz: __game.baker.pos.y, plank: __game.baker.plank, hits: __game.wind.hits, phase: __game.wind.phase, arm: -__game.baker.mesh.shoulder.rotation.x, prompt: __game.interact.current?.id, frozen: __game.tam.frozen, blown: __game.tam.blownBack }));

    // Signal → hum + raised hand.
    await page.keyboard.press('Space');
    const peakArm = await page.evaluate(async () => {
      // 3 s of game time: 0.5 s raise + 1.15 s signal, then the baker's hand goes up.
      let m = 0; const t0 = __game.time;
      while (__game.time - t0 < 3) { m = Math.max(m, -__game.baker.mesh.shoulder.rotation.x); await new Promise((r) => requestAnimationFrame(r)); }
      return m;
    });
    const a = { arm: peakArm };
    const hums = await page.evaluate(() => window.__tones.filter((t) => t[0] === 'sine').map((t) => t[1]));
    check('baker answers the signal with a raised hand', a.arm > 2.5, `arm ${a.arm.toFixed(2)} rad`);
    check('…and a hum', hums.join(',') === '196,220,247', hums.join(','));

    // The stuck cart blocks the alley.
    await page.evaluate(() => __game.tam.pos.set(-20, 19.6));
    await page.keyboard.down('ArrowUp'); await waitGame(page, 0.8); await page.keyboard.up('ArrowUp');
    const blocked = await st();
    check('stuck cart blocks the alley', blocked.z > 18.5 && blocked.cart === 'stuck', `Tam z=${blocked.z.toFixed(2)}`);

    // Take the plank, put it under the stuck wheel.
    await page.evaluate(() => __game.tam.pos.set(-22.2, 20.6));
    await settle(page);
    const p1 = await st();
    await page.keyboard.press('Enter');
    await settle(page);                            // Tam reaches for half a second (4.3) before Tam is moved
    await page.evaluate(() => __game.tam.pos.set(-19.2, 19.0));
    await settle(page);
    const p2 = await st();
    await page.keyboard.press('Enter');
    await settle(page);
    const p3 = await st();
    check('plank: "take" prompt, then "place" at the stuck wheel', p1.prompt === 'plank' && p2.prompt === 'wheel' && p3.plank === 'placed', `${p1.prompt} → ${p2.prompt} → ${p3.plank} ` + JSON.stringify([p1, p2]));

    // Follow the cart up the alley by holding Up (Tam stays right behind it), through at least one gust.
    await page.evaluate(() => __game.tam.pos.set(-20, 19.4));
    const hits0 = (await st()).hits;
    await page.keyboard.down('ArrowUp');
    const run = await page.evaluate(async () => {
      const g = __game, raf = () => new Promise((r) => requestAnimationFrame(r));
      const log = { gusts: 0, movedInGust: 0, movedInLull: 0, minLeeGap: 9 };
      let last = g.baker.pos.y, lastPhase = g.wind.phase; const t0 = performance.now();
      while (performance.now() - t0 < 30000 && g.baker.state !== 'parked') {
        await raf();
        const dz = last - g.baker.pos.y; last = g.baker.pos.y;
        if (g.wind.phase === 'gust' && lastPhase !== 'gust' && g.baker.state === 'rolling') log.gusts++;
        lastPhase = g.wind.phase;
        if (g.wind.phase !== 'lull' && dz > 1e-6) log.movedInGust++;
        if (g.wind.phase === 'lull' && dz > 1e-6) log.movedInLull++;
        if (g.baker.state === 'rolling' && g.baker.pos.y < 16) log.minLeeGap = Math.min(log.minLeeGap, 2.8 - (g.tam.pos.y - g.baker.pos.y - 0.9));
      }
      return { ...log, state: g.baker.state, ms: performance.now() - t0 };
    });
    await waitGame(page, 2.5);                     // keep walking north out of the alley
    await page.keyboard.up('ArrowUp');
    const end = await st();
    check('cart rolls only in lulls', run.movedInLull > 0 && run.movedInGust === 0, `frames moving: lull ${run.movedInLull}, warning/gust ${run.movedInGust}`);
    check('cart reaches the bakery doorway', run.state === 'parked', `${(run.ms / 1000).toFixed(1)} s`);
    check('walking behind the cart through the gusts: never blown', run.gusts >= 1 && end.hits === hits0, `${run.gusts} gust(s) while following, knock-backs ${end.hits - hits0}`);
    check('…and out of the alley to the river path', end.z < 7, `Tam z=${end.z.toFixed(1)}`);
    check('no console errors', errors.length === 0, errors.join(' | '));
  });
})();
