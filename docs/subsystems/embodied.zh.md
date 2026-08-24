# 具身能力

[English](embodied.md) | 中文

Embodied Harness 定义三项实验性能力：RGB 观测、物体位姿和语义机器人动作。组合把 fixture Provider 替换为 RoboTwin Provider 时，面向模型的 Consumer 保持不变。设计决策见 [Agent Note](../../.agents/notes/implemented/feature/2026-08-22-embodied-capability-seams.zh.md)。

## RGB 观测

`ctx.observations` 先通过 `ctx.attachments` 持久化图像字节，再追加 `observation/committed`。Session log 保存以下引用大小的记录：

```ts type-equiv
/** Durable RGB observation after persist-before-event commit. */
interface RgbCommitted {
  /** Sensor that produced the raster. */
  readonly sensorId: SensorId
  /** Frame identity recorded on the session event. */
  readonly frameId: FrameId
  /** Capture time in Unix epoch milliseconds. */
  readonly t: number
  /** Content-addressed attachment reference; never raw bytes. */
  readonly ref: ImageAttachmentRef
}
```

`inspect_rgb` 返回由已提交 attachment 支持的图像块。原始 PNG base64 不会进入 session event。

## 物体位姿

`ctx.objectPose` 异步解析一个具名物体。Provider 声明是否需要 RGB 观测；`locate_object` 只为需要图像的 Provider 采集帧。

```ts type-equiv
/** Structured locate result. */
interface LocatedObject {
  readonly object: string
  readonly pose: ObjectPose
  readonly source: ObjectPoseSource
}
```

Fixture Provider 提供仿真真值和图像估计器模式。RoboTwin Provider 通过 Captwin bridge 获取特权位姿。

## 语义机器人动作

`ctx.robot` 暴露抓取和关节本体感知。Provider 负责轨迹与控制器频率；模型只看到语义意图和结果。

```ts type-equiv
/** Result of one semantic grasp. */
interface GraspResult {
  readonly outcome: GraspOutcome
  readonly events: readonly SkillEvent[]
}
```

一次抓取记录 `skill/started`、可选的 `skill/contact` 和 `skill/ended` event。

## Provider

| 世界 | 观测 | 物体位姿 | 机器人动作 |
|---|---|---|---|
| Fixture | 基于 attachment 的文件 | 配置位姿或估计器 | 确定性语义动作 |
| RoboTwin | sidecar 相机 | sidecar 特权位姿 | sidecar 本体感知与抓取 |

`ctx.captwin` 在初始化时校验一个 JSON-RPC 端点和 scene。它支持 `camera.grab`、`object.locate`、`robot.proprio` 和 `robot.grasp`；网络错误、超时、RPC 错误、字段无效和 scene 不匹配都会明确失败。

## 组合

无 key 组合是 [`examples/headless-agent/embodied-sim.cordis.snapshot.yml`](../../examples/headless-agent/embodied-sim.cordis.snapshot.yml)。实时 RoboTwin 组合是 [`examples/headless-agent/embodied.cordis.yml`](../../examples/headless-agent/embodied.cordis.yml)，由 [`examples/robotwin-sidecar/server.py`](../../examples/robotwin-sidecar/server.py)提供后端。

这些包保持私有，不会由 DeepSeek Harness 标准 profile 加载。

<!-- BEGIN GENERATED cordis-surface (gen-cordis-catalog.ts) — do not edit between markers -->

<a id="cordis-surface"></a>

## Cordis API

