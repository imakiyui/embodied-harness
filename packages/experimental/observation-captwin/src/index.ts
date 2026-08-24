/**
 * Captwin RGB observation provider. Frames cross the bridge as PNG and commit
 * through attachments before `observation/committed`.
 * @module @deepseek-ai/dsh-experimental-observation-captwin
 */

import { Buffer } from 'node:buffer'
import { Context } from '@deepseek-ai/cordis'
import z from '@deepseek-ai/schemastery'
import type {} from '@deepseek-ai/dsh-experimental-captwin-bridge'
import {
  ObservationError,
  ObservationStore,
  requireSensorId,
} from '@deepseek-ai/dsh-experimental-observation'
import type { CaptureRgbRequest, RgbCommitted } from '@deepseek-ai/dsh-experimental-observation'
import type { Session } from '@deepseek-ai/dsh-session'

/** Captwin camera provider configuration. */
export interface Config {
  /** Sensor identity used when the consumer omits one. */
  readonly defaultSensorId?: string
}

/** Loader schema for the Captwin camera provider. */
export const Config: z<Config> = z.object({
  defaultSensorId: z.string().default('wrist-rgb'),
})

/** Attachment-backed observation store reading frames through `ctx.captwin`. */
export default class CaptwinObservationStore extends ObservationStore {
  static inject = ['attachments', 'captwin']
  static Config = Config

  private readonly sensorId: string
  override get defaultSensorId(): string {
    return this.sensorId
  }

  constructor(ctx: Context, config: Config = {}) {
    super(ctx)
    this.sensorId = requireSensorId(config.defaultSensorId ?? 'wrist-rgb')
  }

  /**
   * Fetch and commit one Captwin RGB frame.
   * @param session - live session that owns the event.
   * @param request - sensor to capture.
   * @returns the committed durable reference.
   */
  async captureRgb(session: Session, request: CaptureRgbRequest): Promise<RgbCommitted> {
    const sensorId = requireSensorId(request.sensorId)
    const frame = await this.ctx.captwin.cameraGrab(sensorId)
    if (frame.sensorId !== sensorId) {
      throw new ObservationError(`Captwin returned sensor ${JSON.stringify(frame.sensorId)} for ${JSON.stringify(sensorId)}`, 'OBSERVATION_NO_SOURCE')
    }
    return this.commitRgb(session, {
      sensorId,
      data: new Uint8Array(Buffer.from(frame.pngBase64, 'base64')),
      mediaType: 'image/png',
      name: `${sensorId}-${frame.t}.png`,
      capturedAt: frame.t,
    })
  }

}
