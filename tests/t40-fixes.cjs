// Bug fixes after 3.3 (from NOTES.md "Known bugs"). One check per bug.
const { withGame, check } = require('./helpers.cjs');
const { waitGame, settle } = require('./bot.cjs');
const { bot } = require('./bot.cjs');

(async () => {
  await withGame(async ({ page, url, errors }) => {
    await page.goto(url + '?test');
    await page.waitForFunction(() => window.__frames > 3);
    const b = bot(page);
    const g = (fn, a) => page.evaluate(fn, a);
    const hold = async (k, ms) => { await page.keyboard.down(k); await page.waitForTimeout(ms); await page.keyboard.up(k); };

    // 1. Baker and keeper are solid.
    await g(() => { __game.interact.items.find((i) => i.id === 'lantern').act(); __game.wind.enabled = false; });
    const bk = await g(() => { const p = __game.baker.mesh.baker.position; __game.tam.pos.set(p.x, p.z + 1.2); return [p.x, p.z]; });
    await hold('ArrowUp', 900);
    const t1 = await g(() => [__game.tam.pos.x, __game.tam.pos.y]);
    const throughBaker = Math.abs(t1[0] - bk[0]) < 0.55 && Math.abs(t1[1] - bk[1]) < 0.5;
    await g(() => { __game.baker.finish(); __game.tam.pos.set(-12.6, -0.5); });
    await hold('ArrowLeft', 900);
    const t2 = await g(() => ({ x: __game.tam.pos.x, z: __game.tam.pos.y, k: __game.keeper.pos.toArray() }));
    const throughKeeper = Math.abs(t2.x - t2.k[0]) < 0.55 && Math.abs(t2.z - t2.k[1]) < 0.5;
    check('Tam cannot walk through the baker', !throughBaker, `Tam (${t1.map((v) => v.toFixed(2))}) baker (${bk.map((v) => v.toFixed(2))})`);
    check('Tam cannot walk through the keeper', !throughKeeper, `Tam (${t2.x.toFixed(2)}, ${t2.z.toFixed(2)}) keeper (${t2.k.map((v) => v.toFixed(2))})`);

    // 2. Blown back along the ground (every point of the flight is walkable ground).
    const flight = async (setup, walk) => {
      await g(setup);
      await page.waitForTimeout(200);
      for (const [x, z] of walk) await b.walkTo(x, z, { tol: 0.15 });
      return g(async () => {
        const gm = __game, raf = () => new Promise((r) => requestAnimationFrame(r));
        gm.wind.enabled = true; gm.wind.t = gm.wind.pattern.lull + gm.wind.pattern.warn - 0.05;
        const h = gm.wind.hits; let bad = 0, n = 0;
        const t0 = performance.now();
        while (performance.now() - t0 < 2500) {
          await raf();
          if (gm.tam.blownBack) { n++; if (!gm.tam.walkable(gm.tam.pos.x, gm.tam.pos.y)) bad++; }
          if (gm.wind.hits > h && !gm.tam.blownBack) break;
        }
        gm.wind.enabled = false;
        return { hit: gm.wind.hits > h, n, bad, end: [gm.tam.pos.x, gm.tam.pos.y], sheltered: gm.inShelter(gm.tam.pos.x, gm.tam.pos.y) };
      });
    };
    const f1 = await flight(() => { __game.wind.enabled = false; __game.tam.pos.set(4, -1.6); }, [[4, 0], [8, 0]]);
    check('blown from the deck: flies back along the deck into the niche, never over its walls', f1.hit && f1.bad === 0 && f1.sheltered && Math.abs(f1.end[0] - 4) < 1, `${f1.n} frames, ${f1.bad} off ground, end (${f1.end.map((v) => v.toFixed(2))})`);
    const f2 = await flight(() => { __game.wind.enabled = false; __game.tam.pos.set(-20, 6.0); }, [[-20, 12]]);
    check('blown in the empty alley: back down the alley to where he left shelter', f2.hit && f2.bad === 0 && f2.sheltered, `${f2.n} frames, ${f2.bad} off ground, end (${f2.end.map((v) => v.toFixed(2))})`);

    // 3. Slides round a small post: walking west into the lever post from the east.
    await g(() => __game.tam.pos.set(14.4, 2.0));
    await hold('ArrowLeft', 1500);
    const t3 = await g(() => [__game.tam.pos.x, __game.tam.pos.y]);
    check('walking into the lever post, Tam slips round it', t3[0] < 13.0, `x=${t3[0].toFixed(2)} z=${t3[1].toFixed(2)}`);

    // 4. Camera: hovering on the alley / river path line doesn't flip the zone back and forth.
    const flips = await g(async () => {
      const gm = __game, raf = () => new Promise((r) => requestAnimationFrame(r));
      let last = gm.camera.zone, n = 0;
      for (let i = 0; i < 40; i++) { gm.tam.pos.set(-20, i % 2 ? 6.85 : 7.15); await raf(); if (gm.camera.zone !== last) { n++; last = gm.camera.zone; } }
      return n;
    });
    check('standing on the alley/river line: camera does not flip', flips <= 1, `${flips} zone change(s) over 40 frames`);

    // 5. Keeper answers only from the river side.
    const answer = async (x, z) => {
      await g(([x, z]) => { __game.tam.pos.set(x, z); }, [x, z]);
      await waitGame(page, 1.6);
      await page.keyboard.press('Space');
      return g(async () => { let m = 0; const t0 = __game.time; while (__game.time - t0 < 3) { m = Math.max(m, -__game.keeper.shoulder.rotation.x); await new Promise((r) => requestAnimationFrame(r)); } return m; });   // 3 s of game time: 0.5 s raise + 1.15 s signal, then the hand
    };
    const fromVillage = await answer(-20, 12);
    const fromPlaza = await answer(-14.5, 3);
    check('signal from the village: the keeper does not answer', fromVillage < 0.3, `arm ${fromVillage.toFixed(2)}`);
    check('signal from the river side: the keeper raises his hand', fromPlaza > 2.5, `arm ${fromPlaza.toFixed(2)}`);

    // 6. Resolution changes happen right before a render, in the same frame (no cleared canvas is ever shown).
    const res = await g(async () => {
      const gm = __game, r = gm.renderer, raf = () => new Promise((rs) => requestAnimationFrame(rs));
      const seq = []; const sp = r.setPixelRatio.bind(r), rd = r.render.bind(r);
      r.setPixelRatio = (v) => { seq.push('resize'); return sp(v); };
      r.render = (a, c) => { seq.push('render'); return rd(a, c); };
      gm.perf.lockScale = true;   // only our four changes (the automatic scaler stays out of it)
      for (const s of [0.8, 0.6, 1.0, 0.7]) { gm.perf.setScale(s); await raf(); await raf(); }
      gm.perf.lockScale = false;
      r.setPixelRatio = sp; r.render = rd;
      const resizes = seq.filter((x) => x === 'resize').length;
      const ok = seq.every((x, i) => x !== 'resize' || seq[i + 1] === 'render');
      return { resizes, ok };
    });
    check('every resolution change is followed straight away by a render', res.resizes === 4 && res.ok, `${res.resizes} changes`);
    check('no console errors', errors.length === 0, errors.join(' | '));
  });
})();
