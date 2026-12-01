# Sensor log — the factory itself

One line per thing a sensor or the independent reviewer caught in the factory's own work. Real anecdotes, not a metric.

- 2026-12-01 · PR #6 · CI `install` job · the verification script assumed its work directory existed; failed on the runner, fixed before merge.
- 2026-12-01 · PR #6 · independent reviewer (clean context) · README claimed sensors already ran against the sandbox; only a type-check did. Wording fixed before merge.
- 2026-12-01 · PR #7 · independent reviewer (clean context) · four ways past the guard or false blocks: a command chained onto `factory-lock status` ran unchecked; `factory.checks.json` and the hooks were editable (an agent could relax its own sensor); every chat turn on a red tree counted as an attempt; (re-review) committing before stopping skipped the checks, and stopping again unchanged escaped the limit; (third round) no baseline when committing onto `main` or with no default branch → SessionStart baseline; `git -C . push` escaped the push pattern. Fixed with tests before merge.
- 2026-12-01 · PR #8 · independent reviewer · a development bootstrap could import another app (universal 1 hole) and `npx sheriff` would download an unrelated package if Sheriff was missing. Fixed with two new provocations before merge.
- 2026-12-01 · PR #9 · independent reviewer · the first domain lint could be bypassed by `import = require`, template-literal/computed dynamic imports, `typeof import()`, paths into node_modules, aliases of globalThis/top/frames/eval, and `eslint-disable` comments; the template had no lint provocation; second round: an ambient `declare const window` hid the global. All fixed, with a probe test; one residual (prototype-chain access to the global object) documented.
