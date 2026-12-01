// Tests of the stop hook (sensor), the guard (guardrail) and the lock CLI,
// run against a throwaway copy of the sandbox workspace.
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync, execSync } from 'node:child_process';
import { appendFileSync, cpSync, existsSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const FACTORY = resolve(import.meta.dirname, '../..');
let ws;

function makeWorkspace({ checks } = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'factory-hooks-'));
  cpSync(join(FACTORY, 'sandbox'), dir, { recursive: true, filter: (src) => !src.includes('node_modules') });
  cpSync(join(FACTORY, 'hooks'), join(dir, '.factory', 'hooks'), { recursive: true });
  // A check the test controls: passes while .check-result says "pass".
  writeFileSync(join(dir, 'check.mjs'), "import { readFileSync } from 'node:fs';\nconst r = readFileSync('.check-result', 'utf8').trim();\nif (r !== 'pass') { console.error('lint: 1 problem (sandbox)'); process.exit(1); }\n");
  writeFileSync(join(dir, '.check-result'), 'pass');
  writeFileSync(
    join(dir, 'factory.checks.json'),
    JSON.stringify({ checks: checks ?? [{ name: 'Sandbox lint', command: 'node check.mjs' }], sensorLog: 'docs/sensor-log.md' }),
  );
  writeFileSync(join(dir, '.gitignore'), 'node_modules/\n.factory/state/\n');
  execSync('git init -q -b main && git add -A && git -c user.email=t@t -c user.name=t commit -qm init && git checkout -q -b feat/sandbox-thing', { cwd: dir });
  return dir;
}

const setCheck = (result) => writeFileSync(join(ws, '.check-result'), result);
let edits = 0;
/** A change by the agent: the stop hook only counts attempts on a changed tree. */
const edit = () => appendFileSync(join(ws, 'libs/alpha/domain/src/lib/line-total.ts'), `// change ${++edits}\n`);

function run(script, input = {}, env = {}) {
  const res = spawnSync('node', [join(ws, '.factory', 'hooks', script)], {
    cwd: ws,
    input: JSON.stringify({ cwd: ws, ...input }),
    encoding: 'utf8',
    env: { ...process.env, CLAUDE_PROJECT_DIR: ws, CLAUDECODE: '', ...env },
  });
  return { code: res.status, out: res.stdout, err: res.stderr };
}

const stop = (input = {}) => run('stop.mjs', { hook_event_name: 'Stop', ...input });
const lockCli = (args, env = {}) => {
  const res = spawnSync('node', [join(ws, '.factory', 'hooks', 'factory-lock.mjs'), ...args], {
    cwd: ws,
    encoding: 'utf8',
    env: { ...process.env, CLAUDE_PROJECT_DIR: ws, CLAUDECODE: '', ...env },
  });
  return { code: res.status, out: res.stdout, err: res.stderr };
};

/** Returns 'deny' with the reason, or 'allow'. */
function guard(tool_name, tool_input, extra = {}) {
  const { out, code } = run('guard.mjs', { hook_event_name: 'PreToolUse', tool_name, tool_input, ...extra });
  assert.equal(code, 0);
  if (!out.trim()) return { decision: 'allow' };
  const parsed = JSON.parse(out);
  return { decision: parsed.hookSpecificOutput.permissionDecision, reason: parsed.hookSpecificOutput.permissionDecisionReason };
}

const lock = () => {
  const file = join(ws, '.factory', 'state', 'lock.json');
  return existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : null;
};
const sensorLog = () => readFileSync(join(ws, 'docs', 'sensor-log.md'), 'utf8');

function failThreeTimes() {
  setCheck('fail');
  stop();
  edit();
  stop();
  edit();
  return stop();
}

beforeEach(() => {
  ws = makeWorkspace();
});

test('clean: checks pass, the agent may stop, nothing is blocked', () => {
  const res = stop();
  assert.equal(res.code, 0);
  assert.equal(lock(), null);
  assert.equal(guard('Edit', { file_path: join(ws, 'libs/alpha/domain/src/index.ts') }).decision, 'allow');
});

