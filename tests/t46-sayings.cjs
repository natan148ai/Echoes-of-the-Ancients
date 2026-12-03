// 4.5: three short sayings carved on the bridge stones, in English, universal wording, nothing religious.
const { withGame, check } = require('./helpers.cjs');
const BANNED = /\b(god|lord|holy|bless|pray|prayer|heaven|scripture|psalm|verse|bible|torah|gospel|quran|koran|amen|sin|soul|divine|faith|prophet|angel|sacred|temple|church|psalms|commandment|creator|spirit)\b/i;

(async () => {
  await withGame(async ({ page, url, errors }) => {
    await page.goto(url + '?test');
    await page.waitForFunction(() => window.__frames > 3);
    await page.evaluate(() => { __game.perf.setScale(1); __game.perf.lockScale = true; __game.skipTo('bridge'); __game.wind.enabled = false; __game.cameraLock = 'bridge'; __game.camera.setZone('bridge', true); });
    await page.waitForTimeout(500);
    const info = await page.evaluate(() => __game.sayings.meshes.map((m) => {
      const v = m.position.clone().project(__game.camera);
      return { text: m.userData.saying, x: m.position.x, z: m.position.z, onScreen: Math.abs(v.x) < 1 && Math.abs(v.y) < 1 };
    }));
    console.log('  ' + info.map((i) => `"${i.text}"`).join('  '));
    check('exactly three sayings', info.length === 3);
    check('each is short (≤ 6 words)', info.every((i) => i.text.split(/\s+/).length <= 6));
    check('plain English letters only', info.every((i) => /^[A-Za-z ,.'!-]+$/.test(i.text)));
    check('no religious words, names or sources', info.every((i) => !BANNED.test(i.text)));
    check('all three are on bridge stones, in view of the bridge camera', info.every((i) => i.onScreen && i.x > -14 && i.x < 16 && i.z < 0), JSON.stringify(info.map((i) => [i.x, i.z, i.onScreen])));
    // Readable up close: standing on a stone shows its words larger.
    const read = [];
    for (const i of info) {
      await page.evaluate(([x, z]) => __game.tam.pos.set(x, z + (z < -1.5 ? 0.2 : 0)), [i.x, i.z]);
      await page.waitForTimeout(200);
      read.push(await page.evaluate(() => { const el = document.getElementById('saying'); return el.style.display === 'block' ? el.textContent : null; }));
    }
    check('standing on each stone shows its words', read.every((r, k) => r === info[k].text), read.join(' | '));
    await page.evaluate(() => __game.tam.pos.set(4, -1.6));
    await page.waitForTimeout(300);
    await page.screenshot({ path: `${__dirname}/../test-shots/sayings.png` });
    check('no page errors', errors.length === 0, errors.join(' | '));
  });
})();
