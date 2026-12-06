// 2.2: the first gust comes in the lane, and the crate gives shelter. Discovery still needs a playtest.
const assert = require('node:assert/strict');
const { withGame, check } = require('./helpers.cjs');

(async () => {
  await withGame(async ({ page, url, errors }) => {
    const state = () => page.evaluate(() => window.__t22State());
    const describe = s => `pos=(${s.x.toFixed(2)}, ${s.z.toFixed(2)}), phase=${s.phase}, hits=${s.hits}, game=${s.time.toFixed(2)}s`;
    const inLee = s => s.legal && Math.abs(s.x + 26) < 0.55 && s.z >= 20.4 &&
      s.z <= 21.5 && s.sheltered && s.hits === 0;

    async function waitFor(label, predicate, gameSeconds) {
      const start = await state();
      const wallStart = performance.now();
      for (let s = start; ; s = await state()) {
        const elapsed = s.time - start.time;
        const wall = (performance.now() - wallStart) / 1000;
        const detail = `${describe(s)}, elapsed=${elapsed.toFixed(2)}s game / ${wall.toFixed(2)}s wall`;
        assert.ok(s.legal, `${label}: Tam left the walkable route (${detail})`);
        if (elapsed > gameSeconds || wall > 30) {
          assert.fail(`${label}: exceeded ${gameSeconds}s game / 30s wall (${detail})`);
        }
        if (predicate(s)) return s;
        await page.waitForTimeout(20);
      }
    }

    async function hold(key, action) {
      await page.keyboard.down(key);
      try { return await action(); }
      finally { await page.keyboard.up(key); }
    }

    async function start() {
      await page.goto(url + '?test');
      await page.waitForFunction(() => window.__frames > 3);
      await page.evaluate(() => {
        window.__t22State = () => {
          const { tam, wind, time, inShelter } = window.__game;
          const { x, y: z } = tam.pos;
          return {
            x, z, time, phase: wind.phase, hits: wind.hits, blown: tam.blownBack,
            legal: tam.offWalk === 0 && tam.walkable(x, z), sheltered: inShelter(x, z),
          };
        };
      });
      await page.keyboard.press('Enter');
    }

    // Player 1 walks east through the warning and gets carried back to the crate's lee.
    await start();
    await hold('ArrowRight', async () => {
      const warn = await waitFor('first warning', s => s.phase === 'warn', 3.5);
      assert.ok(warn.x > -31 && warn.x < -26, `warning should start in the lane before the crate: ${describe(warn)}`);
      await waitFor('gust knocks Tam back', s => s.hits > 0, 2.5);
    });
    const after = await waitFor('knock-back lands', s => !s.blown, 1.2);
    check('walking through the gust returns Tam to the crate’s lee',
      after.hits === 1 && Math.abs(after.x + 26) < 0.6 && after.z > 19.7 && after.sheltered, describe(after));

    // Player 2 walks into the lee, waits out this gust, then continues east in the lull.
    await start();
    await hold('ArrowRight', () => waitFor('walk east to the crate', s => s.x >= -26.2, 4));
    // Latch the arrival frame in the browser, before keyup or a round trip can cross the gust boundary.
    await page.evaluate(() => {
      window.addEventListener('keydown', () => {
        const start = window.__t22State().time;
        function sample() {
          const s = window.__t22State();
          const elapsed = s.time - start;
          if (s.z >= 20.4 || !s.legal || elapsed > 0.6) window.__t22Arrival = { ...s, elapsed };
          else requestAnimationFrame(sample);
        }
        requestAnimationFrame(sample);
      }, { once: true });
    });
    const arrival = await hold('ArrowDown', async () => {
      const handle = await page.waitForFunction(() => window.__t22Arrival, null, { timeout: 30000 });
      return handle.jsonValue();
    });
    assert.ok(inLee(arrival) && arrival.elapsed <= 0.6 && arrival.phase === 'warn',
      `Tam should reach the lee before the gust: ${describe(arrival)}, step=${arrival.elapsed.toFixed(2)}s game`);
    // The release can arrive after the gust starts. Use the stopped position for the gust comparison.
    const behind = await state();
    assert.ok(inLee(behind) && (behind.phase === 'warn' || behind.phase === 'gust'),
      `Tam should stop in the lee during the warning or first gust: ${describe(behind)}`);
    await waitFor('gust reaches the lane', s => s.phase === 'gust', 1.5);
    const safe = await waitFor('gust clears', s => s.phase === 'lull', 1.5);
    check('the crate shelters Tam through the gust', safe.hits === 0 && safe.sheltered &&
      Math.hypot(safe.x - behind.x, safe.z - behind.z) < 0.01, describe(safe));

    const on = await hold('ArrowRight', () => waitFor('walk east out of the lee', s => s.x > -23, 1.4));
    check('Tam walks on in the lull', on.phase === 'lull' && on.hits === 0, describe(on));
    await page.screenshot({ path: `${__dirname}/../test-shots/crate.png` });
    check('no console errors', errors.length === 0, errors.join(' | '));
  });
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
