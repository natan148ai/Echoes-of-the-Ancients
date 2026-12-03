// 3.2: the bridge has three segments and two niches, with the fixed gust pattern. In every segment there is a decision:
// set out now, or wait. Shown with the keys: from the same shelter, leaving at the start of a lull gets through,
// leaving late gets Tam blown back.
const { withGame, check } = require('./helpers.cjs');
const { bot } = require('./bot.cjs');

const SEGMENTS = [
  { name: 'west end → niche 1', start: [-12.6, 0], path: [[-4, 0], [-4, -1.6]] },
  { name: 'niche 1 → niche 2', start: [-4, -1.6], path: [[-4, 0], [4, 0], [4, -1.6]] },
  { name: 'niche 2 → east end', start: [4, -1.6], path: [[4, 0], [12.6, 0]] },
];

(async () => {
  await withGame(async ({ page, url, errors }) => {
    await page.goto(url + '?test');
    await page.waitForFunction(() => window.__frames > 3);
    await page.evaluate(() => __game.skipTo('bridge'));
    const b = bot(page);
    const layout = await page.evaluate(() => ({ niches: __game.niches, planks: __game.bridge.planks.length }));
    check('two niches on the bridge, three segments', layout.niches.length === 2, JSON.stringify(layout.niches));

    async function attempt(seg, gustIn) {
      await page.evaluate(([x, z, gustIn]) => {
        const g = __game; g.tam.pos.set(x, z);
        g.wind.t = gustIn === null ? 0 : g.wind.pattern.lull + g.wind.pattern.warn - gustIn;
      }, [...seg.start, gustIn]);
      await page.waitForTimeout(150);
      const h0 = (await b.state()).hits, t0 = Date.now();
      let s;
      for (const [x, z] of seg.path) {
        s = await b.walkTo(x, z, { tol: 0.15, timeout: 15000, abortIf: (st) => st.hits > h0 });
        if (s.aborted) break;
      }
      await page.waitForFunction(() => !__game.tam.blownBack, null, { timeout: 3000 });
      await page.waitForTimeout(100);
      const end = await b.state();
      return { end: [+end.x.toFixed(2), +end.z.toFixed(2)], through: !s.aborted, hit: end.hits > h0, back: Math.hypot(end.x - seg.start[0], end.z - seg.start[1]) < 0.8 && await page.evaluate(() => __game.inShelter(__game.tam.pos.x, __game.tam.pos.y)), secs: (Date.now() - t0) / 1000 };
    }

    for (const seg of SEGMENTS) {
      const now = await attempt(seg, null);     // leave right as a lull starts
      const late = await attempt(seg, 1.5);     // leave 1.5 s before a gust
      check(`${seg.name}: leaving at the start of a lull gets through`, now.through && !now.hit, `${now.secs.toFixed(1)} s`);
      check(`${seg.name}: leaving late gets blown back to the shelter`, late.hit && late.back, JSON.stringify(late));
    }

    // The whole bridge does not fit in one lull: you must stop in a niche at least once.
    const whole = await attempt({ start: [-12.6, 0], path: [[12.6, 0]] }, null);
    check('the whole bridge in one go does not fit in a lull', whole.hit, whole.hit ? 'blown back' : `crossed in ${whole.secs.toFixed(1)} s`);

    // The keeper taps the signal at the start of every lull while Tam is on his side.
    const taps = await page.evaluate(async () => {
      const g = __game, raf = () => new Promise((r) => requestAnimationFrame(r));
      g.tam.pos.set(-13.5, 0.5); const c0 = g.signal.keeperCount; let rings = 0;
      g.wind.t = g.wind.pattern.lull + 1;           // just after a lull started... skip to before the next one
      const t0 = performance.now(); const starts = [];
      let last = g.wind.phase;
      while (performance.now() - t0 < 19000) {
        await raf();
        if (g.wind.phase === 'lull' && last !== 'lull') starts.push(g.signal.keeperCount - c0);
        last = g.wind.phase; rings = Math.max(rings, g.signal.farRings.length);
      }
      return { taps: g.signal.keeperCount - c0, starts, rings };
    });
    check('keeper signals at the start of each lull', taps.starts.length >= 2 && taps.taps === taps.starts.length && taps.rings > 0, `${taps.taps} signals over ${taps.starts.length} lull starts, ${taps.rings} rings`);
    check('no console errors', errors.length === 0, errors.join(' | '));
  });
})();
