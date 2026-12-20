# Angular Agent Factory

A small, opinionated factory of AI agents specialised in **modern Angular** (v20+): they turn a written spec into a reviewed, tested feature, following explicit rules, skills and sensors.

It is the factory behind [`angular-lab`](https://github.com/Horizon-Code/angular-lab), a hierarchical micro-frontend workspace where every feature is specified, built, reviewed and tested by these agents, with a human (me) accountable for what ships.

> Agents accelerate the work. People stay accountable for what gets merged.

## Why

Coding assistants are good at writing code and bad at knowing *your* rules: which state pattern you use, where business rules live, how errors must be shown, which micro-frontend may import what, what "done" means. This factory makes those rules explicit, splits the work into roles, and checks the result with sensors instead of trusting the agent's word.

## Layers

The factory is organised in layers. It **adopts** what already exists (open standards, the official Angular skills, Angular Architects' enterprise practices) and **only builds what nobody publishes**: hierarchical micro-frontends with Native Federation, and agentic UI in Angular.

```mermaid
flowchart BT
  L0["0 · Standards<br/>AGENTS.md · Agent Skills · MCP"]
  L1["1 · Process<br/>spec → tasks → implement → independent review → test → PR (person accountable)"]
  L2["2 · Modern Angular<br/>official angular/skills + ng mcp (adopted)"]
  L3["3 · Enterprise Angular<br/>Angular Architects: skills, boundary rules, Sheriff, stop hooks (adopted)"]
  L4["4 · Hierarchical micro-frontends<br/>skill + sensors for Native Federation v4 (built here)"]
  L5["5 · Agentic UI<br/>AG-UI / A2UI, human confirmation, BFF (built here, later)"]
  L0 --> L1 --> L2 --> L3 --> L4 --> L5
```

| Layer | What it is | Source | Status |
|---|---|---|---|
| 0 · Standards | [`AGENTS.md`](AGENTS.md) as the contract every agent reads; skills in the open Agent Skills format; the Angular CLI over MCP. **Portable:** the rules and the skills. **Claude Code only:** the orchestration — agent files with tool permissions, subagents in a clean context, hooks. | Open standards | In place |
| 1 · Process | Four roles with one job each, gates, hand-offs, sensors in CI and a person accountable for every merge: [`WORKFLOW.md`](WORKFLOW.md). Stop hook with partial and total blocks. | Own, informed by Spec Kit and spec-driven practice | In place |
| 2 · Modern Angular | The official [Angular agent skills](https://angular.dev/ai/agent-skills) and the Angular CLI MCP server (`ng mcp`). Installed by `install.sh`, not duplicated; `AGENTS.md` keeps only house deltas. Plus the factory's **pure domain** lint. | Angular team | Adopted ([spike](https://github.com/Horizon-Code/angular-lab/blob/main/docs/spikes/2026-11-factory-layers.md)) |
| 3 · Enterprise Angular | Architecture as an executable contract: boundary rules loaded on demand ([template](templates/architecture-boundaries.md)), [Sheriff](https://github.com/softarc-consulting/sheriff) with provoked violations, stop hooks; plus five skills from [ng-agentic-skills](https://github.com/L-X-T/ng-agentic-skills) installed by name. See [what was adopted and why](#layer-3-what-was-adopted-and-why). | [Angular Architects](https://www.angulararchitects.io/) (Steyer, Thalhammer), credited | Adopted |
| 4 · Hierarchical micro-frontends | The [`hierarchical-micro-frontends` skill](skills/hierarchical-micro-frontends/SKILL.md), loaded by the implementer and reviewer when a task touches federation: at most three levels split by routes, one runtime shared through DI, a manifest per host, `./routes` through one fail-soft helper, routes and menu from the manifest, and a decision procedure for state between micro-frontends (a proposal with defaults). Builds on [`lucamezzalira/mfe-skills`](https://github.com/lucamezzalira/mfe-skills) (MIT), installed alongside. **Sensors:** shared versions, storage ownership and shell-events lint, the contracts boundary in Sheriff (all provoked in CI), and a Playwright smoke test of the levels (one runtime copy, fail-soft with a remote down, stale data ignored). | Built here | Skill and sensors in place; the smoke test runs in CI against the sandbox's real three-level federation |
| 5 · Agentic UI | A skill for bringing agents into Angular apps: AG-UI events, A2UI, human-in-the-loop interrupts before any irreversible action, a trusted BFF in front of the agent. | Built here | Arrives with the lab's first agentic flow |

## Layer 3: what was adopted and why

Checked against the primary sources on 2026-12-02. Adopted by installation or as a pattern, never copied without a licence; anything already covered by the official Angular skill or by the factory's own sensors is not duplicated.

| Piece | Source | Decision | Why |
|---|---|---|---|
| Boundary rules on demand | Manfred Steyer, *AI-Assisted Coding: Architecture as an Executable Contract* (Jun 2026) | **Adopted as a pattern** | `AGENTS.md` keeps the red lines; `docs/architecture-boundaries.md` holds the detail and is read before structural changes. Installed from [a template](templates/architecture-boundaries.md). His example repository has no licence, so nothing is copied from it. |
| Sheriff | Softarc / Angular Architects | **Adopted** (layer 3 template, three universal rules) | The boundary sensor, with provoked violations ([docs/learn/02](docs/learn/02-sheriff-and-provoked-tests.md)). |
| Stop hooks | Steyer (same article) | **Adopted and extended** | Ours adds three attempts, partial and total blocks and a guard ([docs/learn/01](docs/learn/01-hooks-and-guardrails.md)). |
| `ng-review-architecture`, `ng-security`, `ng-accessibility`, `ng-signal-store`, `ng-verify-feature` | Alexander Thalhammer, ng-agentic-skills (MIT; `ng-verify-feature` Apache-2.0 via Vercel) | **Adopted** (installed by name; reviewed at `cad26a3`) | Review procedures and topics the official skill does not cover in depth: architecture review, security, accessibility, NgRx Signal Store, verifying acceptance criteria in a running browser. The skills CLI cannot pin a commit and upstream has no tags, so the installer warns when an installed skill differs from the reviewed one. |
| `ng-forms`, `ng-testing`, `create-e2e-tests`, `ng-data-access` | Thalhammer | Not adopted | The official `angular-developer` skill already covers Signal Forms, testing, e2e and HTTP/resources. |
| Process skills (brainstorming, review council, issue-to-PR, plan execution…) | Thalhammer (some from obra/superpowers, mattpocock/skills) | Not adopted | The factory's process is layer 1 (spec → implementer → independent reviewer → tester); a second process would compete with it. |
| Style guide and its review skill | Thalhammer | Not adopted | A style guide is the project's choice (it ships with the author's own prefix); the factory imposes none. |
| Tag-based architecture tests (tsarch / ArchUnitTS) | Steyer uses tsarch (last release Dec 2024); [ArchUnitTS](https://github.com/LukasNiessen/ArchUnitTS) is active (2.5.5, Nov 2026) | Not installed; **ArchUnitTS recommended** when needed | They express project rules Sheriff cannot (e.g. "only stores call data-access clients"). Those are the project's decisions, not universal ones; a project that adds them declares a check and a provocation like any other sensor. |
| Detective (MCP) | Angular Architects (2.1.2, Jun 2026) | Not installed by default | Useful for coupling and hotspot analysis, but it runs as a server and its MCP tools include a write operation on its config. Projects can add it to `.mcp.json` when they want forensic reviews. |

## How a feature is built (layer 1)

```mermaid
flowchart LR
  S[Spec writer] -->|spec.md| I[Implementer]
  I -->|code + unit tests| R[Reviewer]
  R -->|changes requested| I
  R -->|approved| T[Tester]
  T -->|failing case| I
  T -->|green| PR[Pull request<br/>person accountable · merge delegable]
```

| Agent | Input | Output | Done when |
|---|---|---|---|
| [`spec-writer`](agents/spec-writer.md) | A one-paragraph request | `specs/<feature>.md` from the [spec template](templates/spec.md) | Every business rule, state and error case is written down with an acceptance criterion |
| [`implementer`](agents/implementer.md) | An approved spec | Code + unit tests in the target repo | All acceptance criteria are covered, build and lint pass |
| [`reviewer`](agents/reviewer.md) | The diff + the spec | Review notes, approve or request changes | The [review checklist](agents/reviewer.md#checklist) passes |
| [`tester`](agents/tester.md) | The approved diff | E2E tests for the acceptance criteria | Every criterion has a passing test; unhappy paths included |

The reviewer runs in a fresh context: it has not seen the implementer's reasoning, only the spec, the diff and the rules. It cannot write files (the tool enforces it), and it runs the sensors itself. **Built through the workflow:** three lab features — the first order ticket ([PR #5](https://github.com/Horizon-Code/angular-lab/pull/5), spec → implementer → independent reviewer → PR, before the lab had E2E); review and confirmation with a single-use server preview ([spec](https://github.com/Horizon-Code/angular-lab/blob/main/specs/banking-review-server-preview.md) · [PR #13](https://github.com/Horizon-Code/angular-lab/pull/13), 42 Playwright tests against the real stack); and the orders list with modify and cancel ([spec](https://github.com/Horizon-Code/angular-lab/blob/main/specs/banking-orders.md) · [PR #16](https://github.com/Horizon-Code/angular-lab/pull/16), 95 Playwright tests). Its E2E found a bug no component test could: a product service in `root` lost its interceptors under the host shell. That became rule H10 of the layer-4 skill, with a lint.

## What the agents know

- [`AGENTS.md`](AGENTS.md) — the house rules every agent obeys.
- [`knowledge/angular/`](knowledge/angular) — how we use state, micro-frontends, testing and a pure domain, with the reasons.
- [`skills/`](skills) — the factory's own skill (layer 4); adopted skills are installed, not copied.
- [`docs/learn/`](docs/learn) — one study note per concept: piece → concept → why → alternative, and interview questions.

The factory contains **no industry knowledge**. Business rules — finance, health, anything — belong to the project that uses them and live in that project's own `AGENTS.md` and docs, which win over the factory's. [angular-lab](https://github.com/Horizon-Code/angular-lab/blob/main/AGENTS.md) is a worked example: its finance rules live there, not here.

Knowledge is plain Markdown on purpose: reviewable in a PR, diffable, and readable by people as well as models. It is kept current every month against primary sources (Angular releases, Native Federation, NgRx, Vitest, Playwright).

## Use it in your project

```bash
# from the root of your Angular workspace
npx degit Horizon-Code/angular-agent-factory .factory
.factory/scripts/install.sh
```

The installer is idempotent. It never overwrites your files: it merges into `.claude/settings.json` and `.mcp.json`, and creates templates only when they are missing. It **does refresh the paths the factory owns** — `.factory/`, the four agent files (`.claude/agents/spec-writer.md`, `implementer.md`, `reviewer.md`, `tester.md`) and `.claude/skills/hierarchical-micro-frontends/` — so that updating the factory updates them; put your own rules in your root `AGENTS.md` (it wins over the factory's) rather than editing those files. It ends with three lists: what it installed, what it left alone, and **what your project still has to declare** — the factory requires those decisions to exist; it does not make them for you.

| It leaves | Where | What for |
|---|---|---|
| Four agents | `.claude/agents/` | spec-writer, implementer, reviewer (read-only), tester |
| House rules, workflow, knowledge, templates, hooks, sensors | `.factory/` | A pinned, reviewable copy; update it with a PR |
| Skills | `.claude/skills/` | `angular-developer` (Angular team), five from Angular Architects, `reviewing-mfe-boundaries` (Mezzalira), `hierarchical-micro-frontends` (this factory) |
| Hooks | `.claude/settings.json` | Session baseline, stop hook (three attempts, then blocks), guard (enforces blocks, protects the sensors) |
| Declarations (templates) | `factory.checks.json`, `sheriff.config.ts`, `factory.provocations.json`, `factory.domain.json`, `factory.federation.json`, `factory.levels.json`, `docs/architecture-boundaries.md`, `eslint.config.mjs` | What "done" means, your architecture table, its provoked violations, your domain paths and approved packages, your micro-frontend levels |
| `ng mcp` | `.mcp.json` | The Angular CLI as an MCP server |

Then add your project's own rules (app names, domain rules, how tests provoke failures) to your root `AGENTS.md`, and the factory's sensors to your CI.

## Principles

1. **Spec first.** No code without an approved spec with acceptance criteria.
2. **One job per agent.** Narrow roles produce checkable outputs.
3. **Sensors over promises.** A rule that can be checked by a tool is checked by a tool, not by asking the agent.
4. **Adopt before building.** Official skills and proven practices first; the factory only writes what does not exist.
5. **The frontend informs, the backend decides.** Client-side checks guide the user; the server has the final word.
6. **A person is accountable for every merge.** Every change ends in a pull request. The person merges it, or delegates the merge in writing when the independent reviewer approved and every check on the pull request is green (CI and external checks such as secret scanning) on a protected `main`; under that delegation an agent may merge, never with a red check ([WORKFLOW](WORKFLOW.md#6-pull-request-and-merge--a-person-is-accountable)).

### Decisions worth reading

- **No industry packs in the factory.** Domain rules (e.g. finance orders) moved to the project that needs them. A reusable tool should not ship one project's business rules; the factory stays Angular-only and works for any domain.
- **House rules are deltas, not a copy of Angular's guide.** The lab spike showed the factory's "OnPush on every component" was already outdated for Angular 22, where OnPush is the default. Generic guidance now comes from the official skill and `ng mcp`, which follow each version; `AGENTS.md` keeps only what is ours.
- **A stop hook with blocks, not a polite reminder.** When an agent says it is done, the hook runs the checks the project declared. Three failures set a partial block (no edits, push or PR) and the reviewer diagnoses; a failed extra attempt sets a total block that only a person lifts, classifying the cause (agent / spec / sensor). See [WORKFLOW.md](WORKFLOW.md#2-implementation--implementer) and [docs/learn/01](docs/learn/01-hooks-and-guardrails.md). **Limit, said plainly:** the guard that enforces the block inspects shell commands with patterns, so a determined agent can get around it; CI on a protected branch is the backstop that does not depend on the agent's tool.
- **The factory imposes three architecture rules; the project decides the rest.** An app never imports another app; the domain depends only on domain code; test support never reaches production. Everything else in the [Sheriff template](templates/sheriff.config.ts) is marked as an example to replace with the project's own decision, with its origin. Each rule is proven by a provoked violation that must make the sensor fail for the right reason ([docs/learn/02](docs/learn/02-sheriff-and-provoked-tests.md)).
- **The domain is pure, and a lint proves it.** Inside the paths a project declares, the domain may not import Angular, RxJS or NgRx, use browser APIs, or depend on any package outside a closed, approved list. Rules that need the time receive it as data ([knowledge](knowledge/angular/domain-purity.md), [docs/learn/03](docs/learn/03-pure-domain.md)).
- **Rules and skills are portable; orchestration is Claude Code.** `AGENTS.md` and the skills follow open formats any tool can read. The agents themselves are Claude Code agent files because the tool enforces what matters: the reviewer cannot write, each agent has its own model and a clean context, hooks run the sensors. Portability of the orchestration was weighed and set aside for v1 ([docs/learn/08](docs/learn/08-why-subagents-verify.md)).
- **Nesting is allowed, narrowly.** Mezzalira treats micro-frontends inside micro-frontends as a smell; the factory allows depth 2 only as a vertical split by routes, where each level is a full host, never imports its parent and fails soft on its own ([skill](skills/hierarchical-micro-frontends/references/nesting.md)).
- **State between micro-frontends is a proposal, and says so.** A decision procedure — what the data is, who owns it, where and when it is needed — picks the channel (backend, URL id, platform context, event, own storage). It ships with defaults and is marked as not yet validated against a set of real cases.
- **Adopt, then specialise.** Generic Angular guidance comes from the Angular team's own skills and enterprise architecture from Angular Architects. The factory's own work is layers 4 and 5, where nothing equivalent is published for Angular.

## Status

v0.3 (December 2026) — layers 0–4 in place: CI, stop hook with blocks, Sheriff template with provoked violations, pure domain, the Angular Architects adoptions, and the hierarchical micro-frontends skill with its sensors. **v1** when layers 0–4 are proven end to end on three lab features built through the full workflow.

## Developing the factory

The factory passes its own sensors before anything reaches `main`: [CI](.github/workflows/ci.yml) lints the shell and Node scripts, runs their tests, checks the Markdown links, and installs the factory into a workspace freshly generated by the Angular CLI — twice, to prove it is idempotent, and once more over a workspace with its own `.mcp.json`, hooks and `sheriff.config.ts`, to check it does not overwrite them. [`sandbox/`](sandbox) is a tiny workspace that is not a product: three federated levels built with Native Federation and smoke-tested in a real browser; CI also type-checks it, runs Sheriff, the lints and the shared-versions check on it, provokes every declared violation (each must fail for the right reason) and probes the lints with known bypass attempts. Every finding of a sensor or of the independent reviewer goes to [`docs/sensor-log.md`](docs/sensor-log.md). Study notes for each concept live in [`docs/learn/`](docs/learn).

## License

MIT