Generated from source by `scripts/gen-cordis-catalog.ts` (verified fresh by `pnpm run verify-cordis-catalog` in doc-sync; regenerate with `pnpm run gen-cordis-catalog`) — the language sides differ only in locale-specific paired document paths. Signature blocks use a `ts cordis-catalog` fence and keep the original source JSDoc; dispatch modes are defined in the [primer](../cordis-primer.zh.md#dispatch-modes), and the framework-inherited `ctx` API lives in [cordis-api/inherited.md](../cordis-api/inherited.md).

<a id="ctxcaptwin--captwingateway"></a>

### `ctx.captwin` — `CaptwinGateway`

HTTP JSON-RPC gateway shared by the three Captwin capability providers.

```ts cordis-catalog
/**
 * Capture one encoded RGB frame.
 * @param sensorId - sidecar camera identity.
 * @param signal - optional operation cancellation.
 * @returns validated PNG payload and frame metadata.
 */
async cameraGrab(sensorId: string, signal?: AbortSignal): Promise<CaptwinRgbFrame>

/**
 * Read one privileged object pose.
 * @param object - simulator object alias.
 * @param signal - optional operation cancellation.
 * @returns a validated pose or explicit unknown result.
 */
async locateObject(object: string, signal?: AbortSignal): Promise<CaptwinLocatedObject>

/**
 * Read current joint positions.
 * @param signal - optional operation cancellation.
 * @returns a validated joint-space sample.
 */
async proprioception(signal?: AbortSignal): Promise<CaptwinProprioception>

/**
 * Run the simulator's semantic grasp.
 * @param target - simulator object alias.
 * @param signal - optional operation cancellation.
 * @returns the validated semantic outcome.
 */
async grasp(target: string, signal?: AbortSignal): Promise<CaptwinGraspResult>
```

Source: [`packages/experimental/captwin-bridge/src/index.ts`](../../packages/experimental/captwin-bridge/src/index.ts)

<a id="ctxobjectpose--objectposeresolver-abstract-seam"></a>

### `ctx.objectPose` — `ObjectPoseResolver` (abstract seam)

Object-pose resolver. One provider is mounted per composition.

```ts cordis-catalog
/**
 * Locate one named object.
 * @param request - object name and optional RGB observation.
 * @param signal - optional cancellation for provider work.
 * @returns the pose and whether it came from simulation or an estimator.
 */
abstract locate(request: LocateObjectRequest, signal?: AbortSignal): Promise<LocatedObject>
```

Source: [`packages/experimental/object-pose/src/index.ts`](../../packages/experimental/object-pose/src/index.ts)

<a id="ctxobservations--observationstore-abstract-seam"></a>

### `ctx.observations` — `ObservationStore` (abstract seam)

Immutable RGB observation store. Implementations commit attachments before session events.

```ts cordis-catalog
/**
 * Persist one RGB raster, then append `observation/committed`.
 * @param session - live session that will own the event.
 * @param input - encoded bytes and sensor metadata.
 * @returns the durable reference and event fields after the event commits.
 */
async commitRgb(session: Session, input: CommitRgbInput): Promise<RgbCommitted>

/**
 * Read the mounted RGB source and commit one frame.
 * @param session - live session that will own the event.
 * @param request - sensor to capture.
 * @returns the durable reference after persist-before-event.
 */
abstract captureRgb(session: Session, request: CaptureRgbRequest): Promise<RgbCommitted>

/**
 * Verify one previously committed RGB attachment.
 * @param ref - reference from the session log.
 * @param signal - optional cancellation.
 * @returns verified bytes and the stored reference.
 */
readRgb(ref: ImageAttachmentRef, signal?: AbortSignal): Promise<StoredImageAttachment>

/**
 * List RGB commits already recorded on one session.
 * @param session - session whose log is folded.
 * @returns committed observations in log order.
 */
listRgb(session: Session): readonly RgbCommitted[]
```

Types: [ImageAttachmentRef](attachment.zh.md) · [Session](session.zh.md) · [StoredImageAttachment](attachment.zh.md)

Source: [`packages/experimental/observation/src/index.ts`](../../packages/experimental/observation/src/index.ts)

<a id="ctxrobot--robotruntime-abstract-seam"></a>

### `ctx.robot` — `RobotRuntime` (abstract seam)

Semantic robot runtime. Implementations hide servo-rate control.

```ts cordis-catalog
/**
 * Read the current joint-space snapshot.
 * @returns proprioception at this instant.
 */
abstract proprioception(): Promise<Proprioception>

/**
 * Run one semantic grasp and append skill events after each physical phase.
 * @param session - live session that owns the skill events.
 * @param request - object or affordance to grasp.
 * @param signal - optional cancellation; abort rejects with `ROBOT_ABORTED`.
 * @returns the semantic outcome after the skill ends.
 */
abstract executeGrasp(session: Session, request: GraspRequest, signal?: AbortSignal): Promise<GraspResult>
```

Types: [Session](session.zh.md)

Source: [`packages/experimental/robot/src/index.ts`](../../packages/experimental/robot/src/index.ts)
<!-- END GENERATED cordis-surface -->
