# State between micro-frontends — a decision procedure

> **Status: proposal with defaults.** Built from the sources below and the factory's design work; it has **not yet been validated against a set of real cases**. Use the defaults, and record in the spec when a case does not fit.

Micro-frontends never import each other. So how does data that several of them need travel, and stay current? Most failures come from using a channel for a job it was not made for — classically, a value left in `sessionStorage` by one flow and read, stale, by another flow that never set it.

**The core idea: an event says that something happened; it is not where state lives.**

## The procedure

**Inputs** — answer for each piece of data:

1. **What is it?** Business data, the identity of what is on screen, a platform value (user, language, permissions), a hint (where to return), or a fact that just happened.
2. **Who owns it?** Exactly one writer.
3. **Where is whoever needs it?** Same micro, same view, another view, another level, another tab.
4. **When does it need it?** At entry, continuously while visible, after a reload / back button / deep link.
5. **Environment:** is the runtime shared (one federation runtime, shared singletons)? Is there server-side state? **Who owns the URL** — the shell or the micro?
6. **Is it sensitive?** Personal, financial or security data.

**Output:** a channel, the obligations that come with it, and the sensor that checks it.

| Data | Default channel | Obligations | Sensor |
|---|---|---|---|
| Business truth (balances, records, a draft of the operation in progress) | **Backend**, fetched by the micro that needs it (`resource` / `httpResource`) | The server validates every request | E2E against the server |
| Identity of what is on screen (ids, step) | **URL**, as opaque identifiers | Never the object; no id in the URL → no data, by construction. The server authorises each request | Stale-data provocation |
| A server-side state another micro continues (e.g. a validated preview) | **Identifier in the entry contract** → backend | The server keeps the state; irreversible actions use a single-use identifier and the server re-validates before acting | Spec cases: reload, back, two tabs, expired |
| Platform values (user, language, permissions) | **Platform context**: a signals service in `libs/shared/contracts`, written only by the shell | Read-only signals for micros; no domain data; **valid only with a shared runtime** — otherwise pass it in the entry contract | Smoke test: one instance |
| Hints (where to return, where you came from) | **Entry contract** | Disposable: nothing an operation depends on | Review |
| "Something just happened" in the same view | **Typed event**, past tense, ids only | Listeners re-fetch from the backend; no replay; namespaced and versioned. The shell listens only to platform events (`shell:*`) | Shell-events lint |
| A micro asks the shell for something (toast, modal, navigation) | **Platform request** (`shell:*`) — or the **exit contract** for navigation | Imperative; only the shell handles it | Shell-events lint |
| Another tab changed something (sign-out) | `BroadcastChannel` → the shell updates the platform context | The shell owns the channel | Review |
| A micro's own progress, to survive a reload, when there is no backend draft | **Own storage**, through an owned wrapper | Key `<micro>.<flow>.<flowId>`; never read by another micro; nothing sensitive | Storage-ownership lint |

## Invariants

1. **One owner per piece of data.**
2. **One identity:** what arrives wins and replaces the whole previous value; no merging of an old copy with a new one.
3. **State ≠ event:** events notify; state lives in its owner (backend, URL, platform context).
4. **Everything can be rebuilt** from the entry (URL + entry contract) and the backend.
5. **Sensitive data never travels through channels that leave a trace** (URL, storage, logs, analytics).
6. **Every shared channel has an owner:** the URL, query parameters, storage keys, page globals.

## Corrections learned from real flows (in generic terms)

- **Store under a flow identifier instead of "clearing".** Clearing on exit is fragile (crashes, other tabs, back button); a key scoped to the flow id cannot be read by a flow that does not have that id.
- **Passing only an id is not enough** when there are two forms of identity or several mixed ways in; define the entry contract explicitly.
- **The signals-service pattern needs a shared runtime.** Without it, use a typed, reactive entry object defined in one place.
- **URL and entry object are one entry contract.** When the shell owns the URL, the micro does not navigate by itself: it **asks** to navigate through an **exit contract** (target + identifiers), and the shell decides.
- **Each step checks its own preconditions** on entry; it never assumes the previous step ran in this session.

## The entry contract in a spec

Every spec that crosses micro-frontends fills the section "Entry contract and state between micro-frontends" of the spec template: what arrives (URL segments and parameters, entry object fields, their owner), what leaves (exit contract), which channel each piece uses per the table above, and the cases — reload, back, deep link, expired identifier, two tabs, arriving without an identifier.

## Sources

Luca Mezzalira, `reviewing-mfe-boundaries` rule 4, "events, not shared state" (mfe-skills, MIT) · AWS Prescriptive Guidance, micro-frontends: managing dependencies · Manfred Steyer on sharing libraries as single instances (2022) · Florian Rappl on events not carrying current state · Angular `resource` / `httpResource` (stable in v22) · issues in `angular-architects/module-federation-plugin` on duplicated "singleton" instances after patch-version drift (2026).
