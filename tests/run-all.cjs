// Build once, then run every finish test in order on any Node-supported OS.
const { spawnSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const filter = process.argv[2] || '';
const files = fs.readdirSync(__dirname)
  .filter((name) => /^t.*\.cjs$/.test(name) && name.includes(filter))
  .sort();

function run(command, args, options = {}) {
  return spawnSync(command, args, {
    cwd: ROOT,
    stdio: 'inherit',
    ...options,
  });
}

function failureDetail(result) {
  if (result.error) return result.error.message;
  if (result.signal) return `signal ${result.signal}`;
  return `exit code ${result.status}`;
}

console.log('== npm run build');
const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm';
const build = run(npm, ['run', 'build'], { shell: process.platform === 'win32' });
if (build.error || build.status !== 0) {
  console.error(`FAIL build — ${failureDetail(build)}`);
  console.log('TOTAL: 0/0 test files passed; build failed');
  process.exit(1);
}

if (files.length === 0) {
  console.error(`FAIL no test files match "${filter}"`);
  console.log('TOTAL: 0/0 test files passed');
  process.exit(1);
}

let passed = 0;
for (const file of files) {
  const relative = path.join('tests', file);
  console.log(`\n== ${relative}`);
  const result = run(process.execPath, [relative]);
  const ok = !result.error && result.status === 0;
  if (ok) {
    passed += 1;
    console.log(`PASS ${relative}`);
  } else {
    console.error(`FAIL ${relative} — ${failureDetail(result)}`);
  }
}

const failed = files.length - passed;
console.log(`\nTOTAL: ${passed}/${files.length} test files passed; ${failed} failed`);
process.exitCode = failed === 0 ? 0 : 1;
