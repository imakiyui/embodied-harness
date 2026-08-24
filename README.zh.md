# Embodied Harness

[English](README.md) | 中文

[主页](https://yanming03.github.io/content/blogs/embodied-harness/) · [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) · [架构](docs/architecture.zh.md) · [Embodied API](docs/subsystems/embodied.zh.md) · [Cordis 入门](docs/cordis-primer.zh.md)

Embodied Harness 在 DeepSeek Harness（DSH）上增加语义 RGB 观察、物体定位、本体感知和机器人动作。模型调用四个稳定工具，可替换的 Cordis Provider 将同一个 agent 组合连接到 fixture 或实时 RoboTwin 进程。

![Embodied Harness 感知、认知与动作 teaser](docs/assets/embodied/embodied-teaser.png)

*Teaser：语义工具在 RoboTwin 中连接视觉观察、物体定位和抓取执行。这次录制运行证明抓取与抬升，不代表已经完成 `place_phone_stand` 任务。*

## 为什么需要 Embodied Harness

- **语义工具** — `inspect_rgb`、`locate_object`、`execute_grasp` 和 `get_proprioception` 表达任务意图，不暴露仿真器句柄或控制器步骤。
- **可替换世界** — 同一组模型可见操作可以连接录制文件、仿真真值或实时 RoboTwin 进程。
- **引用大小的 session** — RGB 字节保存在 attachment 中；持久事件只保留图片引用、语义输入和技能结果，不写入 base64 载荷或伺服轨迹。
- **明确失败** — Provider 缺失、sidecar 不可达、字段无效或 scene 不匹配时，运行会在模型收到误导结果前停止。

## 工作原理

![Embodied Harness 语义层与环境插件层](docs/assets/embodied/embodied-system.png)

*系统图：任务语义与环境实现分别通过插件组合。当前服务名是 `ctx.observations`、`ctx.objectPose` 和 `ctx.robot`；图中的 `ctx.objectInformation` 与 `ctx.robotAction` 是概念名称。*

模型只看到语义工具。Consumer 调用观察、物体位姿和机器人 capability service，组合文件选择 fixture 或 RoboTwin Provider，不改变模型请求和 DSH agent loop。RoboTwin 相机访问、`get_pose`、抓取规划和控制器频率步骤全部留在 Provider 内部。

## 构建于 DeepSeek Harness

Embodied Harness 是 [DeepSeek Harness（DSH）](https://github.com/deepseek-ai/deepseek-harness)的仓库内扩展，不是另一套 agent runtime。

| DSH 提供 | Embodied Harness 增加 |
|---|---|
| Cordis 插件生命周期与组合 | 观察、物体位姿和机器人 capability |
| 模型适配器与 agent loop | `inspect_rgb`、`locate_object`、`execute_grasp` 和 `get_proprioception` |
| 工具注册表、attachment 和持久 session | fixture 与 Captwin/RoboTwin Provider |
| CLI 与 UI 集成点 | attachment-backed RGB 与语义技能事件 |

当前仓库在源码和组合层面实现了无缝接入：无需 fork agent loop，也不需要第二套 harness。Embodied 包仍是私有 experimental workspace，尚未作为独立 npm 包发布，也不会被标准 DSH profile 默认加载。

在当前 checkout 中扩展 DSH 组合：

1. 保留已有的 DSH 模型、agent、session、attachment 和 UI 插件。
2. 挂载 [`examples/headless-agent/embodied.cordis.yml`](examples/headless-agent/embodied.cordis.yml) 中的 Embodied Provider 与 Consumer。
3. 设置 `CAPTWIN_URL` 和 `CAPTWIN_SCENE`，通过 [`examples/headless-agent/embodied-run.mjs`](examples/headless-agent/embodied-run.mjs) 启动。

[DSH 架构文档](docs/architecture.zh.md)介绍 profile 组合，[Embodied API 参考](docs/subsystems/embodied.zh.md)记录 capability service 和事件。

<a id="run"></a>

## 快速开始

<a id="run-from-source"></a>

### 安装

安装 Node.js `^22.19.0` 或 `>=24.0.0`，然后构建 workspace：

```sh
git clone https://github.com/imakiyui/embodied-harness.git
cd embodied-harness
npm install --global pnpm@11.7.0
pnpm install
pnpm run build
```

### 无 key replay

下面的确定性 fixture 无需 RoboTwin 或 API key，即可运行组装后的 Embodied 组合：

```sh
pnpm exec vitest run --config vitest.snapshot.config.ts examples/headless-agent/tests/embodied.snapshot.ts
```

它验证语义工具顺序和持久化事件，不代表真实模型轨迹。

### 实时 RoboTwin

请使用已有的 RoboTwin checkout 和对应的 Python 环境。Captwin 是本仓库中的 JSON-RPC bridge 名称，不是需要另行安装的包或仿真器。

```sh
export ROBOTWIN_ROOT=/path/to/RoboTwin
export ROBOTWIN_PYTHON=/path/to/robotwin/python
"$ROBOTWIN_PYTHON" -m pip install -r examples/robotwin-sidecar/requirements.txt
```

为一个 scene 启动一个 sidecar：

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

实时 Provider 当前支持 RGB 采集、特权物体位姿、关节本体感知和语义抓取。每个 sidecar 进程只负责一个 RoboTwin scene。

## 实验证据

冻结的无 key 工具调用 tape 在录制 fixture、仿真真值和实时 RoboTwin 之间保持了模型可见的任务、persona、工具 schema、语义工具顺序和规范化 journal。这个实验验证 Provider 替换，不衡量真实模型策略性能。

![录制、仿真与实时 RoboTwin 世界运行同一个语义程序](docs/assets/embodied/naturality-system.png)

实时运行还记录了仿真器 actor 位姿和固定相机变化。杯子抬升 `0.075586 m`，第二个场景中的易拉罐抬升 `0.081776 m`；两者都超过 `0.04 m` 抬升阈值，并记录了 `skill/ended: succeeded`。

![实时 RoboTwin 杯子语义抓取前后画面](docs/assets/embodied/robotwin-cup-live.png)

![实时 RoboTwin 易拉罐语义抓取前后画面](docs/assets/embodied/robotwin-can-live.png)

这些结果证明抓取与抬升，不代表已经完成 RoboTwin scene 名称所描述的放置任务。

## 范围与限制

- 当前动作只提供语义抓取和关节本体感知；尚未实现放置、释放、导航和通用操作。
- 实时物体定位使用 RoboTwin 特权位姿，不是学习得到的视觉估计器。
- Experimental 包是源码 workspace，不是可独立安装的 DSH 包。
- 无 key naturality 对比使用确定性 tape，不是真实模型 trace。
- 随仓库提供的实时 sidecar mapping 只覆盖文档中的 `place_empty_cup` scene；其他 scene 需要显式 mapping。

## 文档与引用

- [Embodied capability 与 Cordis API](docs/subsystems/embodied.zh.md)
- [Experimental 包索引](packages/experimental/README.zh.md)
- [DeepSeek Harness 架构](docs/architecture.zh.md)
- [RoboTwin sidecar 实现](examples/robotwin-sidecar/server.py)

Embodied Harness 构建于 [DeepSeek Harness（DSH）](https://github.com/deepseek-ai/deepseek-harness)之上。论文与衍生项目引用 Embodied Harness 时，也应引用并链接 DSH。

## 许可证

[MIT](LICENSE)。第三方许可证见 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)。
