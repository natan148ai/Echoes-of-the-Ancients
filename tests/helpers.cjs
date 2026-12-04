// Shared test helpers: start `vite preview` on dist and open a browser page.
const { spawn } = require('child_process');
const { chromium } = require('playwright');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const PORT = 4173;
const URL = `http://localhost:${PORT}/Echoes-of-the-Ancients/`;

function viteBinPath() {
  const packagePath = require.resolve('vite/package.json');
  const pkg = require(packagePath);
  const bin = typeof pkg.bin === 'string' ? pkg.bin : pkg.bin && pkg.bin.vite;
  if (!bin) throw new Error('Vite package has no vite bin entry');
  return path.resolve(path.dirname(packagePath), bin);
}

async function stopServer(proc) {
  if (!proc.pid || proc.exitCode !== null || proc.signalCode !== null) return;
  const exited = new Promise((resolve) => proc.once('exit', resolve));
  if (process.platform === 'win32') {
    proc.kill();
  } else {
    try { process.kill(-proc.pid, 'SIGTERM'); } catch (e) { proc.kill(); }
  }
  await exited;
}

async function startServer() {
  const proc = spawn(process.execPath, [viteBinPath(), 'preview', '--port', String(PORT), '--strictPort'], {
    cwd: ROOT, stdio: ['ignore', 'pipe', 'pipe'], detached: process.platform !== 'win32',
  });
  try {
    await new Promise((resolve, reject) => {
      let output = '';
      let settled = false;
      const t = setTimeout(() => done(new Error(`preview server timeout\n${output}`)), 20000);
      function cleanup() {
        clearTimeout(t);
        proc.stdout.off('data', onStdout);
        proc.stderr.off('data', onStderr);
        proc.off('error', onError);
        proc.off('exit', onExit);
      }
      function done(error) {
        if (settled) return;
        settled = true;
        cleanup();
        if (error) reject(error); else resolve();
      }
      function onStdout(d) {
        output += String(d);
        if (String(d).includes(String(PORT))) done();
      }
      function onStderr(d) { output += String(d); }
      function onError(error) { done(error); }
      function onExit(code, signal) {
        done(new Error(`preview exited (${signal || code})\n${output}`));
      }
      proc.stdout.on('data', onStdout);
      proc.stderr.on('data', onStderr);
      proc.on('error', onError);
      proc.on('exit', onExit);
    });
    return proc;
  } catch (error) {
    await stopServer(proc);
    throw error;
  }
}

async function withGame(fn, { width = 1920, height = 1080, query = '' } = {}) {
  const server = await startServer();
  let browser;
  try {
    const options = process.platform === 'linux'
      ? { args: ['--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] }
      : {};
    browser = await chromium.launch(options);
    const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 });
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    return await fn({ page, browser, errors, url: URL + query });
  } finally {
    try { if (browser) await browser.close(); }
    finally { await stopServer(server); }
  }
}

function check(name, ok, detail = '') {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  — ' + detail : ''}`);
  if (!ok) process.exitCode = 1;
  return ok;
}

module.exports = { withGame, check, URL, ROOT };
