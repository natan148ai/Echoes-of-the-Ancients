// K3 acceptance: a real keyboard playthrough on the public route, with both screens enabled.
const assert = require('node:assert/strict');
const path = require('node:path');
const { withGame } = require('./helpers.cjs');
const { bot, playToRiver, waitGame } = require('./bot.cjs');

const sizes = [[1920, 1080], [1366, 768], [2560, 1440], [3440, 1440], [1024, 640]];
const title = '#title-screen';
const endcard = '#end-card';

async function checkSizes(page, id, panel, label) {
  for (const [width, height] of sizes) {
    await page.setViewportSize({ width, height });
    const screen = page.locator(id);
    await screen.waitFor({ state: 'visible' });
    const box = await screen.locator(panel).boundingBox();
    assert.ok(box && box.x >= 0 && box.y >= 0 && box.x + box.width <= width &&
      box.y + box.height <= height, `${label} panel fits ${width}×${height}`);
    const overflow = await screen.locator(panel).evaluate(element => element.scrollWidth > element.clientWidth);
    assert.equal(overflow, false, `${label} content fits ${width}×${height}`);
    if (width === 1024 || width === 1920) {
      await page.screenshot({ path: path.join(__dirname, '..', 'test-shots', `k3-${label}-${width}x${height}.png`) });
    }
    console.log(`PASS ${label} visible and in bounds at ${width}×${height}`);
  }
  await page.setViewportSize({ width: 1920, height: 1080 });
}

async function crossBridge(page, player) {
  await player.walkTo(-12.6, 0);
  for (const segment of [[[-4, 0], [-4, -1.6]], [[-4, 0], [4, 0], [4, -1.6]], [[4, 0], [12.6, 0]]]) {
    await player.waitForLullStart(0.3, 15000);
    for (const [x, z] of segment) await player.walkTo(x, z, { tol: 0.15 });
  }
  await player.walkTo(18.3, 1.5);
  await player.press('Enter');
  assert.ok(await page.evaluate(() => __game.story.lampHung));
  await player.walkTo(14.3, 1.2);
  await player.walkTo(13.0, 1.4);
  await player.press('Enter');
  assert.ok(await page.evaluate(() => __game.lever.held));
  for (let attempt = 0; attempt < 5; attempt++) {
    await player.waitForLullStart(0.3, 15000);
    await player.press('Space');
    await page.waitForFunction(() => ['walking', 'entering', 'inside'].includes(__game.keeper.state), null, { timeout: 10000 });
    await page.waitForFunction(() => ['stopped', 'entering', 'inside'].includes(__game.keeper.state), null, { timeout: 15000 });
    if (await page.evaluate(() => __game.keeper.state !== 'stopped')) break;
  }
  await page.waitForFunction(() => __game.keeper.state === 'inside' && Number.isFinite(__game.ending.melodyAt));
}

async function observeEndcard(page) {
  const elapsed = await page.evaluate(() => new Promise((resolve, reject) => {
    const element = document.querySelector('#end-card');
    if (!element.hidden) {
      reject(new Error('End card appeared before the keeper finished entering'));
      return;
    }
    const observer = new MutationObserver(() => {
      if (element.hidden) return;
      clearTimeout(timeout);
      observer.disconnect();
      resolve(__game.time - __game.ending.melodyAt);
    });
    const timeout = setTimeout(() => {
      observer.disconnect();
      reject(new Error('End card did not appear'));
    }, 30000);
    observer.observe(element, { attributes: true, attributeFilter: ['hidden'] });
  }));
  assert.ok(elapsed >= 8 && elapsed <= 8.11, `End card shown after ${elapsed.toFixed(2)} s game time`);
  console.log(`PASS end card shown after ${elapsed.toFixed(2)} s game time`);
}

(async () => {
  await withGame(async ({ page, url, errors }) => {
    await page.goto(url);
    await page.waitForFunction(() => window.__frames > 3);
    assert.equal(await page.locator(`${title} h1`).textContent(), 'The Bridge Keeper');
    assert.match(await page.locator(title).textContent(), /Press Enter/);
    assert.match(await page.locator(`${title} .title-controls`).textContent(), /←.*↑.*↓.*→[\s\S]*Enter[\s\S]*Space[\s\S]*M/);
    await checkSizes(page, title, '.title-panel', 'title');

    await page.keyboard.down('Enter');
    try {
      await page.locator(title).waitFor({ state: 'hidden' });
      await page.keyboard.down('Enter'); // a repeat while the first Enter is still held
      await waitGame(page, 0.7);
      assert.equal(await page.evaluate(() => __game.story.lanternTaken), false);
      assert.equal(await page.evaluate(() => __game.tam.lantern.visible), false);
    } finally {
      await page.keyboard.up('Enter');
    }
    console.log('PASS start and held Enter leave the lantern on the ground');
    const player = bot(page);
    await playToRiver(page, player);
    assert.ok(await page.evaluate(() => __game.story.lanternTaken));
    await crossBridge(page, player);
    console.log('PASS the chapter completes on the public route using only gameplay keys');

    await observeEndcard(page);
    assert.ok(await page.evaluate(() => __game.replay.seen.cleanCard && __game.tam.offWalk === 0));
    assert.match(await page.locator(endcard).textContent(), /Thank you for playing[\s\S]*Press Enter to play again/);
    assert.equal(await page.locator('#end-card-clean').isVisible(), true);
    assert.equal(await page.locator('#card').isVisible(), false);
    await checkSizes(page, endcard, '.end-card-panel', 'endcard');

    await Promise.all([page.waitForEvent('framenavigated', frame => frame === page.mainFrame()), page.keyboard.press('Enter')]);
    await page.locator(title).waitFor({ state: 'visible' });
    await page.waitForFunction(() => window.__frames > 3);
    assert.equal(await page.locator(endcard).isVisible(), false);
    assert.equal(await page.evaluate(() => __game.story.lanternTaken), false);
    console.log('PASS replay Enter reloads at a fresh title');

    // Exercise the other reward state through the real ending, without replaying the whole route.
    await page.keyboard.press('Enter');
    await page.evaluate(() => {
      __game.skipTo('finale');
      __game.replay.bridgeHits = 1;
      __game.wind.enabled = false;
    });
    const replay = bot(page);
    await replay.press('Enter');
    assert.ok(await page.evaluate(() => __game.lever.held));
    await replay.press('Space');
    await page.waitForFunction(() => __game.keeper.state === 'inside' && Number.isFinite(__game.ending.melodyAt));
    await observeEndcard(page);
    assert.equal(await page.locator('#end-card-clean').isVisible(), false);
    assert.deepEqual(errors, []);
    console.log('PASS a crossing with a knock-back omits the clean crossing line');
  });
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
