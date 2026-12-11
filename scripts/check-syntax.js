import { readFileSync, writeFileSync, unlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const html = readFileSync(new URL('../public/index.html', import.meta.url), 'utf8');
const scripts = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi)];
const inline = scripts.find(([, attrs, code]) => !/\bsrc\s*=/.test(attrs) && code.trim());
if (!inline) {
  console.error('Could not find the main inline application script in public/index.html.');
  process.exit(1);
}
const filename = path.join(tmpdir(), `brightday-inline-${process.pid}.js`);
try {
  writeFileSync(filename, inline[2]);
  const result = spawnSync(process.execPath, ['--check', filename], { stdio: 'inherit' });
  if (result.error) throw result.error;
  process.exitCode = result.status ?? 1;
} finally {
  try { unlinkSync(filename); } catch { /* ignore temp cleanup errors */ }
}
