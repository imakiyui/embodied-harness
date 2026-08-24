# @deepseek-ai/dsh-experimental-captwin-bridge

English | [中文](README.zh.md)

JSON-RPC gateway for one separately started Captwin sidecar. The gateway verifies the configured scene during plugin initialization, then exposes camera, privileged pose, proprioception, and semantic grasp operations only to Harness providers.

```yaml
- id: captwin-bridge
  name: '@deepseek-ai/dsh-experimental-captwin-bridge'
  config:
    endpoint: !!js process.env.CAPTWIN_URL
    scene: place_empty_cup
    timeoutMs: 30000
```

The endpoint receives `system.health`, `camera.grab`, `object.locate`, `robot.proprio`, and `robot.grasp` JSON-RPC methods. An unreachable endpoint, mismatched scene, timeout, non-successful HTTP response, RPC error, or invalid response fields fail loud. Caller cancellation and request timeout remain distinguishable, and wrapped transport failures retain their original cause.

## Model Experience

Indirectly, through the observation, object-pose, and robot Consumers.

#### KV Cache effect

No direct invalidation; the Consumers own model-visible results.

## Known Limitations and Deferred Work

- **One scene per process** — changing scenes requires starting a separate sidecar and reloading the profile.
- **Experimental** — shipped profiles do not load this package.
