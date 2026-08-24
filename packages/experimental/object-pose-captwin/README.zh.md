# @deepseek-ai/dsh-experimental-object-pose-captwin

[English](README.md) | 中文

`ctx.objectPose` 的 Captwin 特权 provider。`locate` 忽略 RGB，返回内部 source 为 `sim-gt` 的仿真器位姿；sidecar 不认识对象时以 `OBJECT_POSE_UNKNOWN` 失败。

## Model Experience

通过 `dsh-experimental-tool-object-pose` 间接影响模型，该 Consumer 不暴露 provider source。

#### KV Cache effect

不直接失效；面向模型的结果由 Consumer 负责。

## Known Limitations and Deferred Work

- **特权仿真状态** — 此 provider 不适用于真机评测。
- **实验性** — 正式 profile 不加载此包。
