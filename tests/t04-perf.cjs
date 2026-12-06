// Exercise resolution changes on the live render loop with repeatable frame timings.
const assert = require('node:assert/strict');
const { withGame } = require('./helpers.cjs');

(async () => {
  await withGame(async ({ page, url, errors }) => {
    await page.goto(url + '?test');
    await page.waitForFunction(() => window.__frames > 3);
    await page.keyboard.press('F3');
    await page.evaluate(() => {
      const { renderer, perf } = window.__game;
      const gl = renderer.getContext();
      const size = () => [gl.drawingBufferWidth, gl.drawingBufferHeight];

      perf.setScale(1);
      perf.applyPending();
      perf.windowStart = 0;
      perf.windowFrames = 0;
      perf.goodWindows = 0;

      const originalFrame = perf.frame;
      const originalResize = renderer.setPixelRatio;
      const originalRender = renderer.render;
      const start = size();
      const samples = [];
      const calls = [];
      // Slow at full size, stable above 45 after resizing, then fast enough to raise quality.
      const rates = [30, 50, 60, 60, 60, 60];
      let frame = 0;

      renderer.setPixelRatio = function (ratio) {
        calls.push('resize');
        return originalResize.call(this, ratio);
      };
      renderer.render = function (...args) {
        calls.push('render');
        return originalRender.apply(this, args);
      };
      perf.frame = function () {
        const index = samples.length;
        if (index === rates.length) {
          // The last queued resize has now gone through the actual app render loop.
          perf.frame = originalFrame;
          renderer.setPixelRatio = originalResize;
          renderer.render = originalRender;
          const overlay = document.querySelector('#perf');
          window.__t04Result = {
            start, samples, end: size(), calls,
            overlay: overlay.textContent, overlayVisible: overlay.style.display !== 'none',
          };
          return;
        }

        const rate = size()[0] >= start[0] ? rates[0] : rates[index];
        const timestamp = index * 1000 + ++frame * 1000 / rate;
        // Only the meter sees the synthetic clock. The game and renderer run normally.
        const originalNow = performance.now;
        performance.now = () => timestamp;
        try { originalFrame.call(this); } finally { performance.now = originalNow; }
        if (frame === rate) {
          samples.push({ fps: perf.fps, scale: perf.scale, size: size() });
          frame = 0;
        }
      };
    });

    const result = await page.waitForFunction(() => window.__t04Result, null, { timeout: 60000 });
    const { start, samples, end, calls, overlay, overlayVisible } = await result.jsonValue();
    const resizeIndices = calls.flatMap((call, index) => call === 'resize' ? [index] : []);
    console.log(JSON.stringify({ start, samples, end }));

    assert.deepEqual(start, [1920, 1080]);
    assert.deepEqual(samples[0], { fps: 30, scale: 0.8, size: start }, 'slow frames queue a deferred downscale');
    assert.deepEqual(samples[1], { fps: 50, scale: 0.8, size: [1536, 864] }, 'the smaller buffer restores simulated FPS');
    for (const sample of samples.slice(2, 5)) {
      assert.equal(sample.scale, 0.8, 'scale stays stable for the first three fast windows');
    }
    assert.ok(Math.abs(samples[5].scale - 0.88) < 1e-8, 'quality rises after four fast windows');
    assert.deepEqual(end, [1689, 950], 'the drawing buffer grows again');
    assert.equal(resizeIndices.length, 2);
    assert.ok(resizeIndices.every(index => calls[index + 1] === 'render'), 'each resize is followed by a render');
    assert.ok(overlayVisible && /fps 60\b/.test(overlay) && /res 88%/.test(overlay), 'F3 shows rate and scale');
    assert.deepEqual(errors, []);
    console.log('PASS adaptive resolution downscale, recovery, and deferred renders');
  });
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
