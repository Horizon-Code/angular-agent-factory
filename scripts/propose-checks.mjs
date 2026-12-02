#!/usr/bin/env node
// Writes an initial factory.checks.json from the workspace's package.json
// scripts (lint, architecture, fast tests). Never overwrites an existing file.
// Usage: node propose-checks.mjs <workspace>
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

// Fast checks worth running every time an agent says it is done. Full test
// suites, builds and E2E belong in CI, not in the stop hook.
const CANDIDATES = [
  { re: /^lint(:.*)?$/, label: (s) => (s === 'lint' ? 'Lint' : `Lint (${s.slice(5)})`) },
  { re: /^(typecheck|type-check|tsc)$/, label: () => 'Type-check' },
  { re: /^test:(domain|unit|fast)$/, label: (s) => `Tests (${s.slice(5)})` },
];

/**
 * The command a check runs. A script that is a single command is inlined
 * (`npx --no -- eslint .`), so editing package.json cannot switch the check off;
 * a compound script (&&, |, ;) stays as `npm run`, and package.json is then the
 * weak point — say so to the person reviewing the proposal.
 */
export function checkCommand(name, body) {
  const simple =
    typeof body === 'string' &&
    body.trim() &&
    !/[;&|<>`$]/.test(body) && // compound or with substitutions
    !/^\s*[A-Za-z_][A-Za-z0-9_]*=/.test(body) && // starts with an env assignment
    !/^\s*(npm|npx|node|yarn|pnpm|bun|nx|turbo|lerna)\b/.test(body); // another runner
  if (simple) return `npx --no -- ${body.trim()}`;
  return `npm run --silent ${name}`;
}

/** Returns the proposed checks for a package.json object. */
export function proposeChecks(pkg) {
  const scripts = Object.keys(pkg?.scripts ?? {});
  const checks = [];
  for (const { re, label } of CANDIDATES) {
    for (const name of scripts.filter((s) => re.test(s)).sort()) checks.push({ name: label(name), command: checkCommand(name, pkg.scripts[name]) });
  }
  return checks;
}

if (process.argv[1]?.endsWith('propose-checks.mjs')) {
  const workspace = process.argv[2] ?? process.cwd();
  const file = join(workspace, 'factory.checks.json');
  if (existsSync(file)) {
    console.log('factory.checks.json already exists; left unchanged.');
    process.exit(0);
  }
  let pkg = {};
  try {
    pkg = JSON.parse(readFileSync(join(workspace, 'package.json'), 'utf8'));
  } catch {
    /* no package.json: empty proposal */
  }
  const checks = proposeChecks(pkg);
  const doc = {
    $comment:
      'Checks the factory stop hook runs when an agent says it is done. Keep them fast (lint, architecture, unit tests of the domain). The project owns this list.',
    checks,
    sensorLog: 'docs/sensor-log.md',
    // Architecture rules are sensors too: agents may not edit them. A person can remove this.
    // Also protect every config file your checks read (vitest configs, tsconfig used by type-check…).
    protectedPaths: ['sheriff.config.ts', 'sheriff.config.js'],
    timeoutSeconds: 300,
  };
  writeFileSync(file, JSON.stringify(doc, null, 2) + '\n');
  if (checks.length === 0) {
    console.log('WARNING: created factory.checks.json with NO checks: package.json has no lint, typecheck or fast test script. The stop hook will check nothing until you declare some.');
  } else {
    console.log(`Created factory.checks.json with ${checks.length} check(s): ${checks.map((c) => c.name).join(', ')}. Review it.`);
    if (checks.some((c) => c.command.startsWith('npm run'))) {
      console.log('Note: some checks run through npm scripts; an agent could weaken them by editing package.json. Prefer direct commands there.');
    }
  }
}
