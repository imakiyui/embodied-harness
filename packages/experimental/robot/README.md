# @deepseek-ai/dsh-experimental-robot

English | [中文](README.zh.md)

Service Definition for `ctx.robot`. Semantic skills only: `executeGrasp` and `proprioception`. High-rate control stays inside the provider.

| Package | Role |
|---|---|
| this | Service Definition |
| `@deepseek-ai/dsh-experimental-robot-mock` | Provider |
| `@deepseek-ai/dsh-experimental-robot-captwin` | Provider |
| `@deepseek-ai/dsh-experimental-tool-robot` | Consumer: `execute_grasp`, `get_proprioception` |

Providers execute their physical operation through the Service Definition's semantic event helper, which owns the canonical `skill/started`, optional `skill/contact`, and `skill/ended` sequence.

## Model Experience

Indirectly, through `dsh-experimental-tool-robot`.

#### KV Cache effect

No direct invalidation; the named consumer owns any request-prefix changes.

## Known Limitations and Deferred Work

- **Grasp only** — other skills are not defined.
- **Experimental** — not loaded by shipped profiles.
