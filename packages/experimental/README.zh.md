# experimental/：私有实验性包

[English](README.md) | 中文

本组包含使用仓库真实运行时、但不进入正式发布的原型与内部专用 Cordis 插件。组内包均为私有包，不承诺稳定性或支持，但仍须满足与发布包相同的工程、安全、文档、生命周期、测试和快照要求。

| 包 | 职责 | ctx key |
|---|---|---|
| `agent-team/` | 隐式 root Agent Teams roster、持久 peer mailbox、共享任务 DAG 与运行时协调 | `ctx.agentTeams` |
| `tool-agent-team/` | 按 Agent 作用域提供的 Agent Teams 模型工具与协作指引 | — |
| `captwin-bridge/` | 面向单个 Captwin sidecar 的校验型 JSON-RPC 网关 | `ctx.captwin` |
| `observation/` | RGB 观测存储 seam | `ctx.observations` |
| `observation-local/` | 基于 attachment 的观测 Provider 与夹具相机 | `ctx.observations` |
| `observation-captwin/` | Captwin RGB 观测 Provider | `ctx.observations` |
| `tool-observation/` | 面向模型的 `inspect_rgb` | — |
| `robot/` | 语义机器人技能 seam | `ctx.robot` |
| `robot-mock/` | 带隐藏控制步的 mock 机器人 | `ctx.robot` |
| `robot-captwin/` | Captwin 语义机器人 Provider | `ctx.robot` |
| `tool-robot/` | 面向模型的 `execute_grasp` 与 `get_proprioception` | — |
| `object-pose/` | 物体位姿替换 seam | `ctx.objectPose` |
| `object-pose-fixture/` | 无 key 的真值与 RGB 估计器 fixture Provider | `ctx.objectPose` |
| `object-pose-captwin/` | Captwin 特权位姿 Provider | `ctx.objectPose` |
| `tool-object-pose/` | 面向模型的 `locate_object` | — |

[子树规则](AGENTS.md)规定依赖隔离、发布排除与 promotion。
