// A simple keyboard "player" for end-to-end tests: walks to points with the arrow keys and waits out gusts.
const KEYS = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'];

// Wait until `seconds` of game time have passed (game time can run behind the wall clock on slow frames).
async function waitGame(page, seconds, timeout = 60000) {
  const t0 = await page.evaluate(() => __game.time);
  await page.waitForFunction((end) => __game.time >= end, t0 + seconds, { timeout, polling: 'raf' });
}
// After a key press: wait until the game has read the key (two frames), no gesture is in progress,
// and two more frames have run so everything that reads the result next frame (e.g. the bridge reading the lever) has.
async function settle(page, timeout = 10000) {
  const f0 = await page.evaluate(() => __game.frames);
  await page.waitForFunction((f) => __game.frames >= f + 2 && !__game.tam.gesture, f0, { timeout, polling: 'raf' });
  const f1 = await page.evaluate(() => __game.frames);
  await page.waitForFunction((f) => __game.frames >= f + 2, f1, { timeout, polling: 'raf' });
}

function bot(page) {
  const held = new Set();
  const state = () => page.evaluate(() => ({ x: __game.tam.pos.x, z: __game.tam.pos.y, phase: __game.wind.phase, t: __game.wind.t, blown: __game.tam.blownBack, hits: __game.wind.hits, time: __game.time }));
  async function setKeys(want) {
    for (const k of KEYS) {
      if (want.has(k) && !held.has(k)) { await page.keyboard.down(k); held.add(k); }
      if (!want.has(k) && held.has(k)) { await page.keyboard.up(k); held.delete(k); }
    }
  }
  const b = {
    state,
    async release() { await setKeys(new Set()); },
    // Walk to (x, z). `until` (optional) can stop early. Returns final state.
    async walkTo(x, z, { tol = 0.2, timeout = 30000, abortIf = null } = {}) {
      const t0 = Date.now();
      for (;;) {
        const s = await state();
        const dx = x - s.x, dz = z - s.z;
        if (Math.abs(dx) <= tol && Math.abs(dz) <= tol) { await setKeys(new Set()); return s; }
        if (abortIf && abortIf(s)) { await setKeys(new Set()); return { ...s, aborted: true }; }
        if (Date.now() - t0 > timeout) { await setKeys(new Set()); throw new Error(`walkTo(${x}, ${z}) timed out at (${s.x.toFixed(2)}, ${s.z.toFixed(2)})`); }
        const want = new Set();
        if (dx > tol) want.add('ArrowRight'); else if (dx < -tol) want.add('ArrowLeft');
        if (dz > tol) want.add('ArrowDown'); else if (dz < -tol) want.add('ArrowUp');
        await setKeys(want);
        await page.waitForTimeout(25);
      }
    },
    // Enter: wait until the game has read the key and Tam's 0.5 s reach (4.3) is over, however slow the frames are.
    async press(key) { await page.keyboard.press(key); if (key === 'Enter') await settle(page); else await waitGame(page, 0.2); },
    // Wait (standing still) until the next lull begins.
    async waitForNextLull(timeout = 12000) {
      await page.waitForFunction(() => __game.wind.phase !== 'lull', null, { timeout });
      await page.waitForFunction(() => __game.wind.phase === 'lull', null, { timeout });
    },
    async waitForLullStart(maxT = 0.4, timeout = 12000) {
      await page.waitForFunction((m) => __game.wind.phase === 'lull' && __game.wind.t < m, maxT, { timeout, polling: 'raf' });
    },
  };
  return b;
}

// From the opening to the river path, the way a careful player would: lantern, crate, plank, follow the cart.
async function playToRiver(page, b) {
  await b.press('Enter');                                    // take the lantern
  await b.walkTo(-26, 20.6);                                 // into the crate's lee
  await b.waitForNextLull();                                 // let the first gust pass
  await b.walkTo(-22.3, 20.6); await b.press('Enter');       // take the plank
  await b.walkTo(-19.25, 19.0); await b.press('Enter');      // plank under the stuck wheel
  await b.walkTo(-20, 19.4);
  await page.keyboard.down('ArrowUp');                       // follow the cart up the alley
  await page.waitForFunction(() => __game.baker.state === 'parked', null, { timeout: 40000 });
  await page.keyboard.up('ArrowUp');
  await b.walkTo(-20, 6);
  await b.walkTo(-14.5, 6);                                  // the curve by the river
}

module.exports = { bot, playToRiver, waitGame, settle };
