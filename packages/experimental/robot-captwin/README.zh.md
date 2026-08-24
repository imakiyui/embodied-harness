# @deepseek-ai/dsh-experimental-robot-captwin

[English](README.md) | 中文

`ctx.robot` 的 Captwin provider。它通过 `ctx.captwin` 转发本体感知和语义抓取请求；抓取轨迹留在 sidecar 内部。session log 仅记录 `skill/started`、可选的 `skill/contact` 和 `skill/ended`。

## Model Experience

通过 `dsh-experimental-tool-robot` 间接影响模型。

#### KV Cache effect

不直接失效；面向模型的结果由 Consumer 负责。

## Known Limitations and Deferred Work

- **仅抓取** — provider 不暴露放置、推动或导航操作。
- **实验性** — 正式 profile 不加载此包。
