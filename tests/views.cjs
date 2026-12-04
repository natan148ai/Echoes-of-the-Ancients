// Screenshots of fixed views (for before/after comparisons). Usage: node tests/views.cjs <out-dir> [prefix]
const fs = require('fs');
const { withGame } = require('./helpers.cjs');
const [out, prefix = ''] = process.argv.slice(2);
fs.mkdirSync(out, { recursive: true });
const VIEWS = [
  ['opening', ''],
  ['village', "__game.skipTo('alley'); __game.tam.pos.set(-24.5, 20.3)"],
  ['river', "__game.skipTo('alley'); __game.baker.finish(); __game.tam.pos.set(-15.5, 5.5)"],
  ['bridge', "__game.skipTo('finale')"],
  ['fixed', "__game.skipTo('finale'); __game.debugFixAll && __game.debugFixAll()"],
  ['village-fixed', "__game.skipTo('alley'); __game.tam.pos.set(-24.5, 20.3); __game.debugFixAll && __game.debugFixAll()"],
];
withGame(async ({ page, url }) => {
  for (const [name, js] of VIEWS) {
    await page.goto(url + '?test');
    await page.waitForFunction(() => window.__frames > 3);
    await page.evaluate(() => { __game.perf.setScale(1); __game.perf.lockScale = true; });
    if (js) await page.evaluate(js);
    await page.evaluate(() => { __game.wind.enabled = false; });
    await page.waitForTimeout(4500);
    await page.screenshot({ path: `${out}/${prefix}${name}.png` });
  }
});
