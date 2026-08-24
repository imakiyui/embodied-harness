# @deepseek-ai/dsh-experimental-robot-mock

English | [中文](README.zh.md)

Mock `ctx.robot` provider. Hidden `internalSteps` and `stepDelayMs` do not appear in the tool schema. The session log records `skill/started`, optional `skill/contact`, and `skill/ended`. Cancellation before completion rejects with the shared `ROBOT_ABORTED` error code.

```yaml
- id: robot-mock
  name: '@deepseek-ai/dsh-experimental-robot-mock'
  config:
    joints: [0, 0, 0, 0, 0, 0]
    internalSteps: 3
    stepDelayMs: 0
    outcome: succeeded
```

## Model Experience

Indirectly, through `dsh-experimental-tool-robot`.

#### KV Cache effect

No direct invalidation; the named consumer owns any request-prefix changes.

## Known Limitations and Deferred Work

- **No physics** — outcomes are configured, not simulated from contact.
- **Experimental** — not loaded by shipped profiles.
