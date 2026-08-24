# Embodied capabilities

English | [中文](embodied.zh.md)

Embodied Harness defines three experimental capabilities: RGB observation, object pose, and semantic robot action. Model-facing Consumers remain unchanged when a composition replaces fixture providers with the RoboTwin providers. The [Agent Note](../../.agents/notes/implemented/feature/2026-08-22-embodied-capability-seams.md) records the design decision.

## RGB observation

`ctx.observations` persists image bytes through `ctx.attachments` before appending `observation/committed`. The session log stores this reference-sized record:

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

`inspect_rgb` returns an image block backed by the committed attachment. Raw PNG base64 never enters the session event.

## Object pose

`ctx.objectPose` resolves one named object asynchronously. Providers declare whether they require an RGB observation; `locate_object` captures a frame only for providers that need one.

```ts type-equiv
/** Structured locate result. */
interface LocatedObject {
  readonly object: string
  readonly pose: ObjectPose
  readonly source: ObjectPoseSource
}
```

The fixture provider offers privileged simulation and image-estimator modes. The RoboTwin provider obtains privileged pose through the Captwin bridge.

## Semantic robot action

`ctx.robot` exposes grasp and joint proprioception. Providers own trajectories and controller frequency; the model sees semantic intent and outcome.

```ts type-equiv
/** Result of one semantic grasp. */
interface GraspResult {
  readonly outcome: GraspOutcome
  readonly events: readonly SkillEvent[]
}
```

A grasp records `skill/started`, optional `skill/contact`, and `skill/ended` events.

## Providers

| World | Observation | Object pose | Robot action |
|---|---|---|---|
| Fixture | attachment-backed files | configured pose or estimator | deterministic semantic action |
| RoboTwin | sidecar camera | sidecar privileged pose | sidecar proprioception and grasp |

`ctx.captwin` validates one JSON-RPC endpoint and scene during initialization. It supports `camera.grab`, `object.locate`, `robot.proprio`, and `robot.grasp`; network errors, timeouts, RPC errors, invalid fields, and scene mismatches fail explicitly.

## Composition

The keyless composition is [`examples/headless-agent/embodied-sim.cordis.snapshot.yml`](../../examples/headless-agent/embodied-sim.cordis.snapshot.yml). The live RoboTwin composition is [`examples/headless-agent/embodied.cordis.yml`](../../examples/headless-agent/embodied.cordis.yml), backed by [`examples/robotwin-sidecar/server.py`](../../examples/robotwin-sidecar/server.py).

These packages remain private and are not loaded by standard DeepSeek Harness profiles.

<!-- BEGIN GENERATED cordis-surface (gen-cordis-catalog.ts) — do not edit between markers -->

<a id="cordis-surface"></a>

## Cordis API

Generated from source by `scripts/gen-cordis-catalog.ts` (verified fresh by `pnpm run verify-cordis-catalog` in doc-sync; regenerate with `pnpm run gen-cordis-catalog`) — the language sides differ only in locale-specific paired document paths. Signature blocks use a `ts cordis-catalog` fence and keep the original source JSDoc; dispatch modes are defined in the [primer](../cordis-primer.md#dispatch-modes), and the framework-inherited `ctx` API lives in [cordis-api/inherited.md](../cordis-api/inherited.md).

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

Types: [ImageAttachmentRef](attachment.md) · [Session](session.md) · [StoredImageAttachment](attachment.md)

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

Types: [Session](session.md)

Source: [`packages/experimental/robot/src/index.ts`](../../packages/experimental/robot/src/index.ts)
<!-- END GENERATED cordis-surface -->
