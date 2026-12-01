# Sandbox

A minimal Angular workspace that is **not a product**. It exists so the factory can run its own sensors and provoked violations against real code in CI.

| Path | Role |
|---|---|
| `projects/shell` | Root app (level 1). Area-agnostic. |
| `projects/alpha-shell`, `projects/beta-shell` | One app per area (level 2). |
| `projects/alpha-catalog` | A product of area alpha (level 3). |
| `libs/alpha/domain`, `libs/beta/domain` | Pure domain rules of each area. |
| `libs/alpha/testing` | Test support (a fake); only the development bootstrap may use it. |
| `projects/alpha-shell/src/dev` | Development bootstrap of `alpha-shell`. |
| `libs/shared/ui` | Shared UI, usable by every app. |

The code is deliberately tiny. What matters is the shape: several apps, an area boundary, a pure domain. `sheriff.config.ts` is the factory template with this workspace's entry points; `factory.domain.json` and `eslint.config.mjs` enforce domain purity (the factory's sensors are linked as the file dependency `@factory/sensors`); `factory.checks.json` is what the stop hook runs; `factory.provocations.json` declares the violations that CI provokes (`node ../sensors/provoke.mjs`).
