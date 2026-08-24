# @deepseek-ai/dsh-experimental-robot-mock

[English](README.md) | 中文

`ctx.robot` 的 mock Provider。隐藏的 `internalSteps` 与 `stepDelayMs` 不会出现在工具 schema 中。session log 记录 `skill/started`、可选的 `skill/contact`，以及 `skill/ended`。完成前取消会以共享的 `ROBOT_ABORTED` 错误码拒绝。

```yaml
- id: robot-mock
  name: '@deepseek-ai/dsh-experimental-robot-mock'
  config:
    joints: [0, 0, 0, 0, 0, 0]
    internalSteps: 3
    stepDelayMs: 0
    outcome: succeeded
```

## Model Experience

间接地，通过 `dsh-experimental-tool-robot`。

#### KV Cache effect

无直接失效；由上述消费者负责任何请求前缀变化。

## Known Limitations and Deferred Work

- **没有物理** — 结果由配置给出，不是从接触仿真得到。
- **实验性** — 正式 profile 不会加载本包。
