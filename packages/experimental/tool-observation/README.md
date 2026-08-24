# @deepseek-ai/dsh-experimental-tool-observation

English | [中文](README.zh.md)

Model-facing `inspect_rgb` over `ctx.observations`. The tool registers only while `ctx.attachments` is mounted. Execution refuses unless the exact routed model declares `image` input.

## Model Experience

### inspect_rgb

#### What the model sees

A text envelope naming sensor, frame, media type, and dimensions, plus an `ImageBlock` that carries only the durable attachment reference.

#### Token effect

The text envelope and image block enter the next model request when the route accepts image input. A text-only route refuses the call instead of projecting this result.

#### KV Cache effect

A successful capture appends a tool result after the reusable prefix.

## Known Limitations and Deferred Work

- **No vision sidecar** — a text-only reasoner cannot capture RGB until a later expert tool describes the frame.
- **Experimental** — not loaded by shipped profiles.
