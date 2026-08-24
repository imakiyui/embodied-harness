# @deepseek-ai/dsh-experimental-observation

[English](README.md) | 中文

`ctx.observations` 的 Service Definition。RGB 字节经 `ctx.attachments` 持久化；session log 只在 `observation/committed` 上保存 `RgbCommitted` 引用。

| 包 | 角色 |
|---|---|
| 本包 | Service Definition |
| `@deepseek-ai/dsh-experimental-observation-local` | Provider：attachments + 夹具相机 |
| `@deepseek-ai/dsh-experimental-observation-captwin` | Provider：Captwin 相机 |
| `@deepseek-ai/dsh-experimental-tool-observation` | Consumer：`inspect_rgb` |

Service Definition 实现基于 attachment 的 `commitRgb` 和 verified `readRgb`；Provider 只实现采集。共享提交逻辑先持久化 attachment，再追加 session event。`listRgb` 折叠已提交事件。捕获是事件触发的：只有消费者请求时才提交一帧。

## Model Experience

间接地，通过 `dsh-experimental-tool-observation` 把已提交引用变成 `ImageBlock`。

#### KV Cache effect

无直接失效；由上述消费者负责任何请求前缀变化。

## Known Limitations and Deferred Work

- **仅 RGB** — 深度、点云、触觉与视频需要各自的 seam。
- **实验性** — `dsh-base`、web、headless 不会加载本包。
