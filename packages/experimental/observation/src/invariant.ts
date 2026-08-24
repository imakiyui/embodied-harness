/** Package-owned invariant companion for the observation store definition. */

import type { Context } from '@deepseek-ai/cordis'
import type { InvariantFailure, InvariantInstaller } from '@deepseek-ai/dsh-invariants'
import type { Session, SessionEvent } from '@deepseek-ai/dsh-session'

const PACKAGE_NAME = '@deepseek-ai/dsh-experimental-observation'

const MEDIA_TYPES = new Set(['image/png', 'image/jpeg', 'image/webp', 'image/gif'])

/** Cordis companion plugin name. */
export const name = 'observation-invariant'
/** Invariant registry required by the companion. */
export const inject = ['invariants']

/**
 * Reject an `observation/committed` payload that cannot name a durable RGB object.
 * @param event - candidate session event.
 */
function assertCommitted(event: SessionEvent): void {
  const { sensorId, frameId, t, ref } = (event as SessionEvent<'observation/committed'>).data
  if (typeof sensorId !== 'string' || sensorId.trim().length === 0) {
    throw new Error('observation/committed sensorId must be a non-empty string')
  }
  if (typeof frameId !== 'string' || frameId.trim().length === 0) {
    throw new Error('observation/committed frameId must be a non-empty string')
  }
  if (!Number.isFinite(t)) {
    throw new Error('observation/committed t must be a finite timestamp')
  }
  if (typeof ref.attachmentId !== 'string' || ref.attachmentId.length === 0) {
    throw new Error('observation/committed ref.attachmentId must be present')
  }
  if (!MEDIA_TYPES.has(ref.mediaType)) {
    throw new Error('observation/committed ref.mediaType must be a supported raster type')
  }
  if (!Number.isSafeInteger(ref.bytes) || ref.bytes < 1) {
    throw new Error('observation/committed ref.bytes must be a positive safe integer')
  }
  if (!Number.isSafeInteger(ref.width) || ref.width < 1 || !Number.isSafeInteger(ref.height) || ref.height < 1) {
    throw new Error('observation/committed ref dimensions must be positive safe integers')
  }
}

/** Validate candidate observation events against required reference fields. */
const install: InvariantInstaller = Object.assign((ctx: Context, fail: InvariantFailure) => {
  ctx.on('internal/dispatch', (_mode, eventName, args) => {
    if (eventName !== 'session/event') return
    const [, event] = args as [Session, SessionEvent]
    if (event.type !== 'observation/committed') return
    try {
      assertCommitted(event)
    } catch (error: unknown) {
      /* v8 ignore next -- assertCommitted throws Error instances. */
      const message = error instanceof Error ? error.message : String(error)
      fail(`session event ${event.seq} violates the observation stream: ${message}`)
    }
  }, { global: true })
}, { inject: ['sessions'] })

/**
 * Register the observation invariant companion.
 * @param ctx - Cordis context carrying the invariant service.
 * @returns the installed registration's disposer after setup succeeds.
 */
export const apply = (ctx: Context): Promise<() => void> =>
  Promise.resolve(ctx.invariants.register(PACKAGE_NAME, install))
