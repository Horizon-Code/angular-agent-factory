# 03 · A pure domain, enforced

_Checked against ESLint 10.16.0, typescript-eslint 8.74.0 · December 2026_

**Piece → concept → why it is here → alternative**

| Piece | Concept | Why it is here | Alternative (and when you would choose it) |
|---|---|---|---|
| Domain = business rules only | Light hexagonal architecture | Business rules that do not know Angular are testable in milliseconds, survive framework upgrades and can be read by someone who does not know Angular. Navigation, forms and session are application rules and stay in Angular. | Rules inside components or stores: faster to write, and every upgrade or redesign risks changing a business rule by accident. |
| `sensors/eslint-domain.mjs` | Lint as a sensor | One ESLint block, scoped to `factory.domain.json → domainPaths`, rejects framework imports (static, dynamic, `import = require`, `typeof import`), browser APIs and the handles that lead to them (`globalThis`, `self`, `top`, `eval`…), paths into `node_modules`, and any package not on the approved list. `eslint-disable` comments are switched off for the domain. A small custom rule handles imports, so the allow-list is exact. | `no-restricted-imports` alone: a deny-list. It stops what you thought of; a closed allow-list stops what you did not. |
| `factory.domain.json → allowedImports` | Closed, approved dependency list | Adding a library to the domain becomes a visible, reviewed decision. The guard stops agents from editing this file; a person adds to it. | No list: each agent decides what the domain may depend on. |
| Clock in utilities, time as an argument | Ports for the environment | Time-dependent rules become pure: `isPromotionActive(at, promotion)`. The store assembles clock and rule. **A convention checked by the reviewer, not by the lint.** | Calling `new Date()` in the domain: works until a test runs at midnight or across a time zone. |
| Provocations for domain purity | A sensor needs its own test | Two universal rules must each be provoked: `domain-is-pure` (Sheriff) and `domain-has-no-framework` (the lint), so a project that never wires the lint fails its provocations. The sandbox provokes an Angular import, a `localStorage` call and an unapproved package; a test also runs the stop hook against each violation and requires exit 2 with the lint message. | Trust the config: an ESLint `files` glob that matches nothing passes silently. |

**Found by the independent review of this PR:** `import x = require('@angular/core')`, template-literal and computed dynamic imports, `typeof import()`, relative paths into `node_modules`, `const g = globalThis; g.localStorage`, `top.localStorage`, `eval`, `// eslint-disable-next-line`, and (second round) an ambient `declare const window` that hides the real global, or `Function('return this')()`, all got past earlier versions. One residual is accepted and stated: reaching the global object through the prototype chain cannot be caught by a lint. A test now lints a file with every one of them and requires an error on each line.

**Where it is:** `sensors/eslint-domain.mjs`, `templates/factory.domain.json`, `templates/eslint.config.mjs`, `knowledge/angular/domain-purity.md`, `sandbox/eslint.config.mjs`.

**See it work:**

```bash
cd sandbox && npm ci && npm run lint && node ../sensors/provoke.mjs
# ✓ caught domain-imports-angular · domain-uses-local-storage · domain-imports-unapproved-package
```

**Interview questions**

1. *What goes in the domain and what does not?* — Only the business's rules: types, validations, calculations. The application's rules — navigation, forms, session — stay in Angular. The test is simple: would the rule still be true if we rewrote the UI in another framework?
2. *How do you make a rule that depends on the current time pure?* — The domain receives the time as an argument. The clock is one shared instance in a utilities library; the micro-frontend's store asks it and passes the value. Tests pass a fixed time.
3. *Would you share this domain code with the backend?* — Only if the backend is TypeScript. With Java, the server re-validates with its own implementation, and both are kept in step with shared reference cases — the same inputs and expected results run by both test suites.
