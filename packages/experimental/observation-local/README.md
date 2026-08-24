# @deepseek-ai/dsh-experimental-observation-local

English | [中文](README.zh.md)

Local provider for `ctx.observations`. RGB rasters go through `ctx.attachments.saveImage`, then `observation/committed` is appended. `captureRgb` reads the next PNG/JPEG/WebP/GIF in `fixtureDir` (sorted filenames).

```yaml
- id: observation-local
  name: '@deepseek-ai/dsh-experimental-observation-local'
  config:
    fixtureDir: ./fixtures/rgb
    defaultSensorId: wrist-rgb
```

Missing `fixtureDir`, an empty raster directory, or an exhausted fixture list fail loud.

## Model Experience

Indirectly, through `dsh-experimental-tool-observation`, which renders the committed reference.

#### KV Cache effect

No direct invalidation; the named consumer owns any request-prefix changes.

## Known Limitations and Deferred Work

- **Fixture camera only** — live device capture is not implemented.
- **Experimental** — not loaded by shipped profiles.
