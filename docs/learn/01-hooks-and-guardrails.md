# 01 · Hooks, sensors and guardrails: the stop hook with blocks

_Checked against Claude Code 2.1.333 and the [hooks reference](https://code.claude.com/docs/en/hooks) · December 2026_

**Vocabulary.** A *guide* acts before and asks (rules, skills). A *sensor* acts after and warns (lint, tests). A *guardrail* prevents (a denied tool call). A hook is only the mechanism; what it is depends on what it does.

**Piece → concept → why it is here → alternative**

| Piece | Concept | Why it is here | Alternative (and when you would choose it) |
|---|---|---|---|
| `hooks/stop.mjs` on `Stop` and `SubagentStop` | Sensor at the moment an agent claims "done" | Agents say "tests pass" without running them. Exit code 2 on `Stop` keeps the agent working and feeds it the failure. | Run checks only in CI: same verdict, but minutes later and after a push. Keep CI anyway; the hook is the fast loop. |
| `factory.checks.json` | The project declares its checks | The factory does not decide what "done" means for a project; it requires that the decision exists. `install.sh` proposes lint, type-check and fast tests from `package.json` and warns if there are none. | Hard-coding checks in the hook (what the lab's first version did): simpler, but every project edits the factory's script. |
| Tree fingerprint (HEAD + diff + untracked) | Count changes, not turns | Without it, every chat turn on a red tree would be an "attempt": three questions and you are blocked. Only a changed tree is checked and counted, and code that was already red at the baseline (merge-base with the default branch) is not blamed on the agent; stopping again on unchanged red work does not get the agent out either. | Count every stop: simpler, and punishes the agent for code it never touched. |
| `hooks/session-start.mjs` on `SessionStart` | Baseline taken before the agent acts | Records the HEAD the session started from, so "what did the agent change?" has an answer even if it commits before stopping or works straight on `main`. Kept on resume. Without it, the stop hook falls back to the merge-base with the default branch, then to the first HEAD it sees. | Merge-base only: fails when the agent commits onto the default branch, or the default branch has another name. |
| Attempt counter per branch (max 3) | Bounded retries | An agent that cannot fix something tends to loop or to weaken the check. Three attempts, then a person-visible state. | Rely on `stop_hook_active`: it only tells you the agent is *already* continuing, so it allows one retry at most. |
| Partial block → reviewer diagnosis → one extra attempt | Generator–verifier, with the verifier as the escalation step | A fresh-context reviewer often sees what the implementer cannot. It may grant one attempt, or escalate. It never writes code and never relaxes a rule. | Escalate straight to a person after 3 failures: safer, more interruptions. |
| Total block, `unlock --cause agent\|spec\|sensor` | Human in the loop with a forced classification | Each unlock becomes data: was the agent wrong, the spec unclear, or the sensor itself wrong? That is how sensors improve. | A plain "unlock" button: faster, and you learn nothing. |
| `hooks/guard.mjs` on `PreToolUse` | Guardrail | Returns `permissionDecision: "deny"` with a reason the model can read: what is blocked, why, and what it can do. Denies edits, `git push` and PR creation while blocked; always denies touching `.factory/state/`, `unlock`, and the sensors themselves (`factory.checks.json`, `.factory/`, `.claude/settings*.json`, plus `protectedPaths`). Allowed lock commands must be a single command: nothing can be chained onto them. | `permissions.deny` rules in settings: static, cannot depend on runtime state like "a block exists". |
| Evidence folder + sensor log | Audit trail | HEAD, diff and sensor output at the moment of the block; one log line per block, verdict and unlock. Interview anecdotes come from here. | Nothing: you lose the "what did the agent try" story. |

**How the docs say it works (checked 1-dec-2026).**
- Hooks live in `.claude/settings.json`: event → matcher groups → `{ "type": "command", "command": ... }`. Input arrives as JSON on stdin; `CLAUDE_PROJECT_DIR` points at the project root.
- Exit 0 = success (JSON on stdout is applied); exit 2 = blocking (stderr is the reason); any other code = non-blocking error, the action proceeds. *Exit 1 blocks nothing* — a classic mistake.
- `Stop` input carries `stop_hook_active` (true when already continuing because of a stop hook) and `last_assistant_message`. Subagent context adds `agent_id` and `agent_type`, which is what lets the guard trust "this is the reviewer": the tool supplies it, not the model. Limit: the main agent still writes the prompt the reviewer receives, so the reviewer's independence is of context and permissions, not of input.
- `PreToolUse` denies with `{"hookSpecificOutput": {"hookEventName": "PreToolUse", "permissionDecision": "deny", "permissionDecisionReason": "..."}}`.

**The two open questions from the design session.**
1. *How many times does Claude Code insist on its own before stopping?* — Per the docs: after stop hooks have continued the turn **8 times in a row**, Claude Code overrides the next block and ends the turn; the count resets every time Claude calls a tool (configurable with `CLAUDE_CODE_STOP_HOOK_BLOCK_CAP`). Our counter (3, persistent per branch, independent of that cap) therefore governs: between failures the agent calls tools to fix things, which resets the built-in count. _Not yet observed in a live session; source is the documentation._
2. *Can the hook protect the lock file from the agent itself?* — **Not completely.** The guard denies the file tools on `.factory/state/`, any shell command that names that path, and any agent call to `unlock` (plus `unlock` refuses to run when Claude Code's `CLAUDECODE` marker is set). But shell commands are matched with patterns: an agent that builds the path at runtime (`node -e` with string concatenation, base64…) can get past them. That is why the independent backstop is CI on a protected branch, which no local file can switch off. The README says this plainly.

**Found by the independent review of this very PR** (logged in `docs/sensor-log.md`): a chained command could ride along with an allowed `status` call; the checks file and the hooks were editable through the normal tools; every chat turn on a red tree counted as an attempt; `git -C . push` escaped the push pattern. All four are now covered by tests.

**Where it is:** `hooks/`, `scripts/merge-settings.mjs`, `scripts/propose-checks.mjs`, `tests/hooks/`.

**See it work:**

```bash
npm test                       # 24 scenarios: clean, 3 failures, diagnosis, extra attempt, total block, unlock
node .factory/hooks/factory-lock.mjs status    # in an installed workspace
```

**Interview questions**

1. *Why not just tell the agent "run the tests before you finish"?* — Because that is a guide, and guides are requests. The stop hook is a sensor that runs the checks itself, and the guard turns repeated failure into a state the agent cannot talk its way out of. Rules that a tool can check are checked by a tool.
2. *What stops the agent from deleting the lock file?* — A pre-tool-use guard that denies it, which covers the normal paths. It is best effort against a determined agent using the shell, so I do not rely on it alone: CI with branch protection is independent of the agent's tool, and a person classifies every unlock.
3. *Why does the reviewer diagnose instead of fixing?* — Separation of duties. If the verifier could write the fix, nobody would verify the fix. It may grant one extra attempt with a precise note, or escalate; if the only fix is to change the spec or relax a sensor, it must escalate, because an agent never loosens its own rules.
