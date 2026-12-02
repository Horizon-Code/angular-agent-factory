#!/usr/bin/env node
// Adds the factory hooks to <workspace>/.claude/settings.json without removing
// or duplicating anything already there. Idempotent.
// Usage: node merge-settings.mjs <workspace>
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

// Stop hooks run every declared check in sequence (each up to factory.checks.json → timeoutSeconds,
// 300 s by default). The hooks reference documents 600 s as the default command timeout;
// set it explicitly and higher, so a slow suite is reported by the stop hook instead of killed.
const STOP_TIMEOUT = 900;
export const FACTORY_HOOKS = {
  SessionStart: {
    marker: '.factory/hooks/session-start.mjs',
    group: { hooks: [{ type: 'command', command: 'node "$CLAUDE_PROJECT_DIR/.factory/hooks/session-start.mjs"' }] },
  },
  Stop: { marker: '.factory/hooks/stop.mjs', group: { hooks: [{ type: 'command', command: 'node "$CLAUDE_PROJECT_DIR/.factory/hooks/stop.mjs"', timeout: STOP_TIMEOUT }] } },
  SubagentStop: {
    marker: '.factory/hooks/stop.mjs',
    // No matcher: stop.mjs itself ignores every subagent except the implementer.
    group: { hooks: [{ type: 'command', command: 'node "$CLAUDE_PROJECT_DIR/.factory/hooks/stop.mjs"', timeout: STOP_TIMEOUT }] },
  },
  PreToolUse: { marker: '.factory/hooks/guard.mjs', group: { matcher: '*', hooks: [{ type: 'command', command: 'node "$CLAUDE_PROJECT_DIR/.factory/hooks/guard.mjs"' }] } },
};

/** Returns { settings, added: [event names] }. Never removes existing entries. */
export function mergeSettings(settings) {
  const out = structuredClone(settings ?? {});
  out.hooks ??= {};
  const added = [];
  for (const [event, { marker, group }] of Object.entries(FACTORY_HOOKS)) {
    if (out.hooks[event] !== undefined && !Array.isArray(out.hooks[event])) {
      throw new Error(`hooks.${event} in .claude/settings.json is not a list; left unchanged. Add the factory hooks by hand.`);
    }
    const groups = out.hooks[event] ?? [];
    const ours = groups.flatMap((g) => g.hooks ?? []).filter((h) => typeof h.command === 'string' && h.command.includes(marker));
    const present = ours.length > 0;
    // Older installs: bring the factory's own entries up to the current timeout.
    const wanted = group.hooks[0].timeout;
    for (const h of ours) {
      if (wanted && h.timeout !== wanted) {
        h.timeout = wanted;
        if (!added.includes(event)) added.push(event);
      }
    }
    if (!present) {
      groups.push(structuredClone(group));
      added.push(event);
    }
    out.hooks[event] = groups;
  }
  return { settings: out, added };
}

if (process.argv[1]?.endsWith('merge-settings.mjs')) {
  const workspace = process.argv[2] ?? process.cwd();
  const file = join(workspace, '.claude', 'settings.json');
  let current = {};
  if (existsSync(file)) {
    try {
      current = JSON.parse(readFileSync(file, 'utf8'));
    } catch {
      console.error(`${file} is not valid JSON; left unchanged. Add the factory hooks by hand (see .factory/WORKFLOW.md).`);
      process.exit(1);
    }
  }
  let merged;
  try {
    merged = mergeSettings(current);
  } catch (error) {
    console.error(error.message);
    process.exit(1);
  }
  const { settings, added } = merged;
  if (added.length === 0) {
    console.log('.claude/settings.json already has the factory hooks; left unchanged.');
  } else {
    mkdirSync(join(workspace, '.claude'), { recursive: true });
    writeFileSync(file, JSON.stringify(settings, null, 2) + '\n');
    console.log(`Added factory hooks to .claude/settings.json: ${added.join(', ')} (existing hooks kept).`);
  }
}