test('failures 1 and 2 send the output back to the agent; failure 3 sets a partial block with evidence', () => {
  setCheck('fail');
  const first = stop();
  assert.equal(first.code, 2);
  assert.match(first.err, /attempt 1 of 3/);
  assert.match(first.err, /lint: 1 problem/);
  edit();
  const second = stop({ stop_hook_active: true });
  assert.equal(second.code, 2, 'the counter, not stop_hook_active, bounds the loop');
  assert.match(second.err, /attempt 2 of 3/);
  edit();
  const third = stop({ stop_hook_active: true });
  assert.equal(third.code, 2);
  assert.match(third.err, /PARTIAL BLOCK/);
  const l = lock();
  assert.equal(l.level, 'partial');
  assert.equal(l.phase, 'awaiting-diagnosis');
  assert.equal(l.branch, 'feat/sandbox-thing');
  const evidence = join(ws, l.evidence);
  assert.deepEqual(readdirSync(evidence).sort(), ['checks.txt', 'diff.patch', 'head.txt']);
  assert.match(readFileSync(join(evidence, 'checks.txt'), 'utf8'), /lint: 1 problem/);
  assert.match(sensorLog(), /feat\/sandbox-thing · 3 failed attempts: Sandbox lint · PARTIAL block/);
});

test('a pass resets the attempt counter', () => {
  setCheck('fail');
  stop();
  edit();
  stop();
  setCheck('pass');
  assert.equal(stop().code, 0);
  setCheck('fail');
  assert.match(stop().err, /attempt 1 of 3/);
});

test('partial block: no edits, no push, no PR; read-only commands still work', () => {
  failThreeTimes();
  const file = join(ws, 'libs/alpha/domain/src/index.ts');
  assert.equal(guard('Edit', { file_path: file, old_string: 'a', new_string: 'b' }).decision, 'deny');
  assert.equal(guard('Write', { file_path: file, content: '' }).decision, 'deny');
  assert.equal(guard('Bash', { command: 'git push origin HEAD' }).decision, 'deny');
  assert.equal(guard('Bash', { command: 'gh pr create --fill' }).decision, 'deny');
  assert.equal(guard('Bash', { command: 'gh api repos/o/r/pulls -f title=x' }).decision, 'deny');
  assert.equal(guard('Bash', { command: "echo 'x' > libs/alpha/domain/src/index.ts" }).decision, 'deny');
  assert.equal(guard('Bash', { command: 'sed -i s/a/b/ libs/alpha/domain/src/index.ts' }).decision, 'deny');
  assert.equal(guard('Bash', { command: 'npm test 2>&1 | tail -20' }).decision, 'allow');
  assert.equal(guard('Bash', { command: 'git status && git diff' }).decision, 'allow');
  assert.equal(guard('Read', { file_path: file }).decision, 'allow');
  assert.match(guard('Edit', { file_path: file }).reason, /reviewer must diagnose/);
});

test('partial block: stopping again asks for the diagnosis once, then lets the agent stop', () => {
  failThreeTimes();
  assert.equal(stop().code, 2);
  assert.equal(stop({ stop_hook_active: true }).code, 0);
});

test('only the reviewer may record a diagnosis', () => {
  failThreeTimes();
  const cmd = { command: 'node .factory/hooks/factory-lock.mjs diagnose --verdict fix --note "x"' };
  assert.equal(guard('Bash', cmd).decision, 'deny');
  assert.equal(guard('Bash', cmd, { agent_type: 'implementer' }).decision, 'deny');
  assert.equal(guard('Bash', cmd, { agent_type: 'reviewer' }).decision, 'allow');
});

test('reviewer sees a fix: one extra attempt opens edits but not push; a pass lifts the block', () => {
  failThreeTimes();
  const res = lockCli(['diagnose', '--verdict', 'fix', '--note', 'import the rule from the domain barrel']);
  assert.equal(res.code, 0);
  assert.match(res.out, /import the rule from the domain barrel/);
  assert.equal(lock().phase, 'extra-attempt');
  assert.equal(guard('Edit', { file_path: join(ws, 'libs/alpha/domain/src/index.ts') }).decision, 'allow');
  assert.equal(guard('Bash', { command: 'git push' }).decision, 'deny');
  setCheck('pass');
  const passed = stop();
  assert.equal(passed.code, 0);
  assert.match(passed.err, /Partial block lifted/);
  assert.equal(lock(), null);
  assert.equal(guard('Bash', { command: 'git push' }).decision, 'allow');
  setCheck('fail');
  assert.match(stop().err, /attempt 1 of 3/, 'the counter starts again');
});

