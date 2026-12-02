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
| 0 · Standards | [`AGENTS.md`](AGENTS.md) as the contract every agent reads; skills in the open Agent Skills format; tools over MCP. Works in Claude Code, Codex, Cursor or Antigravity. | Open standards | `AGENTS.md` in place; skills format and MCP wiring in progress |
| 1 · Process | Four roles with one job each, gates and hand-offs: [`WORKFLOW.md`](WORKFLOW.md). | Own, informed by Spec Kit and spec-driven practice | v0.1 |
| 2 · Modern Angular | The official [Angular agent skills](https://angular.dev/ai/agent-skills) and the Angular CLI MCP server (`ng mcp`). Installed by `install.sh`, not duplicated; `AGENTS.md` keeps only house deltas. | Angular team | Adopted ([spike](https://github.com/Horizon-Code/angular-lab/blob/main/docs/spikes/2026-11-factory-layers.md)) |
| 3 · Enterprise Angular | Architecture as an executable contract: boundary rules loaded on demand ([template](templates/architecture-boundaries.md)), [Sheriff](https://github.com/softarc-consulting/sheriff) with provoked violations, stop hooks; plus five skills from [ng-agentic-skills](https://github.com/L-X-T/ng-agentic-skills) installed by name. See [what was adopted and why](#layer-3-what-was-adopted-and-why). | [Angular Architects](https://www.angulararchitects.io/) (Steyer, Thalhammer), credited | Adopted |
| 4 · Hierarchical micro-frontends | The [`hierarchical-micro-frontends` skill](skills/hierarchical-micro-frontends/SKILL.md), loaded by the implementer and reviewer when a task touches federation: at most three levels split by routes, one runtime shared through DI, a manifest per host, `./routes` through one fail-soft helper, routes and menu from the manifest, and a decision procedure for state between micro-frontends (a proposal with defaults). Builds on [`lucamezzalira/mfe-skills`](https://github.com/lucamezzalira/mfe-skills) (MIT), installed alongside. **Sensors:** shared versions, storage ownership and shell-events lint, the contracts boundary in Sheriff (all provoked in CI), and a Playwright smoke test of the levels (one runtime copy, fail-soft with a remote down, stale data ignored). | Built here | Skill and sensors in v0.3; the smoke test's first real run is in the lab |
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

The reviewer runs in a fresh context: it has not seen the implementer's reasoning, only the spec, the diff and the rules.

## What the agents know

- [`AGENTS.md`](AGENTS.md) — the house rules every agent obeys.
- [`knowledge/angular/`](knowledge/angular) — how we use signals, state, micro-frontends, testing and a pure domain, with the reasons.

The factory contains **no industry knowledge**. Business rules — finance, health, anything — belong to the project that uses them and live in that project's own `AGENTS.md` and docs, which win over the factory's. [angular-lab](https://github.com/Horizon-Code/angular-lab/blob/main/AGENTS.md) is a worked example: its finance rules live there, not here.

Knowledge is plain Markdown on purpose: reviewable in a PR, diffable, and readable by people as well as models. It is kept current every month against primary sources (Angular releases, Native Federation, NgRx, Vitest, Playwright).

## Use it in your project

```bash
# from the root of your Angular workspace
npx degit Horizon-Code/angular-agent-factory .factory
.factory/scripts/install.sh
```

`install.sh` copies the agents into `.claude/agents/`, and `AGENTS.md`, `knowledge/` and `templates/` into `.factory/`, so your repo keeps a pinned, reviewable copy. Then add your project's own rules (app names, domain rules) to your root `AGENTS.md`.

## Principles

1. **Spec first.** No code without an approved spec with acceptance criteria.
2. **One job per agent.** Narrow roles produce checkable outputs.
3. **Sensors over promises.** A rule that can be checked by a tool is checked by a tool, not by asking the agent.
4. **Adopt before building.** Official skills and proven practices first; the factory only writes what does not exist.
5. **The frontend informs, the backend decides.** Client-side checks guide the user; the server has the final word.
6. **A person is accountable for every merge.** Every change ends in a pull request. The person merges it, or delegates the merge in writing when the independent reviewer approved and every sensor is green on a protected `main`; under that delegation an agent may merge, never with a red check ([WORKFLOW](WORKFLOW.md#6-pull-request-and-merge--a-person-is-accountable)).

### Decisions worth reading

- **No industry packs in the factory.** Domain rules (e.g. finance orders) moved to the project that needs them. A reusable tool should not ship one project's business rules; the factory stays Angular-only and works for any domain.
- **House rules are deltas, not a copy of Angular's guide.** The lab spike showed the factory's "OnPush on every component" was already outdated for Angular 22, where OnPush is the default. Generic guidance now comes from the official skill and `ng mcp`, which follow each version; `AGENTS.md` keeps only what is ours.
- **A stop hook with blocks, not a polite reminder.** When an agent says it is done, the hook runs the checks the project declared. Three failures set a partial block (no edits, push or PR) and the reviewer diagnoses; a failed extra attempt sets a total block that only a person lifts, classifying the cause (agent / spec / sensor). See [WORKFLOW.md](WORKFLOW.md#2-implementation--implementer) and [docs/learn/01](docs/learn/01-hooks-and-guardrails.md). **Limit, said plainly:** the guard that enforces the block inspects shell commands with patterns, so a determined agent can get around it; CI on a protected branch is the backstop that does not depend on the agent's tool.
- **The factory imposes three architecture rules; the project decides the rest.** An app never imports another app; the domain depends only on domain code; test support never reaches production. Everything else in the [Sheriff template](templates/sheriff.config.ts) is marked as an example to replace with the project's own decision, with its origin. Each rule is proven by a provoked violation that must make the sensor fail for the right reason ([docs/learn/02](docs/learn/02-sheriff-and-provoked-tests.md)).
- **The domain is pure, and a lint proves it.** Inside the paths a project declares, the domain may not import Angular, RxJS or NgRx, use browser APIs, or depend on any package outside a closed, approved list. Rules that need the time receive it as data ([knowledge](knowledge/angular/domain-purity.md), [docs/learn/03](docs/learn/03-pure-domain.md)).
- **Adopt, then specialise.** Generic Angular guidance comes from the Angular team's own skills and enterprise architecture from Angular Architects. The factory's own work is layers 4 and 5, where nothing equivalent is published for Angular.

## Status

v0.2 (December 2026) — layers 0–3: CI, stop hook with blocks, Sheriff template with provoked violations, pure domain, and the Angular Architects adoptions above. Next: the layer-4 skill and sensors, driven by what the lab needs. Target for v1: layers 0–4 proven end to end on at least three lab features.

## Developing the factory

The factory passes its own sensors before anything reaches `main`: [CI](.github/workflows/ci.yml) lints the shell and Node scripts, runs their tests, checks the Markdown links, and installs the factory into a workspace freshly generated by the Angular CLI — twice, to prove it is idempotent, and once more over a workspace with its own `.mcp.json`, hooks and `sheriff.config.ts`, to check it does not overwrite them. [`sandbox/`](sandbox) is a tiny workspace that is not a product, against which the factory's sensors and provoked violations run as they are added (today CI type-checks it). Study notes for each concept live in [`docs/learn/`](docs/learn).

## License

MIT
