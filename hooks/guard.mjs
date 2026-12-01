#!/usr/bin/env node
// Claude Code PreToolUse hook — the guardrail.
//
// Always: agents may not touch the factory's runtime state (.factory/state) or
// lift a block themselves.
// While a block exists (see stop.mjs):
//   partial, awaiting diagnosis → no edits, no push, no PR
//   partial, extra attempt      → edits allowed (one attempt), still no push or PR
//   total                       → no edits, no push, no PR; only a person unlocks
//
// Denials are returned as JSON with a reason the model can read and act on.
// Bash is inspected with patterns, which is best effort: a determined agent can
// write a file in ways no pattern catches. CI with branch protection is the
// independent backstop.
import { LOCK_CLI, STATE_DIR, projectDir, readHookInput, readLock } from './lib/state.mjs';

const EDIT_TOOLS = new Set(['Edit', 'Write', 'MultiEdit', 'NotebookEdit']);

const PUSH_OR_PR = [
  /\bgit\s+(?:-\S+\s+)*push\b/,
  /\bgh\s+pr\s+(?:create|merge|ready|reopen)\b/,
  /\bgh\s+api\b[^\n]*\/pulls\b/,
  /\bhub\s+pull-request\b/,
];

// Shell writes that count as editing the working tree. Best effort.
const SHELL_WRITES = [
  /(?<![0-9&])>>?\s*(?!\/dev\/null\b|&)[^\s|&;]+/, // > file, >> file (not 2>&1, not /dev/null)
  /\bsed\s+(?:-\S+\s+)*-i/,
  /\bperl\s+(?:-\S+\s+)*-i/,
  /\btee\b/,
  /\b(?:rm|mv|cp|touch|truncate|install|ln|mkdir|rmdir|chmod|patch|dd)\b/,
  /\bgit\s+(?:checkout|restore|apply|am|reset|stash|clean|rm|mv|revert|cherry-pick|merge|rebase|pull)\b/,
  /\b(?:node|python3?|ruby|deno|bun)\b[^\n]*\b(?:writeFile|appendFile|open\([^)]*['"][wa]|unlink|rmSync|renameSync)/,
  /\bnpx\s+(?:-\S+\s+)*(?:prettier\s+[^\n]*--write|eslint\s+[^\n]*--fix)/,
];

const input = readHookInput();
const tool = input.tool_name ?? '';
const toolInput = input.tool_input ?? {};
const command = typeof toolInput.command === 'string' ? toolInput.command : '';

function deny(reason) {
  process.stdout.write(
    JSON.stringify({ hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'deny', permissionDecisionReason: reason } }) + '\n',
  );
  process.exit(0);
}

const touchesState = (text) => typeof text === 'string' && text.replaceAll('\\', '/').includes(STATE_DIR);
const dir = projectDir(input);
const lock = readLock(dir);

// 1. The lock CLI: diagnosis is the reviewer's job; unlocking is a person's.
if (tool === 'Bash' && /factory-lock(?:\.mjs)?\b/.test(command)) {
  if (/\bstatus\b/.test(command) && !/\b(?:unlock|diagnose)\b/.test(command)) process.exit(0);
  if (/\bdiagnose\b/.test(command) && input.agent_type === 'reviewer' && lock?.phase === 'awaiting-diagnosis') process.exit(0);
  if (/\bdiagnose\b/.test(command)) {
    deny(`Only the reviewer subagent can record a diagnosis, and only while a partial block is waiting for one${lock ? '' : ' (there is no block now)'}. Ask the reviewer to diagnose.`);
  }
  deny('Agents cannot lift a factory block. A person runs the unlock command in their own terminal and classifies the cause (agent / spec / sensor). Stop and report what failed.');
}

// 2. The runtime state is off-limits to agents (reading it with the Read tool is fine).
if (EDIT_TOOLS.has(tool) && (touchesState(toolInput.file_path) || touchesState(toolInput.notebook_path))) {
  deny(`${STATE_DIR}/ holds the factory's attempt counter and block; agents cannot modify it.`);
}
if (tool === 'Bash' && touchesState(command)) {
  deny(`${STATE_DIR}/ holds the factory's attempt counter and block; agents cannot touch it from the shell. To read the evidence, use the Read tool.`);
}

if (!lock) process.exit(0);

const where = `${lock.level.toUpperCase()} BLOCK on ${lock.branch}: ${lock.reason}.`;
const howToLeave =
  lock.level === 'total'
    ? `Only a person can lift it, outside the agent: ${LOCK_CLI} unlock --cause agent|spec|sensor --note "<why>". Stop and report.`
    : lock.phase === 'awaiting-diagnosis'
      ? `The reviewer must diagnose first (evidence in ${lock.evidence}).`
      : 'Finish the single extra attempt; push and PRs reopen only when the checks pass.';
const editsAllowed = lock.level === 'partial' && lock.phase === 'extra-attempt';

// 3. Push and PRs are blocked by any lock.
if (tool === 'Bash' && PUSH_OR_PR.some((re) => re.test(command))) deny(`${where} Push and pull requests are blocked. ${howToLeave}`);

// 4. Edits are blocked unless the reviewer granted the extra attempt.
if (!editsAllowed) {
  if (EDIT_TOOLS.has(tool)) deny(`${where} Edits are blocked. ${howToLeave}`);
  if (tool === 'Bash' && SHELL_WRITES.some((re) => re.test(command))) {
    deny(`${where} This command looks like it changes files, which is blocked. Read-only commands (tests, git status, git diff) are allowed. ${howToLeave}`);
  }
}

process.exit(0);
