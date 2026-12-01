import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { brokenLinks, linkTargets } from '../scripts/check-links.mjs';

test('extracts link targets and ignores code', () => {
  const md = 'See [a](a.md) and [b](./b/#x "title").\n`[c](c.md)`\n```\n[d](d.md)\n```\n';
  assert.deepEqual(linkTargets(md), ['a.md', './b/#x']);
});

test('reports only relative links that do not resolve', () => {
  const root = mkdtempSync(join(tmpdir(), 'links-'));
  mkdirSync(join(root, 'docs'));
  writeFileSync(join(root, 'docs', 'ok.md'), '# ok\n');
  writeFileSync(
    join(root, 'README.md'),
    '[ok](docs/ok.md) [anchor](#top) [web](https://example.com) [dir](docs) [bad](docs/missing.md)\n',
  );
  assert.deepEqual(brokenLinks(root), [{ file: 'README.md', target: 'docs/missing.md' }]);
});
