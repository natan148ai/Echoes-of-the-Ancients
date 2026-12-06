// 1.4: keeper on a 3-point rail. Clean run → reaches the door. Gust → stops at the nearest niche and looks at the player.
const { withGame, check } = require('./helpers.cjs');

(async () => {
  await withGame(async ({ page, url, errors }) => {
    await page.goto(url + '?test');
    await page.waitForFunction(() => window.__frames > 3);
    await page.evaluate(() => __game.skipTo('finale'));
    const run = (fn) => page.evaluate(fn);
    const AT_DOOR = ['arrived', 'entering', 'inside'];

    // Clean run: Tam holds the lever, no gusts.
    const clean = await run(async () => {
      const g = __game, raf = () => new Promise((r) => requestAnimationFrame(r));
      g.wind.enabled = false;
      g.tam.pos.set(13.0, 1.4); g.lever.held = true; g.tam.frozen = true;
      await raf();
      g.keeper.go();
      const states = new Set(); let maxOff = 0; const t0 = performance.now();
      while (performance.now() - t0 < 15000 && !['arrived', 'entering', 'inside'].includes(g.keeper.state)) {
        await raf(); states.add(g.keeper.state);
      }
      return { state: g.keeper.state, ms: performance.now() - t0, states: [...states], x: g.keeper.pos.x };
    });
    check('clean run: keeper reaches the door', AT_DOOR.includes(clean.state), `${clean.state} after ${(clean.ms / 1000).toFixed(1)} s, states ${clean.states.join('→')}`);

    // Gust run: start from the pavilion at the start of a lull.
    await page.goto(url + '?test');
    await page.waitForFunction(() => window.__frames > 3);
    await page.evaluate(() => __game.skipTo('finale'));
    const gust = await run(async () => {
      const g = __game, raf = () => new Promise((r) => requestAnimationFrame(r));
      g.tam.pos.set(13.0, 1.4); g.lever.held = true; g.tam.frozen = true;
      while (g.wind.phase !== 'lull') await raf();
      g.wind.t = 0;
      await raf();
      g.keeper.go();
      const goStart = g.time, goWallStart = performance.now();
      while (g.keeper.state !== 'stopped' && g.time - goStart < 9 &&
        performance.now() - goWallStart < 25000) await raf();
      const stopped = g.keeper.state === 'stopped';
      const turnStart = g.time, turnWallStart = performance.now();
      while (g.keeper.state === 'stopped' && g.time - turnStart < 0.6 &&
        performance.now() - turnWallStart < 5000) await raf();
      const p = g.keeper.pos, r = g.keeper.mesh.rotation.y;
      const want = Math.atan2(-(g.tam.pos.y - p.y), g.tam.pos.x - p.x);
      const err = Math.abs(Math.atan2(Math.sin(want - r), Math.cos(want - r)));
      return { stopped, state: g.keeper.state, phase: g.wind.phase, x: p.x, z: p.y, lookErrDeg: err * 180 / Math.PI, turnSeconds: g.time - turnStart };
    });
    check('gust: keeper stops', gust.stopped && gust.state === 'stopped', `${gust.state} during ${gust.phase}`);
    check('…at the middle niche', Math.abs(gust.x - 4) < 0.01 && Math.abs(gust.z + 1.6) < 0.01, `(${gust.x.toFixed(2)}, ${gust.z.toFixed(2)})`);
    check('…and looks at the player', gust.stopped && gust.state === 'stopped' && gust.turnSeconds >= 0.6 && gust.lookErrDeg < 10,
      `${gust.lookErrDeg.toFixed(1)}° off after ${gust.turnSeconds.toFixed(2)} s game time`);

    // Second go from the niche in the next lull reaches the door.
    const second = await run(async () => {
      const g = __game, raf = () => new Promise((r) => requestAnimationFrame(r));
      while (g.wind.phase !== 'lull') await raf();
      g.keeper.go();
      const t0 = performance.now();
      while (performance.now() - t0 < 9000 && !['arrived', 'entering', 'inside', 'stopped'].includes(g.keeper.state)) await raf();
      return g.keeper.state;
    });
    check('from the niche, a go in a lull reaches the door', AT_DOOR.includes(second), second);
    check('no console errors', errors.length === 0, errors.join(' | '));
  });
})();
