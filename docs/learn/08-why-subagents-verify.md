# 08 · Why subagents verify

_December 2026_

**Piece → concept → why it is here → alternative**

| Piece | Concept | Why it is here | Alternative (and when you would choose it) |
|---|---|---|---|
| `reviewer` and `tester` as subagents | Generator–verifier with independence | A verifier that saw the generator's reasoning tends to agree with it. A subagent starts in a clean context with only the spec, the diff and the rules — a black-box check. | The same loop reviews its own work: cheaper, and it grades itself. |
| Agent files with tool permissions | Guarantees enforced by the tool | The reviewer's agent file gives it no write tools: it *cannot* fix what it reviews, so it cannot hide a problem by changing code. Each agent can have its own model. | Roles as prompts inside one loop (as in obra/superpowers): portable to many tools, but permissions and isolation are only *asked for*. |
| Stop hook + guard | Sensors and guardrails outside the model | Whether the checks pass is decided by running them, not by the agent's report; a block is enforced before every tool call. | Instructions such as "always run the tests": a request, not a guarantee. |
| Independent review of every factory PR | Practising what it preaches | Every PR of the factory itself was reviewed by a clean-context subagent; it found real defects in almost every one (see `docs/sensor-log.md`): bypasses of the guard, of the domain lint and of the storage lint, a skill describing sensors that did not exist yet. | Self-review: those defects would have shipped. |
| Measure before folding agents into one loop | Evidence over fashion | Anthropic's own guidance (October 2026) is that one loop with skills often wins on quality, cost and latency, and that subagents earn their place for black-box verification. So `reviewer` and `tester` stay subagents; turning `spec-writer` and `implementer` into skills of the main loop is tested after v1 with an eval of ~10 reference tasks, one change at a time. | Reorganise now: a change without a baseline cannot be judged. |

**Where it is:** `agents/*.md` (tools per agent), `hooks/`, `WORKFLOW.md`, `docs/sensor-log.md`.

**Interview questions**

1. *Why separate agents at all?* — Only where independence matters. The verifiers are subagents so they judge the work without having seen how it was made, and the tool, not the prompt, stops the reviewer from writing. The rest I measure: Anthropic itself recommends a single loop with skills unless there is a reason to split.
2. *What did the independent reviewer actually catch?* — In this repository: a command chained onto an allowed one that slipped past the guard, `import x = require('@angular/core')` getting past the domain lint, `inject(DOCUMENT).defaultView.localStorage` getting past the storage lint, and a skill that described sensors that were not written yet. All fixed before merging, all with a test.
3. *Is this tied to one vendor?* — The knowledge is portable: `AGENTS.md` and skills in an open format. The orchestration — permissions per agent, clean contexts, hooks — uses Claude Code because it enforces those guarantees. Moving to another tool would need a manifest and tool guide per platform, and tests on each.
