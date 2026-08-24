# @deepseek-ai/dsh-experimental-observation

English | [中文](README.zh.md)

Service Definition for `ctx.observations`. RGB bytes persist through `ctx.attachments`; the session log stores only `RgbCommitted` references on `observation/committed`.

| Package | Role |
|---|---|
| this | Service Definition |
| `@deepseek-ai/dsh-experimental-observation-local` | Provider: attachments + fixture camera |
| `@deepseek-ai/dsh-experimental-observation-captwin` | Provider: Captwin camera |
| `@deepseek-ai/dsh-experimental-tool-observation` | Consumer: `inspect_rgb` |

The Service Definition implements attachment-backed `commitRgb` and verified `readRgb`; Providers implement only capture. The shared commit persists the attachment before appending the session event. `listRgb` folds already committed events. Capture is event-triggered: a frame is committed only when a consumer asks.

## Model Experience

Indirectly, through `dsh-experimental-tool-observation`, which turns committed references into `ImageBlock`s.

#### KV Cache effect

No direct invalidation; the named consumer owns any request-prefix changes.

## Known Limitations and Deferred Work

- **RGB only** — depth, point clouds, tactile, and video need their own seams.
- **Experimental** — not loaded by `dsh-base`, web, or headless.
