// 4.2: Web Audio only (no sound files): wind follows the gusts, the taps, a layered tune, and M mutes everything.
// The "understandable when muted" part is the full run played muted: MUTED=1 node tests/t33-full.cjs (run below).
const { withGame, check } = require('./helpers.cjs');
const fs = require('fs');
const path = require('path');

(async () => {
  // Every file in dist/, listed with Node (portable: no Unix `find`, which on Windows resolves to FIND.EXE).
  const dist = path.join(__dirname, '..', 'dist');
  const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true })
    .flatMap((e) => (e.isDirectory() ? walk(path.join(dir, e.name)) : [path.relative(path.join(__dirname, '..'), path.join(dir, e.name)).split(path.sep).join('/')]));
  const files = walk(dist);
  check('build output found', files.some((f) => f === 'dist/index.html'), `${files.length} files`);
  check('no audio files in the build', !files.some((f) => /\.(mp3|ogg|wav|m4a|aac|flac)$/i.test(f)), files.join(', '));
  await withGame(async ({ page, url, errors }) => {
    await page.goto(url + '?test');
    await page.waitForFunction(() => window.__frames > 3);
    await page.evaluate(() => {
      window.__osc = []; const O = OscillatorNode.prototype.start;
      OscillatorNode.prototype.start = function (t) { __osc.push([this.type, this.frequency.value]); return O.call(this, t); };
    });
    await page.keyboard.press('ArrowLeft');  // first key starts audio
    await page.evaluate(() => __game.interact.items.find((i) => i.id === 'lantern').act());
    // Wind loudness over one full cycle.
    const samples = [];
    for (let i = 0; i < 45; i++) { samples.push(await page.evaluate(() => [__game.wind.phase, __game.audio.windGain])); await page.waitForTimeout(200); }
    const lulls = samples.filter((s) => s[0] === 'lull').map((s) => s[1]).sort((a, b) => a - b);
    const lull = lulls[Math.floor(lulls.length / 2)];   // median: right after a gust the sound is still fading out
    const gust = Math.max(...samples.filter((s) => s[0] === 'gust').map((s) => s[1]));
    check(`wind sound rises with the gust (lull median ${lull.toFixed(3)}, gust peak ${gust.toFixed(3)})`, gust > lull * 3);
    const signalCount = await page.evaluate(() => { __osc.length = 0; return __game.signal.count; });
    await page.keyboard.press('Space');
    await page.waitForFunction(count => __game.signal.count === count + 1 && !__game.signal.busy,
      signalCount, { timeout: 10000, polling: 'raf' });
    const taps = await page.evaluate(() => __osc.length);
    check(`signal plays three taps (${taps})`, taps === 3);
    await page.evaluate(() => { __osc.length = 0; __game.audio.melody(); });
    const mel = await page.evaluate(() => ({ n: __osc.length, types: [...new Set(__osc.map((o) => o[0]))], low: __osc.filter((o) => o[1] < 200).length }));
    check(`tune is layered: ${mel.n} notes, ${mel.low} low roots, voices ${mel.types.join('+')}`, mel.n > 12 && mel.low >= 3 && mel.types.length >= 2);
    await page.keyboard.press('KeyM'); await page.waitForTimeout(400);
    const m = await page.evaluate(() => ({ muted: __game.audio.muted, tag: document.getElementById('sound').textContent }));
    check(`M mutes all sound (label: "${m.tag}")`, m.muted && /off/.test(m.tag));
    await page.keyboard.press('KeyM');
    check('M again turns it back on', await page.evaluate(() => !__game.audio.muted));
    check('no page errors', errors.length === 0, errors.join(' | '));
  });
})();
