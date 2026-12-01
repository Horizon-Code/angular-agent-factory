# 02 · Sheriff: the architecture table and provoked violations

_Checked against Sheriff 0.20.1 (`@softarc/sheriff-core`) · December 2026_

**Piece → concept → why it is here → alternative**

| Piece | Concept | Why it is here | Alternative (and when you would choose it) |
|---|---|---|---|
| `templates/sheriff.config.ts` | Architecture as an executable contract (Manfred Steyer, Angular Architects) | Module boundaries written as data and checked by a tool, not by a reviewer's memory. Installed only if the project has none. | Nx `enforce-module-boundaries`: same idea, but needs Nx. ArchUnitTS: arbitrary rules as tests; heavier, good for rules Sheriff cannot express. |
| Tag vocabulary (`app`, `level:*`, `area:*`, `type:*`, `runtime:*`) | A shared language for boundaries | The factory fixes the words; the project decides the sentences. Every rule in the table says where it comes from: `factory · universal` or `EXAMPLE` (replace with your decision). | Free-form tags per project: flexible, but no template, no provocations and no common review language. |
| Three universal rules | The only opinions the factory imposes | (1) An app never imports another app (Mezzalira, Steyer). (2) The domain depends only on domain code. (3) Test support never reaches production (`runtime:prod` imports neither `runtime:test` nor `runtime:dev`; only the development bootstrap in `src/dev` and the tests use test support). | More universal rules: tempting, but each one is an opinion about someone else's business. The rest is the project's call. |
| `sensors/provoke.mjs` + `factory.provocations.json` | A sensor needs its own test | For each declared rule: copy the workspace, break the rule, run the sensor, require that it fails **for the expected reason** (a regex on its output), and that it passes on the untouched code. The universal rules must each have a provocation, or the runner fails. | Provoking by hand once (what the lab's spike did): it found a real hole — the first area rule let any `type:*` through — but a hand test does not re-run when the config changes. |
| Expected-reason regex | Avoiding a false "caught" | A sensor that fails because of a typo in the provocation proves nothing. The runner requires the failure message to name the file and the rule. | Exit code only: simpler, and lies whenever the sensor breaks for another reason. |
| `type:testing` allowed by `'type:*'` | Prove the rule, not the neighbourhood | Sheriff reports only the first failing tag of the importing module. If another rule rejected test support first, the provocation would not prove universal 3. Giving test support a `type` tag leaves universal 3 as the only rule that stops it — and its provocation proves it. | Rely on whichever rule fires: the table passes today and silently loses the guarantee when someone loosens the other rule. |

**How Sheriff reads the table** (from its source, 0.20.1): for *every* tag of the importing module, its rule must accept *at least one* tag of the imported module. A function rule receives `{ from, to, fromTags, toTags, … }`. That is why the universal rules are functions over `toTags`: `app: ({ toTags }) => !toTags.includes('app')` vetoes any import of an app, whatever else the target is tagged. A catch-all `'*'` key would be OR-ed with them and could let violations through, so the template warns against it. Sheriff walks the module patterns as a directory tree and, at each level, takes the first pattern that matches; an app's `src` and its `src/dev` share a branch of that tree, so both become modules. The development bootstrap may import its own app but no other (universal 1 still holds), and production code may import neither test support nor a bootstrap (universal 3). Provocations check the failing **from-tag** in Sheriff's report, which is how we know which rule caught it.

**Where it is:** `templates/sheriff.config.ts`, `templates/factory.provocations.json`, `sensors/provoke.mjs`, `sandbox/sheriff.config.ts`, `sandbox/factory.provocations.json`, `tests/sandbox/`.

**See it work:**

```bash
cd sandbox && npm ci && npm run lint:arch && node ../sensors/provoke.mjs
# ✓ caught app-imports-app … 7/7 provocations caught.
```

The sandbox reproduces the four provocations of the lab's spike (app imports app, domain imports UI, root shell imports domain, an area imports another area's domain) plus test support in production, a bootstrap importing another app, and production importing a bootstrap. Sensors are run through the project's npm scripts, never a bare `npx`, which would download an unrelated package if the real one were missing. A test also relaxes universal 1 in a copy and checks that the runner reports it as **missed**.

**Interview questions**

1. *How do you know your architecture linter actually works?* — I break the rule on purpose in a throwaway copy and require the linter to fail for that reason, and to pass on clean code. It runs in CI on every change to the config. The first time I did it by hand it found a rule that let one area read another's domain.
2. *What does the factory decide and what does the project decide?* — The factory imposes three rules (no app-to-app imports, a pure domain, no test support in production) and requires the table to exist with an origin on every rule. Which areas exist, what they may share and how layers depend on each other is the business's decision; the template marks those parts as examples.
3. *Why Sheriff and not ESLint import rules?* — Sheriff understands modules and tags, so "an area may only see itself and shared code" is one line instead of a path list per folder. ESLint is still used where Sheriff cannot help: forbidden globals and npm packages inside the domain.
