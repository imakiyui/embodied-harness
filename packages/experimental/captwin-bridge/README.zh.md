# @deepseek-ai/dsh-experimental-captwin-bridge

[English](README.md) | 中文

面向单个独立启动 Captwin sidecar 的 JSON-RPC 网关。网关在插件初始化时核对配置场景，然后仅向 Harness provider 提供相机、特权位姿、本体感知和语义抓取操作。

```yaml
- id: captwin-bridge
  name: '@deepseek-ai/dsh-experimental-captwin-bridge'
  config:
    endpoint: !!js process.env.CAPTWIN_URL
    scene: place_empty_cup
    timeoutMs: 30000
```

endpoint 接收 `system.health`、`camera.grab`、`object.locate`、`robot.proprio` 和 `robot.grasp` JSON-RPC 方法。endpoint 不可达、场景不匹配、超时、HTTP 非成功响应、RPC 错误或响应字段无效都会明确失败。调用方取消与请求超时保持可区分，经过包装的传输失败保留原始原因。

## Model Experience

通过 observation、object-pose 和 robot Consumer 间接影响模型。

#### KV Cache effect

不直接失效；面向模型的结果由 Consumer 负责。

## Known Limitations and Deferred Work

- **每个进程一个场景** — 切换场景需要启动另一个 sidecar 并重新加载 profile。
- **实验性** — 正式 profile 不加载此包。
