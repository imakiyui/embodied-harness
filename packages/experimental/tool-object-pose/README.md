# @deepseek-ai/dsh-experimental-tool-object-pose

English | [中文](README.zh.md)

Model-facing `locate_object` over `ctx.objectPose`. The same tool works with ground-truth and estimator providers. When an RGB-consuming provider receives no `rgb`, the Consumer captures and persists one frame through `ctx.observations`; ground-truth providers perform no redundant capture. The reasoner receives only structured text.

## Model Experience

### `locate_object`

#### What the model sees

The `locate_object` result contains an object name and a 7-number pose. Camera ids and RGB references remain in the observation path, while provider source remains internal to the capability. An implicit capture adds no image block to the tool result.

#### Token effect

The structured result is retained as a tool result.

#### KV Cache effect

The result appends after the reusable prefix.

## Known Limitations and Deferred Work

- **Fixture estimator** — the keyless estimator fixture verified-reads the RGB object but returns a configured pose instead of running a vision model.
- **Provider required** — Loader startup fails when no `ctx.objectPose` provider is configured; tool registration follows provider disposal and replacement.
- **Conditional RGB dependency** — ground-truth providers mount without `ctx.observations`; RGB-consuming providers require it.
- **Experimental** — not loaded by shipped profiles.
