# 06 · State between micro-frontends

_A proposal with defaults (December 2026), not yet validated against a set of real cases._

**Piece → concept → why it is here → alternative**

| Piece | Concept | Why it is here | Alternative (and when you would choose it) |
|---|---|---|---|
| Decision procedure (what, owner, where, when, environment, sensitive → channel + obligations + sensor) | Choose the channel by the data, not by habit | The classic bug: one flow leaves a value in `sessionStorage`, another flow that never set it reads it, stale. Each channel has one job. | A global shared store: easy to start, and every micro now depends on every other's data shape (Mezzalira's rule 4 calls it an anti-pattern). |
| Events notify, state lives elsewhere | State ≠ event | An event carries "it happened" and ids; listeners re-fetch. Late subscribers do not miss state because state never lived in the event. | Events carrying the full state: listeners keep copies that go stale; replaying buses become hidden stores. |
| URL ids + backend | Everything rebuildable | Reload, back button, deep link and two tabs all work because the screen is a function of the URL and the server. | Passing objects in navigation state: lost on reload, invisible to deep links. |
| Entry and exit contracts | One contract in, one out | URL and entry object are designed together; when the shell owns the URL, a micro asks to navigate instead of navigating. Each step checks its own preconditions. | Implicit hand-offs: work until a second way into the flow appears. |
| Single-use identifier + server re-validation | Irreversible actions | A server-side preview is referenced by an id; confirming uses it once, and the server re-checks before acting. | Client sends the full order twice: double submissions and stale prices. |
| Platform context with signals | Shared, read-only platform state | User, language, permissions — written by the shell only, read-only for micros, no domain data. Valid only with a shared runtime. | Without a shared runtime, a typed entry object instead. |

**Where it is:** `skills/hierarchical-micro-frontends/references/state-between-micro-frontends.md`; the spec template's section "Entry contract and state between micro-frontends"; the reviewer's micro-frontends checklist.

**Interview questions**

1. *Two micro-frontends need the same data. What do you do?* — First ask who owns it and when the other needs it. Business data: each fetches it from the backend. The identity of what is shown: an id in the URL. Platform values: a read-only context written only by the shell. "Something happened": a light event, and the listener re-fetches. Never a shared store.
2. *How do you avoid stale data across flows?* — No flow reads storage it did not write. Own storage is keyed by micro, flow and a flow id, so a flow without that id cannot see it. Better still, the flow state lives on the server and the URL carries its id.
3. *How would you validate this procedure?* — Against real cases told generically: for each, apply the procedure and check the channel it picks would have prevented the bug. Until then it is a proposal with defaults, and I say so.
