# @deepseek-ai/dsh-experimental-tool-object-pose

[English](README.md) | 中文

面向模型的 `locate_object`，建立在 `ctx.objectPose` 上。同一工具可用于真值与估计器 Provider。需要 RGB 的 Provider 未收到 `rgb` 时，Consumer 才通过 `ctx.observations` 采集并持久化一帧；真值 Provider 不进行冗余采集。reasoner 只接收结构化文本。

## Model Experience

### `locate_object`

#### What the model sees

`locate_object` 结果包含物体名与 7 个数的位姿。相机 id 与 RGB 引用留在观测路径中，Provider 来源也只保留在能力内部。隐式采集不会向工具结果添加图像块。

#### Token effect

该结构化结果作为 tool result 保留。

#### KV Cache effect

该结果追加在可复用前缀之后。

## Known Limitations and Deferred Work

- **fixture 估计器** — 无 key 的估计器 fixture 会 verified-read RGB 对象，但返回配置的位姿，而不运行视觉模型。
- **必须提供 Provider** — 未配置 `ctx.objectPose` Provider 时 Loader 启动失败；工具注册跟随 Provider 的释放与替换生命周期。
- **条件式 RGB 依赖** — 真值 Provider 无需 `ctx.observations` 即可挂载；需要 RGB 的 Provider 则必须提供它。
- **实验性** — 正式 profile 不会加载本包。
