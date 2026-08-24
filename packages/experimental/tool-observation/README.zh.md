# @deepseek-ai/dsh-experimental-tool-observation

[English](README.md) | 中文

面向模型的 `inspect_rgb`，建立在 `ctx.observations` 上。仅在挂载 `ctx.attachments` 时注册该工具。除非 exact routed model 声明 `image` 输入，否则执行会拒绝。

## Model Experience

### inspect_rgb

#### What the model sees

一段文本信封，写出传感器、帧、媒体类型与尺寸，外加只携带持久 attachment 引用的 `ImageBlock`。

#### Token effect

当路由接受图像输入时，文本信封与 image block 进入下一次模型请求。文本路由会拒绝这次调用，而不是投影该结果。

#### KV Cache effect

成功捕获会在可复用前缀之后追加一条 tool result。

## Known Limitations and Deferred Work

- **没有视觉 sidecar** — 文本 reasoner 在后续专家工具描述该帧之前无法捕获 RGB。
- **实验性** — 正式 profile 不会加载本包。
