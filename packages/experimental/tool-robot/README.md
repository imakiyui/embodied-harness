# @deepseek-ai/dsh-experimental-tool-robot

English | [中文](README.zh.md)

Model-facing `execute_grasp` and `get_proprioception` over `ctx.robot`. The tools do not expose controller frequency.

## Model Experience

### execute_grasp

#### What the model sees

A structured outcome (`succeeded` / `failed` / `slip`) and the semantic event list. Hidden controller iterations are omitted.

#### Token effect

The structured result is retained as a tool result.

#### KV Cache effect

The result appends after the reusable prefix.

### get_proprioception

#### What the model sees

Current joint positions and a timestamp.

#### Token effect

The snapshot is retained as a tool result.

#### KV Cache effect

The result appends after the reusable prefix.

## Known Limitations and Deferred Work

- **Grasp only** — no place, push, or walk tools.
- **Experimental** — not loaded by shipped profiles.
