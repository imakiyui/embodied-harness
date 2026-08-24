# Agent Note: Embodied capability seams

Status: implemented

[English](2026-08-22-embodied-capability-seams.md) | 中文

## Problem

机器人任务需要相机观测、物体定位和物理动作，但仿真器 API 与控制频率不能成为模型工具。更换 Provider 时不得要求新的提示词或工具 schema，原始图像字节也不得进入 session log。

## Decision

实验包增加三个完整的能力 seam，并且不修改 `agent-loop`。

- **`ctx.observations`** 先通过 attachment 持久化 RGB 字节，再追加 `observation/committed`。本地和 Captwin Provider 实现采集；`inspect_rgb` 负责模型可见的图像块。
- **`ctx.objectPose`** 解析结构化物体位姿。Provider 声明是否需要 RGB，因此 `locate_object` 只在必要时采集，并且可以连接 fixture 估计或 RoboTwin 特权位姿。
- **`ctx.robot`** 暴露语义抓取和关节本体感知。Provider 负责轨迹与控制器频率的工作；共享 helper 记录 `skill/started`、可选的 `skill/contact` 和 `skill/ended`。
- **`ctx.captwin`** 校验单 scene JSON-RPC 端点，并向三个 RoboTwin Provider 提供相机、位姿、本体感知和抓取操作。Python sidecar 直接导入未修改的 RoboTwin checkout。

Fixture 组合与实时 RoboTwin 组合使用同一组面向模型的 Consumer。DeepSeek Harness 标准 profile 不会加载这些实验包。

## Alternatives considered

**把 RoboTwin 方法直接暴露给模型。** 否决，因为 `get_obs`、`get_pose`、轨迹规划和控制器时序属于实现细节，不是任务级动作。

**在 session event 中保存图像字节。** 否决，因为 replay 和 fork 需要持久引用，而不是重复的 base64 载荷。

**通过 `agent-loop` 运行伺服控制。** 否决，因为模型步骤按语义任务频率运行；物理控制留在 robot Provider 内部。

## Consequences

Session reader 识别 `observation/committed` 和 `skill/*` event。Captwin 端点不可用或报告其他 scene 时，配置会在初始化期间失败。当前动作 API 支持抓取和本体感知；增加机器人技能需要显式修改 Service Definition、Provider 和 Consumer。
