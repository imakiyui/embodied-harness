# @deepseek-ai/dsh-experimental-object-pose

[English](README.md) | 中文

`ctx.objectPose` 的 Service Definition。仿真器真值与 RGB 估计器实现同一个 `locate` 约定。缺少物体时 fail loud。

| 包 | 角色 |
|---|---|
| 本包 | Service Definition |
| `@deepseek-ai/dsh-experimental-object-pose-fixture` | Provider：无 key 的真值或估计器 fixture |
| `@deepseek-ai/dsh-experimental-tool-object-pose` | Consumer：`locate_object` |

## Model Experience

间接地，通过 `dsh-experimental-tool-object-pose`。

#### KV Cache effect

无直接失效；由上述消费者负责任何请求前缀变化。

## Known Limitations and Deferred Work

- **没有在线估计器** — 未实现真实 RGBD 位姿估计。
- **实验性** — 正式 profile 不会加载本包。
