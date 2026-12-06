// 0.1: dist/index.html works locally with no requests to external domains.
const fs = require('fs');
const path = require('path');
const { withGame, check, ROOT } = require('./helpers.cjs');

(async () => {
  check('dist/index.html exists', fs.existsSync(path.join(ROOT, 'dist/index.html')));
  await withGame(async ({ page, errors, url }) => {
    const external = [];
    page.on('request', (r) => {
      const u = new URL(r.url());
      if (!['localhost', '127.0.0.1'].includes(u.hostname) && u.protocol.startsWith('http')) external.push(r.url());
    });
    await page.goto(url + '?test');
    await page.waitForFunction(() => window.__frames > 10, null, { timeout: 15000 });
    const shot = await page.screenshot();
    check('frames rendered', true);
    check('no external requests', external.length === 0, external.join(', '));
    check('no console errors', errors.length === 0, errors.join(' | '));
    // Not blank: the PNG of a single flat colour is tiny.
    check('canvas not blank', shot.length > 5000, `png ${shot.length} bytes`);
  });
})();
