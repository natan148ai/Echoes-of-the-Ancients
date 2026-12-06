// 4.3: every important action is preceded by a visible gesture of at least half a second.
// Measured in game time from the key press (or the trigger) to the effect, while the pose is visibly changed.
// (10 ms tolerance: the effect lands on the first frame at or after 0.5 s, and the start time is sampled between frames.)
const { withGame, check } = require('./helpers.cjs');
const { waitGame, settle } = require('./bot.cjs');

(async () => {
  await withGame(async ({ page, url, errors }) => {
    await page.goto(url + '?test');
    await page.waitForFunction(() => window.__frames > 3);
    // Per-frame log of what changes.
    await page.evaluate(() => {
      window.__log = [];
      const f = () => {
        const g = __game;
        __log.push({ t: g.time, lean: g.tam.mesh.children[0].rotation.z, lift: g.tam.lantern.position.y,
          lantern: g.story.lanternTaken, plank: g.baker.plank, cart: g.baker.state, cartX: g.baker.pos.x, cartZ: g.baker.pos.y,
          bakerLean: g.baker.mesh.baker.rotation.z, rings: g.signal.rings.length, hung: g.story.lampHung, held: g.lever.held,
          gest: !!g.tam.gesture, sigCount: g.signal.count, keeper: g.keeper.state, keeperLean: g.keeper.mesh.rotation.z, keeperS: g.keeper.s, hand: g.keeper.shoulder.rotation.x, farRings: g.signal.farRings.length });
        requestAnimationFrame(f);
      };
      f();
    });
    const now = () => page.evaluate(() => __game.time);
    const L = () => page.evaluate(() => __log);
    // Time from t0 until pred first holds; and the strongest pose seen in between.
    const measure = async (t0, pred, pose) => {
      const log = await L();
      const hit = log.find((r) => r.t >= t0 && pred(r));
      const between = log.filter((r) => r.t >= t0 && (!hit || r.t <= hit.t));
      return { dt: hit ? hit.t - t0 : NaN, pose: Math.max(0, ...between.map(pose)) };
    };
    const press = async (key) => { const t = await now(); await page.keyboard.press(key); return t; };
    const results = [];
    const report = (name, m, minPose) => { results.push(name); check(`${name}: ${m.dt.toFixed(2)} s gesture first (pose ${m.pose.toFixed(2)})`, m.dt >= 0.49 && m.pose >= minPose); };

    // Take the lantern.
    let t = await press('Enter'); await settle(page);
    report('take lantern', await measure(t, (r) => r.lantern, (r) => -r.lean), 0.3);
    // Stricter: from the frame the reach actually starts (not from the key press) to the effect, in game time.
    // The gesture must not count the frame it started in (that frame's time passed before the key was read).
    const strict = async (t0, startPred, effectPred) => {
      const log = await L();
      const st = log.find((r) => r.t >= t0 && startPred(r)), hit = log.find((r) => r.t >= t0 && effectPred(r));
      return st && hit ? hit.t - st.t : NaN;
    };
    const lanternStrict = await strict(t, (r) => r.gest, (r) => r.lantern);
    check(`take lantern: reach lasts ${lanternStrict.toFixed(3)} s from the frame it starts`, lanternStrict >= 0.5 - 1e-6);
    // Signal (Space): lantern goes up, then the first ring.
    await waitGame(page, 1.5);
    t = await press('Space'); await waitGame(page, 1.5);
    report('signal', await measure(t, (r) => r.rings > 0, (r) => r.lift - 0.75), 0.5);
    const sigStrict = await strict(t, (r) => r.sigCount > 0, (r) => r.rings > 0);
    check(`signal: raise lasts ${sigStrict.toFixed(3)} s from the frame it starts`, sigStrict >= 0.5 - 1e-6);
    // Take the plank, place it under the wheel; the baker braces before the first push.
    await page.evaluate(() => { const p = __game.baker.mesh.plank.position; __game.tam.pos.set(p.x - 0.4, p.z); __game.wind.enabled = false; });
    t = await press('Enter'); await settle(page);
    report('take plank', await measure(t, (r) => r.plank === 'carried', (r) => -r.lean), 0.3);
    await page.evaluate(() => { const w = __game.baker.wheelPos(); __game.tam.pos.set(w.x + 0.3, w.z + 0.6); });
    t = await press('Enter'); await waitGame(page, 2.5);
    report('place plank', await measure(t, (r) => r.plank === 'placed', (r) => -r.lean), 0.3);
    const tp = (await L()).find((r) => r.t >= t && r.plank === 'placed').t;
    report('baker pushes', await measure(tp, (r) => Math.abs(r.cartZ - 17.4) > 0.01, (r) => r.bakerLean), 0.2);
    // Hang the light.
    await page.evaluate(() => { __game.skipTo('bridge'); __game.wind.enabled = false; __game.tam.pos.set(18.3, 1.5); __game.camera.setZone('bridge', true); });
    await waitGame(page, 0.3);
    t = await press('Enter'); await settle(page);
    report('hang the light', await measure(t, (r) => r.hung, (r) => -r.lean), 0.3);
    // Grab the lever, let go of it.
    await page.evaluate(() => __game.tam.pos.set(13.0, 1.4)); await waitGame(page, 0.2);
    t = await press('Enter'); await settle(page);
    report('grab lever', await measure(t, (r) => r.held, (r) => -r.lean), 0.3);
    t = await press('Enter'); await settle(page);
    report('let go of lever', await measure(t, (r) => !r.held, (r) => -r.lean), 0.3);
    // The keeper: leans toward the door before he sets off.
    t = await press('Enter'); await settle(page);
    await page.evaluate(() => { __game.wind.enabled = true; });
    await page.waitForFunction(() => __game.wind.phase === 'lull' && __game.wind.t < 0.3, null, { timeout: 12000 });
    await page.keyboard.press('Space');
    await page.waitForFunction(() => __game.keeper.state === 'walking', null, { timeout: 5000 });
    const log = await L();
    const ready = log.find((r) => r.t >= t && r.keeper === 'readying');
    report('keeper sets off', await measure(ready.t, (r) => r.keeper === 'walking', (r) => -r.keeperLean), 0.2);
    // The keeper's own taps: his hand goes up before his first ring.
    t = await now();
    await page.evaluate(() => { const k = __game.keeper; __game.signal.pulse(k.pos.x, 1, k.pos.y); k.handT = 1.8; });
    await waitGame(page, 1.5);
    report('keeper taps', await measure(t, (r) => r.farRings > 0, (r) => -r.hand), 1.5);
    check(`all ${results.length} gestures measured`, results.length === 10);
    check('no page errors', errors.length === 0, errors.join(' | '));
  });
})();
