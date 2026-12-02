import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { disagreements } from '../../sensors/shared-versions.mjs';
import { validateLevels } from '../../sensors/smoke-levels.config.mjs';

function builds(versions) {
  const root = mkdtempSync(join(tmpdir(), 'shared-'));
  versions.forEach((v, i) => {
    mkdirSync(join(root, `app${i}`));
    writeFileSync(join(root, `app${i}`, 'package.json'), JSON.stringify({ dependencies: { '@angular/core': v, rxjs: '~7.8.0' } }));
  });
  return { root, files: versions.map((_, i) => `app${i}/package.json`) };
}

test('shared versions: exact strategy flags any difference; semver-major only a major one', () => {
  const { root, files } = builds(['^22.3.0', '22.2.4']);
  assert.deepEqual(disagreements(root, { versionStrategy: 'exact', packageJsonFiles: files, shared: ['@angular/core', 'rxjs'] }).map((d) => d.name), ['@angular/core']);
  assert.deepEqual(disagreements(root, { versionStrategy: 'semver-major', packageJsonFiles: files, shared: ['@angular/core'] }), []);
  const major = builds(['22.3.0', '21.2.0']);
  assert.equal(disagreements(major.root, { versionStrategy: 'semver-major', packageJsonFiles: major.files, shared: ['@angular/core'] }).length, 1);
  assert.throws(() => disagreements(root, { versionStrategy: 'loose', packageJsonFiles: files, shared: [] }));
});

test('smoke levels config: a valid tree passes; missing fail-soft cover, a fourth level or a bad regex do not', () => {
  const ok = {
    baseUrl: 'http://localhost:4200',
    levels: [
      { name: 'shell', path: '/', expectText: 'Home' },
      { name: 'area', path: '/area', expectText: 'Area' },
    ],
    sharedPackages: [{ name: '@angular/core', pattern: 'angular_core' }],
    remoteDown: [{ remote: 'area', requestPattern: '4201', path: '/area', expectFallbackText: 'could not', expectStillText: 'Home' }],
  };
  assert.deepEqual(validateLevels(ok), []);
  assert.ok(validateLevels({ ...ok, remoteDown: [] }).some((p) => /fails soft/.test(p)));
  assert.ok(validateLevels({ ...ok, levels: [...ok.levels, ok.levels[1], ok.levels[1]] }).some((p) => /three levels/.test(p)));
  assert.ok(validateLevels({ ...ok, sharedPackages: [{ name: 'x', pattern: '(' }] }).some((p) => /regular expression/.test(p)));
  assert.ok(validateLevels({ ...ok, staleData: [{ path: '/a', storage: 'cookie', key: 'k', value: 'v', readyText: 'r', mustNotShowText: 'v' }] }).some((p) => /storage must be/.test(p)));
});
