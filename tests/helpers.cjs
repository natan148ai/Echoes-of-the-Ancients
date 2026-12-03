// Shared test helpers: start `vite preview` on dist and open a browser page.
const { spawn } = require('child_process');
const { chromium } = require('playwright');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const PORT = 4173;
const URL = `http://localhost:${PORT}/Echoes-of-the-Ancients/`;

async function startServer() {
  const proc = spawn(path.join(ROOT, 'node_modules/.bin/vite'), ['preview', '--port', String(PORT), '--strictPort'], {
    cwd: ROOT, stdio: ['ignore', 'pipe', 'pipe'], detached: true,
  });
  await new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error('preview server timeout')), 20000);
    proc.stdout.on('data', (d) => { if (String(d).includes(String(PORT))) { clearTimeout(t); resolve(); } });
    proc.on('exit', (c) => reject(new Error('preview exited ' + c)));
  });
  return proc;
}

async function withGame(fn, { width = 1920, height = 1080, query = '' } = {}) {
  const server = await startServer();
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
  try {
    const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 });
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    return await fn({ page, browser, errors, url: URL + query });
  } finally {
    await browser.close();
    try { process.kill(-server.pid, 'SIGTERM'); } catch (e) { server.kill(); }
  }
}

function check(name, ok, detail = '') {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  — ' + detail : ''}`);
  if (!ok) process.exitCode = 1;
  return ok;
}

module.exports = { withGame, check, URL, ROOT };
