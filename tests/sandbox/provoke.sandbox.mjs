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

test('a framework import or a browser API in the domain breaks the lint and the stop hook', async () => {
  const { execSync, spawnSync } = await import('node:child_process');
  const { appendFileSync } = await import('node:fs');
  for (const [file, line, message] of [
    ['libs/alpha/domain/src/lib/line-total.ts', "import { signal } from '@angular/core';\nexport const s = signal(1);", /'@angular\/core' is a framework import/],
    ['libs/beta/domain/src/lib/limit.ts', "export const v = localStorage.getItem('x');", /'localStorage' is a browser API/],
  ]) {
    const dir = sandboxCopy();
    cpSync(resolve(SANDBOX, '../hooks'), join(dir, '.factory', 'hooks'), { recursive: true });
    writeFileSync(join(dir, '.gitignore'), 'node_modules\n.factory/state/\n');
    execSync('git init -q -b main && git add -A && git -c user.email=t@t -c user.name=t commit -qm init && git checkout -q -b feat/x', { cwd: dir });
    const hook = (name, input) =>
      spawnSync('node', [join(dir, '.factory', 'hooks', name)], { cwd: dir, input: JSON.stringify(input), encoding: 'utf8', env: { ...process.env, CLAUDE_PROJECT_DIR: dir } });
    hook('session-start.mjs', { hook_event_name: 'SessionStart', source: 'startup' });
    assert.equal(hook('stop.mjs', { hook_event_name: 'Stop' }).status, 0, 'clean sandbox passes the stop hook');
    appendFileSync(join(dir, file), `\n${line}\n`);
    const res = hook('stop.mjs', { hook_event_name: 'Stop' });
    assert.equal(res.status, 2);
    assert.match(res.stderr, /Lint \(domain purity\)/);
    assert.match(res.stderr, message);
  }
});

test('the domain lint has no known way around it', async () => {
  const { spawnSync } = await import('node:child_process');
  const dir = sandboxCopy();
  const probe = [
    "import ng = require('@angular/core');",
    'export const a = import(`@angular/core`);',
    'export const b = require(`rxjs`);',
    "const mod = 'rx' + 'js'; export const c = import(mod);",
    "export type D = typeof import('@ngrx/signals');",
    "import * as e from '../../../../../node_modules/@angular/core';",
    'const g = globalThis; export const f = g.localStorage;',
    'export const h = top?.localStorage;',
    'export const i = frames.length + parent.length;',
    "export const j = (0, eval)('this');",
    'export const k = Request;',
    '// eslint-disable-next-line',
    "export const l = localStorage.getItem('x');",
    'export const keep = [ng, e];',
    'declare const window: { document: unknown };',
    'export const m = window.document;',
    "export const n = Function('return this')();",
    'declare namespace sessionStorage { const getItem: (k: string) => string }',
    'declare class document {}',
    'declare enum fetch { A }',
  ];
  writeFileSync(join(dir, 'libs/alpha/domain/src/lib/probe.ts'), probe.join('\n') + '\n');
  const res = spawnSync('npx', ['--no', '--', 'eslint', '--format', 'json', 'libs/alpha/domain/src/lib/probe.ts'], { cwd: dir, encoding: 'utf8' });
  const [report] = JSON.parse(res.stdout);
  const lines = new Set(report.messages.map((m) => m.line));
  for (const n of [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 18, 19, 20]) assert.ok(lines.has(n), `line ${n} (${probe[n - 1]}) should be an error`);
});
