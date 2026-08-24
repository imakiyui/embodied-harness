# @deepseek-ai/dsh-experimental-tool-robot

[English](README.md) | 中文

面向模型的 `execute_grasp` 与 `get_proprioception`，建立在 `ctx.robot` 上。这些工具不暴露控制器频率。

## Model Experience

### execute_grasp

#### What the model sees

结构化结果（`succeeded` / `failed` / `slip`）以及语义事件列表。隐藏的控制器迭代不会出现。

#### Token effect

该结构化结果作为 tool result 保留。

#### KV Cache effect

该结果追加在可复用前缀之后。

### get_proprioception

#### What the model sees

当前关节位置与时间戳。

#### Token effect

该快照作为 tool result 保留。

#### KV Cache effect

该结果追加在可复用前缀之后。

## Known Limitations and Deferred Work

- **仅抓取** — 没有 place、push 或 walk 工具。
- **实验性** — 正式 profile 不会加载本包。
