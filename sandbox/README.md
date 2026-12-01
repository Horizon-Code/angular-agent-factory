# Sandbox

A minimal Angular workspace that is **not a product**. It exists so the factory can run its own sensors and provoked violations against real code in CI.

| Path | Role |
|---|---|
| `projects/shell` | Root app (level 1). Area-agnostic. |
| `projects/alpha-app`, `projects/beta-app` | One app per area (level 2). |
| `libs/alpha/domain`, `libs/beta/domain` | Pure domain rules of each area. |
| `libs/shared/ui` | Shared UI, usable by every app. |

The code is deliberately tiny. What matters is the shape: several apps, an area boundary, a pure domain. Later phases add Sheriff, the domain-purity lint and the stop hook on top of it.
