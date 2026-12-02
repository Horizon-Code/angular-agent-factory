#!/usr/bin/env node
// Third-party skills are installed by name and the skills CLI cannot pin a commit
// (it clones by branch or tag, and ng-agentic-skills publishes no tags). So the
// factory records the SKILL.md it reviewed and warns when what got installed differs.
// Usage: node check-skill-drift.mjs <workspace>
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

// L-X-T/ng-agentic-skills at cad26a3 (2026-11-30), reviewed on 2026-12-02: first 16 hex of sha256(SKILL.md).
export const REVIEWED = {
  'ng-review-architecture': 'd00267f5e5d46d22',
  'ng-security': '24571c369c290739',
  'ng-accessibility': 'c811bc73f6870ea5',
  'ng-signal-store': 'e52c4e9fc9ec0ed4',
  'ng-verify-feature': '6a8ad885a298c0ff',
  // lucamezzalira/mfe-skills at 7379320 (2026-09-22), reviewed on 2026-12-02.
  'reviewing-mfe-boundaries': 'b7c33090a164baa3',
};

export function drift(workspace) {
  const out = [];
  for (const [skill, reviewed] of Object.entries(REVIEWED)) {
    const file = join(workspace, '.claude', 'skills', skill, 'SKILL.md');
    if (!existsSync(file)) continue;
    const actual = createHash('sha256').update(readFileSync(file)).digest('hex').slice(0, 16);
    if (actual !== reviewed) out.push(skill);
  }
  return out;
}

if (process.argv[1]?.endsWith('check-skill-drift.mjs')) {
  const changed = drift(process.argv[2] ?? process.cwd());
  if (changed.length) {
    console.log(`NOTE: ${changed.join(', ')} changed upstream since the factory reviewed them. Read the diff before relying on them, or tell the factory to re-review.`);
  } else {
    console.log('Layer-3 skills match the revision the factory reviewed.');
  }
}
