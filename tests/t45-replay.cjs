// 4.4: replay hints. Two full keyboard runs: a first-time run, then a second run where the player signals in the lane.
// The second run must show at least two things the first did not. The keeper's far taps are heard in the opening of both.
const { withGame, check } = require('./helpers.cjs');
const { bot, playToRiver, waitGame } = require('./bot.cjs');

async function fullRun(page, url, { signalInLane }) {
  await page.goto(url + '?test');
  await page.waitForFunction(() => window.__frames > 3);
  const b = bot(page);
  // Opening: wait a little before taking the lantern; the keeper taps far across the river.
  // The first far tap comes at 8.5 s of game time (+0.5 s raise); wait on game time, not the wall clock.
  await page.waitForFunction(() => __game.time >= 10, null, { timeout: 60000, polling: 'raf' });
  const opening = await page.evaluate(() => ({ taps: __game.replay.seen.farTaps, rings: __game.signal.farRings.length, zone: __game.camera.zone }));
  if (signalInLane) {
    // Second play: stop in the crate's lee and give the signal there.
    await b.press('Enter');
    await b.walkTo(-26, 20.6);
    await b.waitForNextLull();
    await b.press('Space'); await waitGame(page, 2.0);
    // Continue as usual (playToRiver starts with Enter: harmless, there is nothing left to take here).
  }
  await playToRiver(page, b);
  await b.walkTo(-12.6, 0);
  for (const path of [[[-4, 0], [-4, -1.6]], [[-4, 0], [4, 0], [4, -1.6]], [[4, 0], [12.6, 0]]]) {
    await b.waitForLullStart(0.3, 15000);
    for (const [x, z] of path) await b.walkTo(x, z, { tol: 0.15 });
  }
  await b.walkTo(18.3, 1.5); await b.press('Enter');
  await b.walkTo(14.3, 1.2); await b.walkTo(13.0, 1.2); await b.press('Enter');
  for (let i = 0; i < 5; i++) {
    await b.waitForLullStart(0.3, 15000);
    await b.press('Space');
    await page.waitForFunction(() => ['stopped', 'entering', 'inside'].includes(__game.keeper.state), null, { timeout: 15000 });
    if ((await page.evaluate(() => __game.keeper.state)) !== 'stopped') break;
  }
  await page.waitForFunction(() => __game.keeper.state === 'inside', null, { timeout: 15000 });
  await waitGame(page, 5);
  const seen = await page.evaluate(() => ({ ...__game.replay.seen, bridgeHits: __game.replay.bridgeHits, card: document.getElementById('card').style.display }));
  return { opening, seen };
}

(async () => {
  await withGame(async ({ page, url, errors }) => {
    const first = await fullRun(page, url, { signalInLane: false });
    console.log('  first run :', JSON.stringify(first));
    const second = await fullRun(page, url, { signalInLane: true });
    console.log('  second run:', JSON.stringify(second));
    for (const [name, r] of [['first', first], ['second', second]]) {
      check(`${name} run: keeper's taps heard and seen from afar in the opening`, r.opening.taps >= 1 && r.opening.zone === 'open', `${r.opening.taps} tap(s), camera ${r.opening.zone}`);
    }
    const things = ['birdFlew', 'windowLit', 'bakerJoined', 'cleanCard'];
    const fresh = things.filter((k) => second.seen[k] && !first.seen[k]);
    check(`second run shows at least two things the first did not: ${fresh.join(', ')}`, fresh.length >= 2);
    const cardOk = (r) => r.seen.cleanCard === (r.seen.bridgeHits === 0);
    check('"clean crossing" card shows exactly when Tam was never blown back on the bridge', cardOk(first) && cardOk(second),
      `bridge knock-backs ${first.seen.bridgeHits} / ${second.seen.bridgeHits}`);
    check('no page errors', errors.length === 0, errors.join(' | '));
  });
})();
