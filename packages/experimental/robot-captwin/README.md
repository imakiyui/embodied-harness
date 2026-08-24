# @deepseek-ai/dsh-experimental-robot-captwin

English | [中文](README.zh.md)

Captwin provider for `ctx.robot`. It forwards proprioception and semantic grasp requests through `ctx.captwin`; grasp trajectories remain inside the sidecar. The session log records `skill/started`, optional `skill/contact`, and `skill/ended` only.

## Model Experience

Indirectly, through `dsh-experimental-tool-robot`.

#### KV Cache effect

No direct invalidation; the Consumer owns the model-visible result.

## Known Limitations and Deferred Work

- **Grasp only** — the provider does not expose place, push, or navigation operations.
- **Experimental** — shipped profiles do not load this package.
