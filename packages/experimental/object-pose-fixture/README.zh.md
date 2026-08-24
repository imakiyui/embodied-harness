# @deepseek-ai/dsh-experimental-object-pose-fixture

[English](README.md) | 中文

`ctx.objectPose` 的无 key fixture Provider。必填的 `source` 选择忽略 RGB 的特权真值，或在查表前验证 RGB attachment 的估计器 fixture。

真值模式不依赖观测能力。未挂载 `ctx.observations` 时，估计器读取会失败，面向模型的 Consumer 也会在注册期间拒绝该不完整组合。

```yaml
- id: object-pose
  name: '@deepseek-ai/dsh-experimental-object-pose-fixture'
  config:
    source: sim-gt
    objects:
      cup: { x: 0.1, y: 0.2, z: 0.3, qw: 1, qx: 0, qy: 0, qz: 0 }
```

## Model Experience

间接地，通过 `dsh-experimental-tool-object-pose`。

#### KV Cache effect

无直接失效；由上述 Consumer 负责任何请求前缀变化。

## Known Limitations and Deferred Work

- **仅用于 fixture** — 位姿来自配置，而非运行中的仿真器或估计器。
- **实验性** — 正式 profile 不会加载本包。
