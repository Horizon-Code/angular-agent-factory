// Tests of the provoked-violations runner against the sandbox (needs `npm ci` in sandbox/).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cpSync, mkdtempSync, readFileSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { provoke, validate } from '../../sensors/provoke.mjs';

const SANDBOX = resolve(import.meta.dirname, '../../sandbox');
const doc = () => JSON.parse(readFileSync(join(SANDBOX, 'factory.provocations.json'), 'utf8'));

function sandboxCopy() {
  const dir = mkdtempSync(join(tmpdir(), 'sandbox-'));
  cpSync(SANDBOX, dir, { recursive: true, filter: (src) => !src.includes('node_modules') });
  symlinkSync(join(SANDBOX, 'node_modules'), join(dir, 'node_modules'), 'dir');
  return dir;
}

test('the sandbox declares a valid table and covers every universal rule', () => {
  assert.deepEqual(validate(doc(), { root: SANDBOX }), []);
});

test('missing universal provocations and a missing table are reported', () => {
  const d = doc();
  d.provocations = d.provocations.filter((p) => p.universal !== 'domain-is-pure');
  const dir = mkdtempSync(join(tmpdir(), 'empty-'));
  const problems = validate(d, { root: dir });
  assert.ok(problems.some((p) => /No architecture table/.test(p)));
  assert.ok(problems.some((p) => /universal rule "domain-is-pure"/.test(p)));
});

test('every provocation is caught on the real sandbox configuration', () => {
  const { clean, results } = provoke(SANDBOX, doc());
  assert.ok(clean.every((c) => c.code === 0), 'sensors pass on untouched code');
  for (const r of results) assert.ok(r.caught, `${r.id} should be caught`);
});

test('a sensor whose rule was relaxed is exposed: the provocation is MISSED', () => {
  const dir = sandboxCopy();
  const cfg = join(dir, 'sheriff.config.ts');
  // Relax universal 1 the way a hurried agent might.
  writeFileSync(cfg, readFileSync(cfg, 'utf8').replace("app: ({ toTags }) => !toTags.includes('app'),", 'app: () => true,'));
  const { results } = provoke(dir, doc());
  const appRule = results.find((r) => r.id === 'app-imports-app');
  assert.equal(appRule.caught, false);
});
