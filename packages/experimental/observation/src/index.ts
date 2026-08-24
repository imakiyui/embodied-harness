/**
 * Service Definition for `ctx.observations`. RGB bytes persist through
 * `ctx.attachments`; the session log stores only `RgbCommitted` references.
 * @module @deepseek-ai/dsh-experimental-observation
 */

import { Context, Service } from '@deepseek-ai/cordis'
import type { ImageAttachmentRef, StoredImageAttachment } from '@deepseek-ai/dsh-attachment'
import type { Session } from '@deepseek-ai/dsh-session'
import { ObservationError } from './error.ts'
import { FrameId, SensorId } from './types.ts'
import type { CaptureRgbRequest, CommitRgbInput, RgbCommitted } from './types.ts'

export { FrameId, SensorId } from './types.ts'
export type { CaptureRgbRequest, CommitRgbInput, RgbCommitted } from './types.ts'
export { ObservationError } from './error.ts'
export type { ObservationErrorCode } from './error.ts'

declare module '@deepseek-ai/cordis' {
  interface Context {
    observations: ObservationStore
  }
}

/**
 * Require a non-empty sensor identity.
 * @param value - raw sensor name.
 * @returns the branded identity.
 */
export function requireSensorId(value: string): SensorId {
  const trimmed = value.trim()
  if (trimmed.length === 0) {
    throw new ObservationError('sensorId must be a non-empty string', 'OBSERVATION_INVALID_SENSOR')
  }
  return SensorId(trimmed)
}

/** Immutable RGB observation store. Implementations commit attachments before session events. */
export abstract class ObservationStore extends Service {
  private readonly frames = new Map<string, number>()

  constructor(ctx: Context) {
    super(ctx, 'observations')
  }

  /** Default sensor identity when a consumer omits `sensorId`. */
  get defaultSensorId(): string {
    return 'wrist-rgb'
  }

  /**
   * Persist one RGB raster, then append `observation/committed`.
   * @param session - live session that will own the event.
   * @param input - encoded bytes and sensor metadata.
   * @returns the durable reference and event fields after the event commits.
   */
  async commitRgb(session: Session, input: CommitRgbInput): Promise<RgbCommitted> {
    const sensorId = requireSensorId(input.sensorId)
    const frameId = input.frameId === undefined ? this.nextFrameId(sensorId) : this.requireFrameId(input.frameId)
    const t = input.capturedAt ?? Date.now()
    const ref = await this.ctx.attachments.saveImage({
      data: input.data,
      mediaType: input.mediaType,
      ...input.name === undefined ? {} : { name: input.name },
    })
    const committed: RgbCommitted = { sensorId, frameId, t, ref }
    session.append('observation/committed', committed)
    return committed
  }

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
  readRgb(ref: ImageAttachmentRef, signal?: AbortSignal): Promise<StoredImageAttachment> {
    return this.ctx.attachments.readImage(ref, signal)
  }

  /**
   * List RGB commits already recorded on one session.
   * @param session - session whose log is folded.
   * @returns committed observations in log order.
   */
  listRgb(session: Session): readonly RgbCommitted[] {
    return session.events.flatMap(event => event.type === 'observation/committed' ? [event.data] : [])
  }

  private nextFrameId(sensorId: string): FrameId {
    const next = (this.frames.get(sensorId) ?? 0) + 1
    this.frames.set(sensorId, next)
    return FrameId(`frame-${next}`)
  }

  private requireFrameId(value: string): FrameId {
    const trimmed = value.trim()
    if (trimmed.length === 0) {
      throw new ObservationError('frameId must be a non-empty string', 'OBSERVATION_INVALID_FRAME')
    }
    return FrameId(trimmed)
  }
}

export default ObservationStore
