import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';

const read = file => readFileSync(new URL(file, import.meta.url), 'utf8');

test('browser UI loads connector after the existing app script and before document close', () => {
  const html = read('../public/index.html');
  const connectorAt = html.lastIndexOf('<script src="/connector.js" defer></script>');
  const actualClose = html.lastIndexOf('</body>');
  assert.match(html, /<\/script>\s*<script src="\/connector\.js" defer><\/script>/);
  assert.ok(connectorAt < actualClose);
  assert.match(html, /id="mongoGate"/);
  assert.match(html, /id="localModeNotice"/);
});

test('credentials are blank in the environment template and ignored by git', () => {
  const env = read('../.env.example');
  const gitignore = read('../.gitignore');
  assert.match(env, /^MONGODB_URI=$/m);
  assert.match(env, /^JWT_SECRET=$/m);
  assert.match(env, /^INITIAL_MANAGER_PASSWORD=$/m);
  assert.match(gitignore, /^\.env$/m);
});

test('required setup and API documents exist', () => {
  for (const file of ['../server.js', '../public/connector.js', '../lib/state-rules.js', '../docs/MONGODB_DATA_MODEL.md', '../docs/API_REFERENCE.md', '../scripts/check-db.js', '../scripts/check-syntax.js', '../scripts/create-jwt-secret.js']) assert.ok(existsSync(new URL(file, import.meta.url)), `${file} should exist`);
});
