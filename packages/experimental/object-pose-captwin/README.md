# @deepseek-ai/dsh-experimental-object-pose-captwin

English | [中文](README.zh.md)

Privileged Captwin provider for `ctx.objectPose`. `locate` ignores RGB, returns the simulator pose with internal source `sim-gt`, and fails with `OBJECT_POSE_UNKNOWN` when the sidecar does not know the object.

## Model Experience

Indirectly, through `dsh-experimental-tool-object-pose`, which omits the provider source.

#### KV Cache effect

No direct invalidation; the Consumer owns the model-visible result.

## Known Limitations and Deferred Work

- **Privileged simulator state** — this provider is unsuitable for real-robot evaluation.
- **Experimental** — shipped profiles do not load this package.
