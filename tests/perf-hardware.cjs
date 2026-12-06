// Start with npm run build and npm run preview. Then run: node tests/perf-hardware.cjs
const assert = require('node:assert/strict');
const { chromium } = require('playwright');

const software = /swiftshader|llvmpipe|softpipe|swrast|lavapipe|\bwarp\b|software|microsoft basic render/i;
const gpuVendor = /\b(?:intel|nvidia|amd|ati|radeon|apple|qualcomm|adreno|arm|mali|imagination|powervr)\b/i;

(async () => {
  const browser = await chromium.launch({ channel: 'chromium', args: ['--enable-gpu'] });
  try {
    const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
    const errors = [];
    page.on('pageerror', error => errors.push(String(error)));
    page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
    await page.route('http://localhost:4173/favicon.ico', route => route.fulfill({ status: 204 }));
    await page.goto('http://localhost:4173/Echoes-of-the-Ancients/?test');
    await page.waitForFunction(() => window.__frames > 3);

    const renderer = await page.evaluate(() => {
      const gl = window.__game.renderer.getContext();
      const info = gl.getExtension('WEBGL_debug_renderer_info');
      return info && gl.getParameter(info.UNMASKED_RENDERER_WEBGL);
    });
    console.log(`Chromium ${browser.version()} / ${renderer || 'unidentified WebGL renderer'}`);
    if (!renderer || software.test(renderer) || !gpuVendor.test(renderer)) {
      console.error('GPU NOT VERIFIED: run the benchmark on a recognized hardware WebGL adapter');
      process.exitCode = 2;
      return;
    }

    const samples = await page.evaluate(async () => {
      const { perf, renderer } = window.__game;
      const gl = renderer.getContext();
      const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
      const checkResolution = () => {
        if (gl.isContextLost() || gl.drawingBufferWidth !== 1920 || gl.drawingBufferHeight !== 1080) {
          throw new Error('Benchmark requires an active 1920×1080 drawing buffer');
        }
      };
      perf.lockScale = true;
      perf.setScale(1);
      await wait(4000);
      checkResolution();

      const fps = [];
      let start = performance.now();
      let frames = window.__frames;
      for (let i = 0; i < 5; i++) {
        await wait(1000);
        checkResolution();
        const end = performance.now();
        fps.push((window.__frames - frames) * 1000 / (end - start));
        start = end;
        frames = window.__frames;
      }
      return fps;
    });
    const median = [...samples].sort((a, b) => a - b)[2];
    console.log(`1920×1080, no artificial load: ${samples.map(fps => fps.toFixed(2)).join(', ')} fps. Median ${median.toFixed(2)} fps`);
    assert.deepEqual(errors, []);
    assert.ok(median >= 45, 'hardware acceptance requires a median of at least 45 fps');
    console.log('PASS hardware performance');
  } finally {
    await browser.close();
  }
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
