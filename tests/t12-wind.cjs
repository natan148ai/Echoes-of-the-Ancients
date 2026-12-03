// 1.2: fixed gust pattern with a 1–1.5 s visual warning; a gust outside shelter sends Tam back to the last shelter within 1 s.
const { withGame, check } = require('./helpers.cjs');

(async () => {
  await withGame(async ({ page, url, errors }) => {
    await page.goto(url + '?test');
    await page.waitForFunction(() => window.__frames > 3);
    await page.evaluate(() => __game.skipTo('finale'));

    // Pattern + warning length, sampled from the running game.
    const trace = await page.evaluate(async () => {
      const out = []; const t0 = performance.now();
      while (performance.now() - t0 < 17000) {
        out.push([performance.now(), __game.wind.phase, __game.wind.intensity]);
        await new Promise((r) => requestAnimationFrame(r));
      }
      return out;
    });
    const warns = [], gusts = [];
    for (let i = 1; i < trace.length; i++) {
      if (trace[i][1] === 'warn' && trace[i - 1][1] !== 'warn') warns.push(trace[i][0]);
      if (trace[i][1] === 'gust' && trace[i - 1][1] !== 'gust') gusts.push(trace[i][0]);
    }
    const leads = gusts.map((g) => g - Math.max(...warns.filter((w) => w < g))).filter((x) => isFinite(x));
    check('gusts repeat on a fixed pattern', gusts.length >= 2 && Math.abs((gusts[1] - gusts[0]) - 8500) < 150, `gap ${(gusts[1] - gusts[0]).toFixed(0)} ms`);
    check('visual warning 1–1.5 s before every gust', leads.length >= 2 && leads.every((l) => l >= 1000 && l <= 1500), leads.map((l) => l.toFixed(0)).join(', ') + ' ms');
    check('cue visible during warning', trace.filter((t) => t[1] === 'warn').every((t) => t[2] > 0));

    // Screenshot of the warning cue.
    await page.waitForFunction(() => __game.wind.phase === 'warn' && __game.wind.intensity > 0.4);
    await page.screenshot({ path: `${__dirname}/../test-shots/wind-warning.png` });

    // Tam mid-bridge (middle of a segment) at the peak of a gust.
    const r = await page.evaluate(async () => {
      const g = __game, raf = () => new Promise((r) => requestAnimationFrame(r));
      g.tam.pos.set(4, -1.6); await raf(); await raf();               // stand in the niche → last shelter
      while (g.wind.phase !== 'lull') await raf();
      g.wind.t = 6.0 + 1.25 + 1.25 / 2 - 0.02;                          // just before gust peak
      g.tam.pos.set(8, 0);
      const t0 = performance.now();
      let hitAt = null;
      while (performance.now() - t0 < 3000) {
        await raf();
        if (g.wind.blown && hitAt === null) hitAt = performance.now();
        const p = g.tam.pos;
        if (hitAt && !g.wind.blown) return { ms: performance.now() - t0, x: p.x, z: p.y, hits: g.wind.hits };
      }
      return { ms: Infinity };
    });
    check('blown back to last shelter (the niche)', Math.abs(r.x - 4) < 1 && r.z < -1, `at (${r.x?.toFixed(2)}, ${r.z?.toFixed(2)})`);
    check('back in shelter within 1 s', r.ms <= 1000, `${r.ms.toFixed(0)} ms`);

    // Sheltered Tam is not blown.
    const safe = await page.evaluate(async () => {
      const g = __game, raf = () => new Promise((r) => requestAnimationFrame(r));
      const h = g.wind.hits; g.tam.pos.set(4, -1.6);
      g.wind.t = 6.0 + 1.25 + 0.1;
      for (let i = 0; i < 40; i++) await raf();
      return g.wind.hits - h;
    });
    check('no knock-back inside the niche', safe === 0);
    check('no console errors', errors.length === 0, errors.join(' | '));
  });
})();