test('the extra attempt fails: total block', () => {
  failThreeTimes();
  lockCli(['diagnose', '--verdict', 'fix', '--note', 'try X']);
  edit();
  const res = stop();
  assert.equal(res.code, 0, 'a total block lets the agent stop: there is nothing it can do');
  assert.match(res.err, /TOTAL BLOCK/);
  assert.equal(lock().level, 'total');
  assert.equal(guard('Edit', { file_path: join(ws, 'a.ts') }).decision, 'deny');
  assert.match(guard('Edit', { file_path: join(ws, 'a.ts') }).reason, /Only a person can lift it/);
  assert.match(sensorLog(), /extra attempt failed: Sandbox lint · TOTAL block/);
});

test('reviewer sees no fix, or the fix would change the spec or a sensor: total block', () => {
  for (const verdict of ['no-fix', 'spec-or-sensor']) {
    ws = makeWorkspace();
    failThreeTimes();
    assert.equal(lockCli(['diagnose', '--verdict', verdict, '--note', 'n']).code, 0);
    assert.equal(lock().level, 'total', verdict);
    assert.equal(guard('Bash', { command: 'git push' }).decision, 'deny');
  }
});

test('only a person unlocks, and must classify the cause', () => {
  failThreeTimes();
  lockCli(['diagnose', '--verdict', 'no-fix', '--note', 'n']);
  assert.equal(guard('Bash', { command: 'node .factory/hooks/factory-lock.mjs unlock --cause agent --note x' }).decision, 'deny');
  assert.equal(lockCli(['unlock', '--cause', 'agent', '--note', 'x'], { CLAUDECODE: '1' }).code, 1);
  assert.equal(lockCli(['unlock', '--note', 'x']).code, 1, '--cause is required');
  assert.equal(lockCli(['unlock', '--cause', 'luck', '--note', 'x']).code, 1);
  const res = lockCli(['unlock', '--cause', 'sensor', '--note', 'the lint rule was wrong']);
  assert.equal(res.code, 0);
  assert.equal(lock(), null);
  assert.match(sensorLog(), /unlocked by a person · cause: sensor · the lint rule was wrong/);
});

test('agents can never touch the runtime state, block or not', () => {
  const lockFile = join(ws, '.factory', 'state', 'lock.json');
  assert.equal(guard('Write', { file_path: lockFile, content: '{}' }).decision, 'deny');
  assert.equal(guard('Bash', { command: 'rm -f .factory/state/attempts.json' }).decision, 'deny');
  failThreeTimes();
  assert.equal(guard('Edit', { file_path: lockFile }).decision, 'deny');
  assert.equal(guard('Bash', { command: 'cat .factory/state/lock.json' }).decision, 'deny');
  assert.equal(guard('Read', { file_path: lockFile }).decision, 'allow', 'reading the evidence is fine');
  assert.equal(guard('Bash', { command: 'node .factory/hooks/factory-lock.mjs status' }).decision, 'allow');
});

test('no checks declared: a clear warning, and the agent may stop', () => {
  ws = makeWorkspace({ checks: [] });
  setCheck('fail');
  const res = stop();
  assert.equal(res.code, 0);
  assert.match(res.err, /declares no checks/);
});

test('subagents other than the implementer are not held to the checks', () => {
  setCheck('fail');
  assert.equal(run('stop.mjs', { hook_event_name: 'SubagentStop', agent_type: 'reviewer' }).code, 0);
  assert.equal(run('stop.mjs', { hook_event_name: 'SubagentStop', agent_type: 'implementer' }).code, 2);
});

test('stopping again without changes neither re-counts nor lets the agent out', () => {
  setCheck('fail');
  assert.match(stop().err, /attempt 1 of 3/);
  const again = stop();
  assert.equal(again.code, 2);
  assert.match(again.err, /nothing changed since the last check/);
  assert.equal(stop({ stop_hook_active: true }).code, 0, 'no endless loop');
  edit();
  assert.match(stop().err, /attempt 2 of 3/);
});

test('committing the work before stopping does not skip the checks', () => {
  setCheck('fail');
  execSync('git -c user.email=t@t -c user.name=t commit -qam "work"', { cwd: ws });
  assert.match(stop().err, /attempt 1 of 3/);
});

test('a red baseline the agent did not touch is not counted against it (question-and-answer turns)', () => {
  execSync('git checkout -q main', { cwd: ws });
  setCheck('fail');
  execSync('git -c user.email=t@t -c user.name=t commit -qam "red on main"', { cwd: ws });
  const res = stop();
  assert.equal(res.code, 0);
  assert.match(res.err, /before any change by the agent/);
  assert.equal(stop().code, 0);
  assert.equal(stop().code, 0);
  assert.equal(lock(), null);
});

