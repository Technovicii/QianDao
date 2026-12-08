import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';

// Each batch starts a fresh loopback server and rate-limit window. Keep all
// tests and production limits intact, and run both batches even if one fails.
const require = createRequire(import.meta.url);
const cli = require.resolve('@playwright/test/cli');
const capture = 'capture actual visual surfaces';
const batches = [
  ['--grep-invert', capture, '--output', 'test-results/workflows'],
  ['--grep', capture, '--output', 'test-results/screenshots'],
];
let failed = false;
for (const args of batches) {
  const run = spawnSync(process.execPath, [cli, 'test', ...args], { stdio: 'inherit' });
  if (run.error) console.error(run.error);
  if (run.status !== 0) failed = true;
}
process.exitCode = failed ? 1 : 0;
