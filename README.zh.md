# Embodied Harness

[English](README.md) | 中文

[主页](https://yanming03.github.io/content/blogs/embodied-harness/) · [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) · [DSH 架构](docs/architecture.zh.md) · [Cordis 入门](docs/cordis-primer.zh.md) · [Embodied 能力](docs/subsystems/embodied.zh.md)

Embodied Harness 是构建在 [DeepSeek Harness（DSH）](https://github.com/deepseek-ai/deepseek-harness)之上的机器人任务实验层。DSH 是开源的插件化 agent harness。Embodied Harness 向模型提供少量语义工具，并将仿真器 API、感知实现和控制循环放在可替换的 Provider 中。

## 特性

- **语义机器人工具** — `inspect_rgb`、`locate_object`、`execute_grasp` 和 `get_proprioception` 暴露任务级操作，而不是仿真器内部接口。
- **可替换世界** — 同一套工具 schema 可以连接本地 fixture、仿真真值或实时 RoboTwin 进程。
- **引用大小的历史记录** — RGB 字节保存在 attachment 中；session event 只保留引用和语义结果，不保存 base64 载荷或控制器轨迹。
- **RoboTwin 集成** — 一个小型 Python sidecar 将 RoboTwin 的相机、位姿、本体感知和抓取操作转换为 JSON-RPC。
- **明确失败** — Provider 缺失、端点不可达或 scene 不匹配时，运行会在模型收到误导性结果前停止。

## 设计思想

面向模型的层保持稳定，由 Provider 替换物理世界：

```text
task -> semantic tools -> capability services -> provider
                                                 |-- local fixture
                                                 `-- RoboTwin sidecar -> RoboTwin
```

Agent 在观测、物体和技能粒度上推理。相机访问、`get_pose`、抓取规划和控制器频率的步骤留在 Provider 内部。Embodied Harness 通过 DSH 已有的插件服务扩展能力，不把 agent loop（智能体循环）变成机器人控制循环。

## 接入 DSH

Embodied Harness 与 DSH 共用 Cordis 运行时、插件生命周期、模型 Provider、工具注册表、attachment 存储和持久 session log。DSH 组合保留原有模型、agent、session 和 UI 插件；Embodied 插件增加 `ctx.observations`、`ctx.objectPose`、`ctx.robot`、对应的模型工具，以及所选世界的 Provider。

在已经提供工具、session 和 attachment 的 DSH 组合中，挂载以下插件即可加入实时 RoboTwin 世界：

```yaml
- id: captwin-bridge
  name: '@deepseek-ai/dsh-experimental-captwin-bridge'
  config:
    endpoint: !!js process.env.CAPTWIN_URL
    scene: !!js process.env.CAPTWIN_SCENE
    timeoutMs: 30000
- id: observation-captwin
  name: '@deepseek-ai/dsh-experimental-observation-captwin'
  config:
    defaultSensorId: wrist-rgb
- id: tool-observation
  name: '@deepseek-ai/dsh-experimental-tool-observation'
- id: object-pose-captwin
  name: '@deepseek-ai/dsh-experimental-object-pose-captwin'
- id: tool-object-pose
  name: '@deepseek-ai/dsh-experimental-tool-object-pose'
- id: robot-captwin
  name: '@deepseek-ai/dsh-experimental-robot-captwin'
- id: tool-robot
  name: '@deepseek-ai/dsh-experimental-tool-robot'
```

[`examples/headless-agent/embodied.cordis.yml`](examples/headless-agent/embodied.cordis.yml) 是完整可运行的组合。它复用 DSH 的 agent spine、DeepSeek 模型 Provider、session persistence 和 attachment Provider，再加入上述插件。[DSH 架构文档](docs/architecture.zh.md)介绍 profile 组合，[Cordis 入门](docs/cordis-primer.zh.md)介绍插件配置和生命周期。

当前仓库在源码和组合层面实现了无缝接入：无需 fork agent loop，也不需要第二套 harness。Embodied 包目前仍是私有 experimental workspace，尚未作为独立 npm 包发布，也不会被标准 DSH profile 默认加载。现阶段应直接使用本仓库及其组合文件，不能将上述包名理解为可安装进任意 DSH 发布版的外部包。

## RoboTwin 实证

同一个语义程序分别在录制 fixture、仿真 fixture 和未修改源码的 RoboTwin 上运行，三种世界产生了相同的语义 session journal；RoboTwin 运行测得杯子发生物理抬升。

![同一个语义程序运行在录制、仿真和 RoboTwin 三种世界上](docs/assets/embodied/naturality-system.png)

下面是实时 RoboTwin 相机画面：左侧为执行前，右侧为 `execute_grasp` 后物体被机器人夹持。手机被抬升 0.078302 m，第二个场景中的易拉罐被抬升 0.081782 m。这些图片证明抓取和抬升，不代表已经完成放置任务。

![RoboTwin 将手机放到支架任务的语义抓取前后画面](docs/assets/embodied/robotwin-place-phone-stand.png)

![RoboTwin 将易拉罐放入篮子任务的语义抓取前后画面](docs/assets/embodied/robotwin-place-can-basket.png)

## 安装

<a id="run-from-source"></a>

### 从源码运行

请安装 Node.js `^22.19.0` 或 `>=24.0.0`，然后克隆并构建仓库：

```sh
git clone https://github.com/Tsunami-kun/embodied_harness.git
cd embodied_harness
npm install --global pnpm@11.7.0
pnpm install
pnpm run build
```

<a id="run"></a>

## 运行

从仓库 checkout 启动继承自 DeepSeek Harness 的 Web UI：

```sh
pnpm dsh web
```

## Demo

### 无 key fixture

这个确定性 demo 无需 RoboTwin 或 API key，即可运行完整的 agent 组合：

```sh
pnpm exec vitest run --config vitest.snapshot.config.ts examples/headless-agent/tests/embodied.snapshot.ts
```

它验证语义工具序列和持久化事件，不代表真实模型轨迹。

### 实时 RoboTwin

请使用已有的 RoboTwin checkout 和对应的 Python 环境。Captwin 不是需要另行安装的仓库：在本项目中，`captwin` 是连接 Harness Provider 与 RoboTwin 的 JSON-RPC bridge 名称。

在 RoboTwin 环境中安装 sidecar 依赖：

```sh
export ROBOTWIN_ROOT=/path/to/RoboTwin
export ROBOTWIN_PYTHON=/path/to/robotwin/python
"$ROBOTWIN_PYTHON" -m pip install -r examples/robotwin-sidecar/requirements.txt
```

在一个终端中启动 sidecar：

```sh
"$ROBOTWIN_PYTHON" examples/robotwin-sidecar/server.py \
  --root "$ROBOTWIN_ROOT" \
  --scene place_empty_cup \
  --task-config captwin_native_1 \
  --seed 0 \
  --sidecar-config examples/robotwin-sidecar/place_empty_cup.yml
```

在另一个终端中运行 agent：

```sh
export CAPTWIN_URL=http://127.0.0.1:8765
export CAPTWIN_SCENE=place_empty_cup
export DEEPSEEK_API_KEY=your_key
node examples/headless-agent/embodied-run.mjs \
  "Locate and grasp the cup."
```

当前实时 Provider 支持 RGB 采集、特权物体位姿、关节本体感知和语义抓取。每个 sidecar 进程只负责一个 RoboTwin scene。

## 状态

Embodied 包处于实验阶段，DeepSeek Harness 的标准 profile 不会加载它们。当前机器人动作接口只提供抓取和本体感知。

## 上游项目

Embodied Harness 构建于 [DeepSeek Harness（DSH）](https://github.com/deepseek-ai/deepseek-harness)之上，引用本项目时也应引用 DSH。DSH 提供了这里使用的 agent 运行时、插件系统、模型集成、session 基础设施和 UI。

## 许可证

[MIT](LICENSE)。第三方许可证见 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)。
