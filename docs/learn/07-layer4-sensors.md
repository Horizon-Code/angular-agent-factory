# 07 · Layer-4 sensors: proving the micro-frontend rules

_December 2026 · ESLint 10.16, Sheriff 0.20.1, Playwright 1.65.2_

**Piece → concept → why it is here → alternative**

| Piece | Concept | Why it is here | Alternative (and when you would choose it) |
|---|---|---|---|
| `shared-versions.mjs` + `factory.federation.json` | Build-time check of shared singletons | Two builds pinning different versions can make the runtime load two copies of "the same" singleton. The project declares its strategy (`exact` or `semver-major`) and one `package.json` per independent build. | Trust Native Federation v4's semver resolution: it helps, but a major mismatch still splits; and a single-workspace monorepo makes this trivially true — say so. |
| Storage-ownership lint | Every shared channel has an owner | Direct `sessionStorage` reads are where stale data comes from. Only declared wrappers (keys scoped to owner, flow and flow id) may touch storage — any `.localStorage`/`.sessionStorage` access (including `inject(DOCUMENT).defaultView`, aliases and destructuring) is flagged. Limit: an `eslint-disable` comment can switch it off for a line; the reviewer checks for those. | A naming convention for keys: helps humans, enforces nothing. |
| Shell-events lint | The shell handles platform requests only | Mezzalira's rule 4: a shell listening to domain events becomes a hidden orchestrator. The rule flags subscriptions in shell code to namespaced events that are not `shell:*`, resolving names held in constants or const objects of event names; a name it cannot resolve is itself an error, so typed event maps stay checkable. | Review only: works until the shell grows. |
| `no-root-http-in-remote` lint | Under a host, `root` is the shell's injector | angular-lab's E2E found a product's HTTP service in `root` running without the product's interceptors (its timeout silently vanished). The lint flags `@Injectable({ providedIn: 'root' })` classes that use `HttpClient` or `httpResource` in code that runs under a host, aliases included. Residuals left to the reviewer: `providedIn: 'platform'`, `InjectionToken` factories, `@Inject(HttpClient)`, HTTP through another service. | Component tests: they have one `HttpClient`, so they cannot see it — unless one recreates the federation shape on purpose. |
| Contracts boundary in Sheriff | Types and tokens only | `libs/shared/contracts` may depend on nothing but contracts; a provocation proves it. Sheriff only sees code reachable from an entry point — the provocation found exactly that when the contracts were not yet imported anywhere. | A README rule: true until someone needs one helper in contracts. |
| Playwright smoke test, parametrised by `factory.levels.json` | Runtime truth | Static checks cannot see federation. The test loads every level, counts copies of shared bundles, aborts a remote's requests to see the host fail soft, and plants a stale value to see it ignored. The factory ships the test; the project declares paths and texts. | Per-project hand-written smoke tests: same value, no shared definition of "done". |

**Found by the independent review of this PR:** `inject(DOCUMENT).defaultView.localStorage`, aliases and destructuring escaped the first storage lint; event names held in constants escaped the shell lint; shared versions compared ranges when the lock file sat at a workspace root. All covered by tests now.

**Status:** the smoke test runs in the factory's CI against the sandbox's real three-level federation, in Chromium. Its first real run found two things no static check would: a `main.ts` that imported a shared library before federation existed ("Unable to resolve specifier"), and the test itself counting zero copies of Angular because es-module-shims loads modules as `fetch`, not `script`. On failure it now prints the browser's errors. One case is honest about its limits: in the sandbox the stale-data check cannot fail, because the catalog never reads storage; it proves something only in a project that keeps flow state.

**Where it is:** `sensors/shared-versions.mjs`, `sensors/eslint-micro-frontends.mjs`, `sensors/smoke-levels.spec.mjs`, `sensors/smoke-levels.config.mjs`; templates `factory.federation.json`, `factory.levels.json`; sandbox provocations.

**See it work:**

```bash
cd sandbox && npm ci && npm run lint && npm run check:shared && node ../sensors/provoke.mjs   # 17/17 caught
npm run build:levels && npx playwright install chromium && NODE_PRESERVE_SYMLINKS=1 npx playwright test
```

**Interview questions**

1. *How do you test that Angular is loaded only once across micro-frontends?* — At runtime: load the deepest level, collect the scripts the browser fetched, and require one bundle per shared package. In CI before that, compare the versions each build resolves under a declared strategy.
2. *How do you prove a micro-frontend fails soft?* — Abort the remote's requests in the browser test and assert the host shows its error for that area while the rest of the layout still works — for every nested level.
3. *Why lint storage access?* — Because the bug is not using storage, it is reading a value you did not write. Forcing every access through an owned, flow-scoped wrapper makes that bug impossible to write by accident.
