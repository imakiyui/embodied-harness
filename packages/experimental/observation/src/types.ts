/** Observation-store identities and RGB commit vocabulary. */

import type { Branded } from '@deepseek-ai/dsh-brand'
import type { ImageAttachmentRef, ImageMediaType } from '@deepseek-ai/dsh-attachment'

/** Mounted camera or other RGB sensor identity. */
export type SensorId = Branded<'SensorId'>

/**
 * Brand a sensor identity.
 * @param value - non-empty sensor name.
 * @returns the branded sensor identity.
 */
export function SensorId(value: string): SensorId {
  return value as SensorId
}

/** One committed RGB frame identity, unique per sensor stream. */
export type FrameId = Branded<'FrameId'>

/**
 * Brand a frame identity.
 * @param value - non-empty frame name.
 * @returns the branded frame identity.
 */
export function FrameId(value: string): FrameId {
  return value as FrameId
}

/** Encoded RGB bytes ready for durable commit. */
export interface CommitRgbInput {
  /** Sensor that produced the raster. */
  readonly sensorId: SensorId
  /** Caller-assigned frame identity; the store allocates one when omitted. */
  readonly frameId?: FrameId
  /** Encoded raster bytes. */
  readonly data: Uint8Array
  /** Declared media type, verified by the attachment store. */
  readonly mediaType: ImageMediaType
  /** Optional display name; never a filesystem path. */
  readonly name?: string
  /** Capture time in Unix epoch milliseconds; the store stamps `Date.now()` when omitted. */
  readonly capturedAt?: number
}

/** Request that the mounted RGB source capture and commit one frame. */
export interface CaptureRgbRequest {
  /** Sensor to read. */
  readonly sensorId: SensorId
}

/** Durable RGB observation after persist-before-event commit. */
export interface RgbCommitted {
  /** Sensor that produced the raster. */
  readonly sensorId: SensorId
  /** Frame identity recorded on the session event. */
  readonly frameId: FrameId
  /** Capture time in Unix epoch milliseconds. */
  readonly t: number
  /** Content-addressed attachment reference; never raw bytes. */
  readonly ref: ImageAttachmentRef
}

declare module '@deepseek-ai/dsh-session/types' {
  interface SessionEventMap {
    /**
     * One RGB frame after its attachment object is durable. Readers reconstruct
     * pixels from `ref`, never from this payload.
     */
    'observation/committed': RgbCommitted
  }
}
