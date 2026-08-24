# @deepseek-ai/dsh-experimental-object-pose-fixture

English | [中文](README.zh.md)

Keyless fixture provider for `ctx.objectPose`. Required `source` selects privileged ground truth, which ignores RGB, or an estimator fixture, which verifies the supplied RGB attachment before lookup.

Ground-truth mode has no observation dependency. Estimator reads fail when `ctx.observations` is absent, and the model-facing Consumer rejects that incomplete composition during registration.

```yaml
- id: object-pose
  name: '@deepseek-ai/dsh-experimental-object-pose-fixture'
  config:
    source: sim-gt
    objects:
      cup: { x: 0.1, y: 0.2, z: 0.3, qw: 1, qx: 0, qy: 0, qz: 0 }
```

## Model Experience

Indirectly, through `dsh-experimental-tool-object-pose`.

#### KV Cache effect

No direct invalidation; the named consumer owns any request-prefix changes.

## Known Limitations and Deferred Work

- **Fixtures only** — poses come from configuration, not a running simulator or estimator.
- **Experimental** — not loaded by shipped profiles.
