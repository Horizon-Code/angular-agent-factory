import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mergeSettings } from '../../scripts/merge-settings.mjs';
import { proposeChecks } from '../../scripts/propose-checks.mjs';

test('merge adds the factory hooks to empty settings', () => {
  const { settings, added } = mergeSettings({});
  assert.deepEqual(added.sort(), ['PreToolUse', 'SessionStart', 'Stop', 'SubagentStop']);
  assert.match(settings.hooks.Stop[0].hooks[0].command, /\.factory\/hooks\/stop\.mjs/);
  assert.ok(settings.hooks.Stop[0].hooks[0].timeout > 300, 'stop hook outlives the checks');
  assert.equal(settings.hooks.PreToolUse[0].matcher, '*');
});

test('merge keeps existing hooks and other settings, and is idempotent', () => {
  const own = {
    permissions: { allow: ['Bash(npm test)'] },
    hooks: {
      Stop: [{ hooks: [{ type: 'command', command: 'node scripts/own-stop.mjs' }] }],
      PostToolUse: [{ matcher: 'Edit', hooks: [{ type: 'command', command: 'own-formatter' }] }],
    },
  };
  const once = mergeSettings(own).settings;
  assert.deepEqual(once.permissions, own.permissions);
  assert.equal(once.hooks.Stop.length, 2);
  assert.equal(once.hooks.Stop[0].hooks[0].command, 'node scripts/own-stop.mjs');
  assert.deepEqual(once.hooks.PostToolUse, own.hooks.PostToolUse);
  const twice = mergeSettings(once);
  assert.deepEqual(twice.added, []);
  assert.deepEqual(twice.settings, once);
});

test('checks are proposed from lint, typecheck and fast test scripts only', () => {
  const checks = proposeChecks({
    scripts: { build: 'ng build', test: 'ng test', 'lint:arch': 'sheriff verify', lint: 'eslint .', typecheck: 'tsc', 'test:domain': 'vitest', e2e: 'playwright test' },
  });
  assert.deepEqual(
    checks.map((c) => c.command),
    ['npx --no -- eslint .', 'npx --no -- sheriff verify', 'npx --no -- tsc', 'npx --no -- vitest'],
  );
  for (const body of ['eslint . && prettier --check .', 'NODE_ENV=test vitest run', 'yarn lint', 'pnpm -r lint', 'nx run-many -t lint']) {
    assert.equal(proposeChecks({ scripts: { lint: body } })[0].command, 'npm run --silent lint', body);
  }
  assert.deepEqual(proposeChecks({ scripts: { build: 'ng build' } }), []);
  assert.deepEqual(proposeChecks(undefined), []);
});

test('merge brings an older factory stop hook up to the current timeout', () => {
  const old = { hooks: { Stop: [{ hooks: [{ type: 'command', command: 'node "$CLAUDE_PROJECT_DIR/.factory/hooks/stop.mjs"' }] }] } };
  const { settings, added } = mergeSettings(old);
  assert.ok(added.includes('Stop'));
  assert.equal(settings.hooks.Stop.length, 1);
  assert.ok(settings.hooks.Stop[0].hooks[0].timeout > 300);
});
