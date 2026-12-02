# 04 · Layer 3: adopt, don't copy

_Checked against the primary sources on 2026-12-02: ng-agentic-skills at `cad26a3` (30-nov-2026), Steyer's articles of June 2026, ArchUnitTS 2.5.5, tsarch 5.4.1, Detective 2.1.2_

**Piece → concept → why it is here → alternative**

| Piece | Concept | Why it is here | Alternative (and when you would choose it) |
|---|---|---|---|
| Five skills installed by name from ng-agentic-skills | Adopt by installation | `install.sh` runs `npx skills add … --skill <name>`, then warns if a `SKILL.md` differs from the reviewed revision (no pinning is possible: no upstream tags). The author keeps them current, the licence travels with them, and the factory's repo stays small. Selected only where the official Angular skill is thin: architecture review, security, accessibility, Signal Store, browser verification. | Vendoring (copying the files in): you can patch them, but you now own the maintenance and must track upstream yourself — Thalhammer does exactly that, with a `skill-sources.json` recording origin, revision and hash. Worth it only for skills you change. |
| Not adopting overlapping skills | Do not duplicate | Two skills on the same topic compete for the model's attention and can disagree. Signal Forms, testing, e2e and HTTP stay with the official skill. | Install everything: more context, more contradictions, harder to say which skill shaped a change. |
| `docs/architecture-boundaries.md` | Rules loaded on demand (Steyer) | `AGENTS.md` is always in context, so it keeps only red lines; the detailed rules are read when a task touches structure. Sheriff enforces what the document says. | One long `AGENTS.md`: always loaded, so every rule costs attention on every task. |
| Pattern adopted, code not copied | Licences matter | Steyer's example repository has no licence: reading it is fine, copying it is not. The factory cites the article and writes its own template. | Copy because "it is public": public is not the same as licensed. |
| ArchUnitTS recommended, not installed | Universal vs project rules | Rules like "only stores call data-access clients" are good, but they are a project's choice. The factory recommends the active tool and lets the project declare the rule, a check and a provocation. | Ship them as defaults: the factory would start deciding how every project layers its features. |
| Detective left optional | Cost of a tool | Forensic analysis (change coupling, hotspots) is valuable in reviews of large codebases, but it runs as a server and exposes a config-writing tool. Opt-in. | Install by default: more power, more moving parts and a write tool in every project. |

**Where it is:** `scripts/install.sh` (layer-3 block), `agents/*.md` ("Skills to load"), `templates/architecture-boundaries.md`, README section "Layer 3: what was adopted and why".

**See it work:**

```bash
tests/install/verify-install.sh /tmp/factory-install   # checks the five skills and the boundaries document land in a fresh workspace
```

**Interview questions**

1. *How do you decide whether to build or adopt?* — I check who publishes it, whether it is maintained, and its licence. If it is good and maintained, I install it by name and credit it; I only build what nobody publishes — here, hierarchical micro-frontends. And I skip what overlaps with something already adopted, because two skills on one topic confuse the agent.
2. *Why keep `AGENTS.md` short?* — It is loaded on every task, so every line competes for attention. Red lines go there; detailed architecture rules live in a document the agent reads when the task touches structure, and a sensor enforces them anyway.
3. *Isn't installing third-party skills a supply-chain risk?* — Yes, the same as any dependency. I install named skills from known authors and record the revision I reviewed. The installer cannot pin a commit (the CLI clones by branch or tag and this upstream has no tags), so it compares the installed files with the reviewed ones and warns on drift. And the guardrails stay independent of them: a skill can guide the agent, but the sensors and the guard decide.
