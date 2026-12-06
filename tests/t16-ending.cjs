// 1.6: the keeper goes in, and the signal becomes the opening of a tune that starts as he crosses the door.
// Played with real keys and real gusts: hold the lever, signal in a lull, signal again after the gust.
const { withGame, check } = require('./helpers.cjs');

(async () => {
  await withGame(async ({ page, url, errors }) => {
    await page.goto(url + '?test');
    await page.waitForFunction(() => window.__frames > 3);
    await page.evaluate(() => __game.skipTo('finale'));
    // Count every tone the game schedules.
    await page.evaluate(() => {
      const O = OscillatorNode.prototype.start; window.__tones = [];
      OscillatorNode.prototype.start = function (t) { window.__tones.push([__game.frames, this.frequency.value, this.type]); return O.call(this, t); };
    });
    await page.evaluate(() => __game.tam.pos.set(13.0, 1.4));
    await page.keyboard.press('Enter');
    const waitLull = () => page.waitForFunction(() => __game.wind.phase === 'lull' && __game.wind.t < 0.3, null, { timeout: 12000 });
    let tries = 0;
    while (tries++ < 4) {
      await waitLull();
      await page.keyboard.press('Space');
      await page.waitForTimeout(1500);
      const st = await page.evaluate(() => __game.keeper.state);
      if (['arrived', 'entering', 'inside'].includes(st)) break;
      await page.waitForFunction(() => ['stopped', 'arrived', 'entering', 'inside'].includes(__game.keeper.state), null, { timeout: 12000 });
      const st2 = await page.evaluate(() => __game.keeper.state);
      console.log(`  after signal ${tries}: keeper ${st2} at x=${(await page.evaluate(() => __game.keeper.pos.x)).toFixed(1)}`);
      if (st2 !== 'stopped') break;
    }
    await page.waitForFunction(() => __game.keeper.state === 'inside', null, { timeout: 15000 });
    await page.waitForTimeout(2500);
    const r = await page.evaluate(() => ({ e: __game.ending, ctx: !!(window.AudioContext) , tones: window.__tones, gt: __game.time }));
    const crossWall = Date.now();
    check('keeper went inside', true, `in ${tries} signal(s)`);
    check('tune starts the moment he crosses the door', r.e.melodyAt !== null && r.e.melodyAt === r.e.crossedAt, `crossed ${r.e.crossedAt?.toFixed(2)} s, tune ${r.e.melodyAt?.toFixed(2)} s`);
    // The tune is scheduled in one go: take the largest batch of lead-voice (triangle) notes started in the same frame.
    // (t[0] is the frame number.)
    const batches = {};
    for (const t of r.tones) if (t[2] === 'triangle') (batches[Math.round(t[0])] ||= []).push(t[1]);
    const melodyTones = Object.values(batches).sort((a, b) => b.length - a.length)[0] || [];
    check('tune opens with the signal (short-short-long) and goes on', melodyTones.join(',') === '659,659,523,587,659,784,698,659,587,523', melodyTones.join(','));
    check('no console errors', errors.length === 0, errors.join(' | '));
  });
})();
