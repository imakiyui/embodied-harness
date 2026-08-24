# @deepseek-ai/dsh-experimental-object-pose

English | [中文](README.zh.md)

Service Definition for `ctx.objectPose`. Simulator ground truth and RGB estimators implement the same `locate` contract. Missing objects fail loud.

| Package | Role |
|---|---|
| this | Service Definition |
| `@deepseek-ai/dsh-experimental-object-pose-fixture` | Provider: keyless ground-truth or estimator fixtures |
| `@deepseek-ai/dsh-experimental-tool-object-pose` | Consumer: `locate_object` |

## Model Experience

Indirectly, through `dsh-experimental-tool-object-pose`.

#### KV Cache effect

No direct invalidation; the named consumer owns any request-prefix changes.

## Known Limitations and Deferred Work

- **No live estimator** — real RGBD pose estimation is not implemented.
- **Experimental** — not loaded by shipped profiles.
