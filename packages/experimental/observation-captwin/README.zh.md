# @deepseek-ai/dsh-experimental-observation-captwin

[English](README.md) | 中文

`ctx.observations` 的 Captwin provider。`captureRgb` 通过 `ctx.captwin` 取得 PNG，经 `ctx.attachments` 保存后追加 `observation/committed`；图像字节不会进入 session event。

```yaml
- id: observation-captwin
  name: '@deepseek-ai/dsh-experimental-observation-captwin'
  config:
    defaultSensorId: wrist-rgb
```

sidecar 若返回其他传感器的数据，会在提交 attachment 前失败。

## Model Experience

通过 `dsh-experimental-tool-observation` 和消费 observation 的工具间接影响模型。

#### KV Cache effect

不直接失效；面向模型的结果由各 Consumer 负责。

## Known Limitations and Deferred Work

- **PNG 传输** — sidecar 必须把每一帧编码为 PNG。
- **实验性** — 正式 profile 不加载此包。
