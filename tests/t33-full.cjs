// 3.3: the whole chapter end to end with the keyboard, under 12 minutes, no crashes or errors.
const { withGame, check } = require('./helpers.cjs');
const { bot, playToRiver } = require('./bot.cjs');

(async () => {
  await withGame(async ({ page, url, errors }) => {
    await page.goto(url + '?test');
    await page.waitForFunction(() => window.__frames > 3);
    const b = bot(page);
    // MUTED=1: play the whole chapter with the sound switched off (4.2: the game must read without sound).
    if (process.env.MUTED) { await page.keyboard.press('KeyM'); console.log('  (sound muted with M)'); }
    const g = (fn, arg) => page.evaluate(fn, arg);
    const t0 = Date.now();
    const log = (m) => g(() => [__game.time, __game.wind.hits]).then(([t, h]) => console.log(`  ${t.toFixed(0).padStart(4)} s  ${m}  (knock-backs so far: ${h})`));
    let ok = true, err = '';
    try {
      await playToRiver(page, b); await log('past the cart, at the river curve');
      await b.walkTo(-12.6, 0); await log('bridge head, keeper holding his lever');
      // Cross segment by segment, setting out as each lull starts (when the keeper taps).
      for (const path of [[[-4, 0], [-4, -1.6]], [[-4, 0], [4, 0], [4, -1.6]], [[4, 0], [12.6, 0]]]) {
        await b.waitForLullStart(0.3, 15000);
        for (const [x, z] of path) await b.walkTo(x, z, { tol: 0.15 });
        await log(`reached (${path[path.length - 1].join(', ')})`);
      }
      await b.walkTo(18.3, 1.5); await b.press('Enter');
      const hung = await g(() => __game.story.lampHung && __game.keeper.state === 'waiting');
      if (!hung) throw new Error('lamp not hung');
      await log('lantern hung, window lit, keeper alone on the far side');
      await b.walkTo(14.3, 1.2); await b.walkTo(13.0, 1.2); await b.press('Enter');
      if (!(await g(() => __game.lever.held))) throw new Error('lever not held');
      await log('holding the lever');
      for (let i = 0; i < 5; i++) {
        await b.waitForLullStart(0.3, 15000);
        await b.press('Space');
        await page.waitForFunction(() => __game.keeper.state === 'walking', null, { timeout: 3000 });
        await page.waitForFunction(() => ['stopped', 'entering', 'inside'].includes(__game.keeper.state), null, { timeout: 15000 });
        const st = await g(() => __game.keeper.state);
        await log(`signal ${i + 1}: keeper ${st}`);
        if (st !== 'stopped') break;
      }
      await page.waitForFunction(() => __game.keeper.state === 'inside', null, { timeout: 15000 });
      await log('keeper inside, tune playing');
    } catch (e) { ok = false; err = e.message; }
    const end = await g(() => ({ time: __game.time, inside: __game.keeper.state === 'inside', melody: __game.ending.melodyAt, off: __game.tam.offWalk, hits: __game.wind.hits, frames: __game.frames }));
    await page.screenshot({ path: `${__dirname}/../test-shots/end.png` });
    check('full run completes: lantern → crate → cart → pavilion → bridge → lamp → lever → keeper in', ok && end.inside && end.melody !== null, ok ? '' : err);
    check('run is under 12 minutes', end.time < 720, `${(end.time / 60).toFixed(1)} min game time (${((Date.now() - t0) / 60000).toFixed(1)} min wall clock), knock-backs ${end.hits}`);
    check('Tam never left walkable ground', end.off === 0);
    if (process.env.MUTED) check('sound stayed off for the whole run', await g(() => __game.audio.muted && __game.audio.ctx.state !== 'closed'));
    check('no crashes or console errors', errors.length === 0, errors.join(' | '));
  });
})();
