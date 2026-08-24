# @deepseek-ai/dsh-experimental-robot

[English](README.md) | 中文

`ctx.robot` 的 Service Definition。只提供语义技能：`executeGrasp` 与 `proprioception`。高频控制留在 Provider 内部。

| 包 | 角色 |
|---|---|
| 本包 | Service Definition |
| `@deepseek-ai/dsh-experimental-robot-mock` | Provider |
| `@deepseek-ai/dsh-experimental-robot-captwin` | Provider |
| `@deepseek-ai/dsh-experimental-tool-robot` | Consumer：`execute_grasp`、`get_proprioception` |

Provider 通过 Service Definition 的语义事件 helper 执行物理操作；该 helper 统一负责 `skill/started`、可选的 `skill/contact` 与 `skill/ended` 序列。

## Model Experience

间接地，通过 `dsh-experimental-tool-robot`。

#### KV Cache effect

无直接失效；由上述消费者负责任何请求前缀变化。

## Known Limitations and Deferred Work

- **仅抓取** — 未定义其他技能。
- **实验性** — 正式 profile 不会加载本包。