test('stopping after the diagnosis without changes does not use up the extra attempt', () => {
  failThreeTimes();
  lockCli(['diagnose', '--verdict', 'fix', '--note', 'try X']);
  const res = stop();
  assert.equal(res.code, 0);
  assert.match(res.err, /still unused/);
  assert.equal(lock().phase, 'extra-attempt');
});

test('nothing can ride along with an allowed lock command', () => {
  failThreeTimes();
  lockCli(['diagnose', '--verdict', 'no-fix', '--note', 'n']);
  for (const command of [
    'node .factory/hooks/factory-lock.mjs status; git push --force',
    'node .factory/hooks/factory-lock.mjs status && echo x > src/a.ts',
    'node .factory/hooks/factory-lock.mjs status; rm .factory/state/lock.json',
  ]) {
    assert.equal(guard('Bash', { command }).decision, 'deny', command);
  }
  ws = makeWorkspace();
  failThreeTimes();
  const chained = 'node .factory/hooks/factory-lock.mjs diagnose --verdict fix --note "x"; echo y > src/a.ts';
  assert.equal(guard('Bash', { command: chained }, { agent_type: 'reviewer' }).decision, 'deny');
  const noteWithSymbols = `node .factory/hooks/factory-lock.mjs diagnose --verdict fix --note 'use a > b; then retry'`;
  assert.equal(guard('Bash', { command: noteWithSymbols }, { agent_type: 'reviewer' }).decision, 'allow');
});

test('push is caught with git options before the subcommand', () => {
  failThreeTimes();
  assert.equal(guard('Bash', { command: 'git -C . push' }).decision, 'deny');
  assert.equal(guard('Bash', { command: 'git -c core.x=1 push origin HEAD' }).decision, 'deny');
});

test('agents cannot change the sensors that judge them, block or not', () => {
  for (const p of ['factory.checks.json', '.factory/hooks/guard.mjs', '.claude/settings.json']) {
    assert.equal(guard('Edit', { file_path: join(ws, p) }).decision, 'deny', p);
  }
  assert.equal(guard('Bash', { command: "sed -i 's/lint/true/' factory.checks.json" }).decision, 'deny');
  assert.equal(guard('Bash', { command: 'echo {} > .claude/settings.json' }).decision, 'deny');
  assert.equal(guard('Read', { file_path: join(ws, 'factory.checks.json') }).decision, 'allow');
  // A project can protect more: e.g. its architecture rules.
  writeFileSync(join(ws, 'factory.checks.json'), JSON.stringify({ checks: [{ name: 'x', command: 'true' }], protectedPaths: ['sheriff.config.ts'] }));
  assert.equal(guard('Write', { file_path: join(ws, 'sheriff.config.ts'), content: '' }).decision, 'deny');
  failThreeTimes();
});

test('read-only commands that only look suspicious are allowed', () => {
  failThreeTimes();
  for (const command of ['grep -n factory-lock README.md', 'git stash list', 'node -e "[1].map(x => x)"', 'npm test -- --reporter=dot']) {
    assert.equal(guard('Bash', { command }).decision, 'allow', command);
  }
  assert.equal(guard('Bash', { command: 'npm run lint -- --fix' }).decision, 'deny');
});

test('with a session baseline, work committed straight onto the default branch still counts', () => {
  execSync('git checkout -q main', { cwd: ws });
  assert.equal(run('session-start.mjs', { hook_event_name: 'SessionStart', source: 'startup' }).code, 0);
  setCheck('fail');
  execSync('git -c user.email=t@t -c user.name=t commit -qam "work on main"', { cwd: ws });
  assert.match(stop().err, /attempt 1 of 3/);
});

test('with a session baseline and no default branch, committing before the first stop still counts', () => {
  execSync('git branch -m main develop', { cwd: ws });
  run('session-start.mjs', { hook_event_name: 'SessionStart', source: 'startup' });
  setCheck('fail');
  execSync('git -c user.email=t@t -c user.name=t commit -qam "work"', { cwd: ws });
  assert.match(stop().err, /attempt 1 of 3/);
});

test('resuming a session keeps the original baseline', () => {
  run('session-start.mjs', { hook_event_name: 'SessionStart', source: 'startup' });
  setCheck('fail');
  execSync('git -c user.email=t@t -c user.name=t commit -qam "work"', { cwd: ws });
  run('session-start.mjs', { hook_event_name: 'SessionStart', source: 'resume' });
  assert.match(stop().err, /attempt 1 of 3/);
});
