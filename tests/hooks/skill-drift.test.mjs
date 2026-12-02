import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { drift } from '../../scripts/check-skill-drift.mjs';

test('reports a layer-3 skill whose SKILL.md differs from the reviewed one, ignores missing ones', () => {
  const ws = mkdtempSync(join(tmpdir(), 'drift-'));
  mkdirSync(join(ws, '.claude/skills/ng-security'), { recursive: true });
  writeFileSync(join(ws, '.claude/skills/ng-security/SKILL.md'), 'changed upstream');
  assert.deepEqual(drift(ws), ['ng-security']);
});
