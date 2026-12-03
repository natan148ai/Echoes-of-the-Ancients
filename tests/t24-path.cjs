// 2.4: one path through the alley: from the opening you can reach the keeper's pavilion, and only that way.
const { withGame, check } = require('./helpers.cjs');
const { bot, playToRiver } = require('./bot.cjs');

(async () => {
  await withGame(async ({ page, url, errors }) => {
    await page.goto(url + '?test');
    await page.waitForFunction(() => window.__frames > 3);

    // Map check on a 0.2 m grid using the game's own walkability.
    const map = await page.evaluate(() => {
      const g = __game, step = 0.2;
      const reach = (block) => {
        const key = (i, j) => i + ',' + j, seen = new Set();
        const toIJ = (x, z) => [Math.round(x / step), Math.round(z / step)];
        const q = [toIJ(g.tam.pos.x, g.tam.pos.y)]; seen.add(key(...q[0]));
        while (q.length) {
          const [i, j] = q.pop();
          for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            const a = i + di, b = j + dj, k = key(a, b);
            if (seen.has(k)) continue;
            const x = a * step, z = b * step;
            if (!g.tam.walkable(x, z) || (block && block(x, z))) continue;
            seen.add(k); q.push([a, b]);
          }
        }
        return (x, z) => seen.has(key(Math.round(x / step), Math.round(z / step)));
      };
      const pav = [-13.6, 0.4];
      const stuck = reach()(...pav);
      const saved = g.baker.state; g.baker.finish();
      const open = reach()(...pav);
      const alleyCut = reach((x, z) => x > -21.6 && x < -18.4 && z > 10 && z < 14)(...pav);
      return { stuck, open, alleyCut, saved };
    });
    check('cart stuck: the pavilion cannot be reached', !map.stuck);
    check('cart moved: the pavilion can be reached', map.open);
    check('with the alley closed off there is no other way', !map.alleyCut);

    // Play it with the keys.
    await page.goto(url + '?test');
    await page.waitForFunction(() => window.__frames > 3);
    const b = bot(page);
    const t0 = Date.now();
    let ok = true, err = '';
    try { await playToRiver(page, b); await b.walkTo(-13.6, 0.4); } catch (e) { ok = false; err = e.message; }
    const s = await b.state();
    check('played with the keys: opening → crate → cart → alley → pavilion', ok && s.x > -14 && s.z < 1, ok ? `${((Date.now() - t0) / 1000).toFixed(0)} s, knock-backs ${s.hits}` : err);
    await page.screenshot({ path: `${__dirname}/../test-shots/pavilion.png` });
    check('no console errors', errors.length === 0, errors.join(' | '));
  });
})();
