# 05 · Hierarchical micro-frontends with Native Federation v4

_Checked against Angular 22.3, `@angular-architects/native-federation` 22.3.0, `@softarc/native-federation` 4.12.0 · December 2026_

**Piece → concept → why it is here → alternative**

| Piece | Concept | Why it is here | Alternative (and when you would choose it) |
|---|---|---|---|
| Tree of three levels split by routes | Vertical composition | Ownership follows the business: an area team owns its shell, a product team its journey; each deploys alone. Each level only adds layout and navigation, so one product per view. | Flat: one shell, all products as siblings. Simpler; choose it until areas need their own navigation, session or release cadence. Or a modular monolith, when one team owns everything. |
| One federation runtime shared through DI | Single source of shared packages | A second `initFederation()` creates a second runtime and silently duplicates "singletons" (session, language). Nested hosts inject the instance and register their remotes. | Each host initialises its own runtime: works in a demo, breaks shared state in production. |
| A manifest per host | Runtime configuration | Each host resolves the remotes it owns; URLs change per environment without rebuilding anything; no versions in URLs. | Remote URLs in build config: every move is a rebuild of the host. |
| `./routes` through one helper | Narrow, uniform contract | Remotes expose a `Routes` array only; one helper loads them and turns a failure into an error route, so every level fails soft the same way. | Exposing components: wider surface, harder to version, and each host writes its own error handling. |
| Routes and menu from the manifest | Routing ownership | Adding an area or product becomes a manifest change. Found in a spike: hard-coded first-level routes forced a root-shell redeploy to add an area. | Hard-coded routes: fine while there is one area. |
| Reconciling with Mezzalira's rule 7 | Adopt, then narrow the exception | His rule treats nesting as a smell (coupling, waterfalls, cascading failures). Depth 2 is allowed only where each of those is answered: no imports of the parent, one level per URL segment, fail-soft per level. | Ignore the rule: you inherit every problem it warns about. |

**Where it is:** `skills/hierarchical-micro-frontends/` (SKILL.md + `references/nesting.md`, `native-federation-v4.md`, `routes-from-manifest.md`), installed into `.claude/skills/`; `knowledge/angular/micro-frontends.md` is the summary.

**See it work:** [angular-lab](https://github.com/Horizon-Code/angular-lab) runs three levels with this wiring; the smoke test that proves it at runtime comes with the layer-4 sensors.

**Interview questions**

1. *When would you not use micro-frontends?* — When one team owns the product, or the areas release together. A modular monolith with enforced boundaries gives most of the benefit without runtime composition. Micro-frontends pay off when ownership and release cadence really differ by area.
2. *How do you share Angular once across nested hosts?* — Only the bootstrapped app initialises federation; nested hosts receive that instance through an injection token and register their own remotes with it. Shared packages are singletons with a declared version strategy, checked in CI and at runtime.
3. *What happens when a remote is down?* — The shared loader catches the failure and returns an error route for that area only; the host's layout and every other area keep working. Each level is tested with its remote down.
