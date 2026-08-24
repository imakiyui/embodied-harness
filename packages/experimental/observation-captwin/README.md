# @deepseek-ai/dsh-experimental-observation-captwin

English | [中文](README.zh.md)

Captwin provider for `ctx.observations`. `captureRgb` fetches a PNG through `ctx.captwin`, saves it through `ctx.attachments`, then appends `observation/committed`; image bytes never enter the session event.

```yaml
- id: observation-captwin
  name: '@deepseek-ai/dsh-experimental-observation-captwin'
  config:
    defaultSensorId: wrist-rgb
```

A sidecar response for another sensor fails before attachment commit.

## Model Experience

Indirectly, through `dsh-experimental-tool-observation` and observation-consuming tools.

#### KV Cache effect

No direct invalidation; each Consumer owns its model-visible result.

## Known Limitations and Deferred Work

- **PNG transport** — the sidecar must encode every frame as PNG.
- **Experimental** — shipped profiles do not load this package.
