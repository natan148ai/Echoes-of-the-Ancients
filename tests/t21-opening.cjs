// 2.1: opening. Lantern next to Tam with a "take" prompt, one objective line, bridge and dark window in view.
// Guiding beam only after 12 s without progress. (A new-player playtest can't be automated: we check the setup.)
const { withGame, check } = require('./helpers.cjs');
const { waitGame, settle } = require('./bot.cjs');
const SIZES = [[1920, 1080], [1366, 768], [2560, 1440], [3440, 1440], [1024, 640]];

(async () => {
  await withGame(async ({ page, url, errors }) => {
    await page.goto(url + '?test');
    await page.waitForFunction(() => window.__frames > 3);
    for (const [w, h] of SIZES) {
      await page.setViewportSize({ width: w, height: h });
      await page.waitForTimeout(250);
      const r = await page.evaluate(() => {
        const g = __game, inView = (p) => { const v = g.project(p); return Math.abs(v[0]) <= 1 && Math.abs(v[1]) <= 1; };
        const pr = g.interact.el.getBoundingClientRect();
        return {
          lantern: inView([-34.3, 1.2, 20.5]), tam: inView([g.tam.pos.x, 1.5, g.tam.pos.y]),
          bridge: inView([-12, 1, 0]) && inView([12, 1, 0]), window: inView([18.3, 3.0, 1.06]),
          prompt: g.interact.el.style.display === 'block' ? g.interact.el.textContent : '', promptOnScreen: pr.top > 0 && pr.left > 0 && pr.right < innerWidth,
          objective: g.objective.el.textContent, objectiveFits: g.objective.el.getBoundingClientRect().width < innerWidth,
        };
      });
      check(`${w}x${h}: lantern, Tam, bridge and dark window in view`, r.lantern && r.tam && r.bridge && r.window, JSON.stringify({ l: r.lantern, t: r.tam, b: r.bridge, w: r.window }));
      check(`${w}x${h}: "take" prompt and one objective line`, r.prompt.includes('take') && r.promptOnScreen && r.objective.length > 0 && r.objective.length < 60 && r.objectiveFits, `"${r.prompt}" / "${r.objective}"`);
      if (w === 1920) await page.screenshot({ path: `${__dirname}/../test-shots/opening-1920.png` });
    }
    await page.setViewportSize({ width: 1920, height: 1080 });
    // Beam: none before 12 s idle, shown after.
    const beam = await page.evaluate(async () => {
      const g = __game, raf = () => new Promise((r) => requestAnimationFrame(r));
      let firstSeen = null;
      while (g.time < 13.5) { await raf(); if (g.guide.beam.visible && firstSeen === null) firstSeen = g.guide.idle; }
      const p = g.guide.beam.position;
      return { firstSeen, atLantern: Math.hypot(p.x + 34.3, p.z - 20.5) < 0.1, step: g.guide.step.id };
    });
    check('guiding beam appears only after 12 s without progress', beam.firstSeen !== null && beam.firstSeen >= 12 && beam.firstSeen < 12.2, `first seen at idle ${beam.firstSeen?.toFixed(2)} s`);
    check('beam points at the lantern', beam.atLantern && beam.step === 'lantern');
    await page.screenshot({ path: `${__dirname}/../test-shots/opening-beam.png` });
    // One Enter takes the lantern from where Tam starts.
    await page.keyboard.press('Enter');
    await settle(page);   // Tam reaches for half a second first (4.3)
    const after = await page.evaluate(() => ({ taken: __game.story.lanternTaken, carried: __game.tam.lantern.visible, beam: __game.guide.beam.visible, idle: __game.guide.idle }));
    check('Enter takes the lantern (from the start spot, no walking needed)', after.taken && after.carried);
    check('progress hides the beam and restarts the 12 s count', !after.beam && after.idle < 1);
    check('no console errors', errors.length === 0, errors.join(' | '));
  });
})();
