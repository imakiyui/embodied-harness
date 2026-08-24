# @deepseek-ai/dsh-experimental-observation-local

[English](README.md) | 中文

`ctx.observations` 的本地 Provider。RGB 栅格经 `ctx.attachments.saveImage`，然后追加 `observation/committed`。`captureRgb` 读取 `fixtureDir` 中下一个 PNG/JPEG/WebP/GIF（按文件名排序）。

```yaml
- id: observation-local
  name: '@deepseek-ai/dsh-experimental-observation-local'
  config:
    fixtureDir: ./fixtures/rgb
    defaultSensorId: wrist-rgb
```

缺少 `fixtureDir`、栅格目录为空、或夹具耗尽时都会 fail loud。

## Model Experience

间接地，通过 `dsh-experimental-tool-observation` 渲染已提交引用。

#### KV Cache effect

无直接失效；由上述消费者负责任何请求前缀变化。

## Known Limitations and Deferred Work

- **仅夹具相机** — 未实现真实设备采集。
- **实验性** — 正式 profile 不会加载本包。
