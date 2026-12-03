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
    "import { x } from './rules.spec.js';",
    "import { y } from './rules.spec.impl';",
    'export const keep2 = [x, y];',
  ];
  writeFileSync(join(dir, 'libs/alpha/domain/src/lib/probe.ts'), probe.join('\n') + '\n');
  const res = spawnSync('npx', ['--no', '--', 'eslint', '--format', 'json', 'libs/alpha/domain/src/lib/probe.ts'], { cwd: dir, encoding: 'utf8' });
  const [report] = JSON.parse(res.stdout);
  const lines = new Set(report.messages.map((m) => m.line));
  for (const n of [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 18, 19, 20, 21, 22]) assert.ok(lines.has(n), `line ${n} (${probe[n - 1]}) should be an error`);
});

test('the micro-frontend lint has no known way around it (storage and shell events)', async () => {
  const { spawnSync } = await import('node:child_process');
  const dir = sandboxCopy();
  const app = [
    "import { DOCUMENT, inject } from '@angular/core';",
    "export const a = () => inject(DOCUMENT).defaultView!.localStorage.getItem('x');",
    "export const b = () => document.defaultView?.sessionStorage.getItem('x');",
    'const w = window; export const c = w.localStorage;',
    'const { sessionStorage: s } = window; export const d = s;',
    "export const e = globalThis['localStorage'];",
    'export const e2 = window[`sessionStorage`];',
  ];
  const shell = [
    "import { on } from '@sandbox/shared-util';",
    "const NAME = 'beta:limitChanged';",
    'export const f = on(NAME, () => undefined);',
    "const EV = { added: 'alpha:lineAdded' } as const;",
    'export const g = on(EV.added, () => undefined);',
    'export const h = (n: string) => on(n, () => undefined);',
    "export const ok1 = on('shell:toast', () => undefined);",
    "export const ok2 = on('https://example.com', () => undefined);",
    "import { of } from 'rxjs';",
    'export const ok3 = of(1).subscribe((v) => v);',
    'export const ok4 = of(1).subscribe({ next: (v) => v });',
  ];
  writeFileSync(join(dir, 'projects/alpha-shell/src/app/probe.ts'), app.join('\n') + '\n');
  writeFileSync(join(dir, 'projects/shell/src/app/probe.ts'), shell.join('\n') + '\n');
  const res = spawnSync('npx', ['--no', '--', 'eslint', '--format', 'json', 'projects/alpha-shell/src/app/probe.ts', 'projects/shell/src/app/probe.ts'], { cwd: dir, encoding: 'utf8' });
  const [appReport, shellReport] = JSON.parse(res.stdout);
  const appLines = new Set(appReport.messages.map((m) => m.line));
  for (const n of [2, 3, 4, 5, 6, 7]) assert.ok(appLines.has(n), `app line ${n} (${app[n - 1]}) should be an error`);
  const shellLines = new Set(shellReport.messages.map((m) => m.line));
  for (const n of [3, 5, 6]) assert.ok(shellLines.has(n), `shell line ${n} (${shell[n - 1]}) should be an error`);
  for (const n of [7, 8, 10, 11]) assert.ok(!shellLines.has(n), `shell line ${n} (${shell[n - 1]}) must pass`);
});

test("a micro-frontend's HTTP service in 'root' is flagged; route-provided or HTTP-free root services are not", async () => {
  const { spawnSync } = await import('node:child_process');
  const dir = sandboxCopy();
  const probe = [
    "import { Injectable, inject } from '@angular/core';",
    "import { HttpClient as Http } from '@angular/common/http';",
    "@Injectable({ providedIn: 'root' }) export class A { private readonly http = inject(Http); }",
    "@Injectable({ providedIn: 'root' }) export class B { constructor(private readonly http: Http) {} }",
    '@Injectable() export class C { private readonly http = inject(Http); }',
    "@Injectable({ providedIn: 'root' }) export class D { readonly n = 1; }",
    "import { httpResource as res } from '@angular/common/http';",
    "@Injectable({ providedIn: 'root' }) export class E { readonly r = res(() => '/x'); }",
  ];
  writeFileSync(join(dir, 'projects/alpha-catalog/src/app/probe.ts'), probe.join('\n') + '\n');
  writeFileSync(join(dir, 'projects/shell/src/app/probe-root.ts'), probe.join('\n') + '\n');
  const res = spawnSync('npx', ['--no', '--', 'eslint', '--format', 'json', 'projects/alpha-catalog/src/app/probe.ts', 'projects/shell/src/app/probe-root.ts'], { cwd: dir, encoding: 'utf8' });
  const [remote, shell] = JSON.parse(res.stdout);
  const lines = new Set(remote.messages.filter((m) => m.ruleId?.includes('no-root-http')).map((m) => m.line));
  assert.ok(lines.has(3) && lines.has(4) && lines.has(8), 'root services using HttpClient or httpResource in a remote are errors');
  assert.ok(!lines.has(5) && !lines.has(6), 'route-provided or HTTP-free services pass');
  assert.equal(shell.messages.filter((m) => m.ruleId?.includes('no-root-http')).length, 0, 'the root shell may provide in root');
});
