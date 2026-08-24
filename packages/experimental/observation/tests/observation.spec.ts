import { describe, expect, it } from 'vitest'
import { Context } from '@deepseek-ai/cordis'
import { AttachmentId, AttachmentStore } from '@deepseek-ai/dsh-attachment'
import type { ImageAttachmentLimits, ImageAttachmentRef, SaveImageAttachment, StoredImageAttachment } from '@deepseek-ai/dsh-attachment'
import InvariantRegistry, { InvariantError } from '@deepseek-ai/dsh-invariants'
import SessionStore, { SessionId } from '@deepseek-ai/dsh-session'
import ObservationStore, {
  ObservationError,
  requireSensorId,
  SensorId,
  FrameId,
} from '../src/index.ts'
import type { RgbCommitted } from '../src/index.ts'
import * as ObservationInvariant from '../src/invariant.ts'

const REF: ImageAttachmentRef = {
  attachmentId: AttachmentId('sha256:obs'),
  mediaType: 'image/png',
  bytes: 8,
  width: 1,
  height: 1,
}

const LIMITS: ImageAttachmentLimits = {
  maxImageBytes: 64,
  maxImagesPerMessage: 1,
  maxMessageImageBytes: 64,
  maxImagePixels: 4,
  maxImageDimension: 4,
  mediaTypes: ['image/png'],
}

class StubAttachments extends AttachmentStore {
  readonly imageLimits = LIMITS
  saved: SaveImageAttachment[] = []

  validateImage(): Promise<void> {
    return Promise.resolve()
  }

  saveImage(input: SaveImageAttachment): Promise<ImageAttachmentRef> {
    this.saved.push(input)
    return Promise.resolve(REF)
  }

  readImage(ref: ImageAttachmentRef): Promise<StoredImageAttachment> {
    return Promise.resolve({ ref, data: new Uint8Array([1, 2, 3]) })
  }
}

class MemoryObservations extends ObservationStore {
  override async commitRgb(): Promise<RgbCommitted> {
    return { sensorId: SensorId('cam'), frameId: FrameId('frame-1'), t: 1, ref: REF }
  }

  override async captureRgb(): Promise<RgbCommitted> {
    return { sensorId: SensorId('cam'), frameId: FrameId('frame-1'), t: 1, ref: REF }
  }

  override readRgb(ref: ImageAttachmentRef): Promise<StoredImageAttachment> {
    return Promise.resolve({ ref, data: new Uint8Array([9]) })
  }
}

function committed(overrides: Partial<RgbCommitted> = {}): RgbCommitted {
  return { sensorId: SensorId('wrist-rgb'), frameId: FrameId('frame-1'), t: 10, ref: REF, ...overrides }
}

describe('observation store definition', () => {
  it('rejects an empty sensor id and brands a trimmed one', () => {
    expect(() => requireSensorId('   ')).toThrow(ObservationError)
    expect(() => requireSensorId('   ')).toThrow(/non-empty/)
    expect(requireSensorId('  cam-1  ')).toBe('cam-1')
  })

  it('lists committed RGB events and exposes no default sensor', async () => {
    const ctx = new Context()
    await ctx.plugin(SessionStore)
    await ctx.plugin(StubAttachments)
    await ctx.plugin(MemoryObservations)
    expect(ctx.observations.defaultSensorId).toBe('wrist-rgb')
    const session = ctx.sessions.create(SessionId('obs-list'))
    expect(ctx.observations.listRgb(session)).toEqual([])
    session.append('turn/start', { turn: 1 })
    session.append('observation/committed', committed())
    expect(ctx.observations.listRgb(session)).toEqual([committed()])
  })
})

describe('observation stream invariants', () => {
  async function setup(): Promise<Context> {
    const ctx = new Context()
    await ctx.plugin(SessionStore)
    await ctx.plugin(InvariantRegistry, { enabled: true })
    await ctx.plugin(ObservationInvariant)
    return ctx
  }

  it('accepts a well-formed committed observation', async () => {
    const ctx = await setup()
    const session = ctx.sessions.create(SessionId('obs-valid'))
    session.append('turn/start', { turn: 1 })
    expect(() => session.append('observation/committed', committed())).not.toThrow()
  })

  it.each([
    ['empty sensor', { sensorId: SensorId(' ') }],
    ['empty frame', { frameId: FrameId('') }],
    ['non-finite time', { t: null as unknown as number }],
    ['missing attachment id', { ref: { ...REF, attachmentId: AttachmentId('') } }],
    ['bad media type', { ref: { ...REF, mediaType: 'image/tiff' as ImageAttachmentRef['mediaType'] } }],
    ['zero bytes', { ref: { ...REF, bytes: 0 } }],
    ['zero width', { ref: { ...REF, width: 0 } }],
  ] as const)('rejects %s before commit', async (_name, override) => {
    const ctx = await setup()
    const session = ctx.sessions.create(SessionId(`obs-bad-${_name}`))
    expect(() => session.append('observation/committed', committed(override))).toThrow(
      expect.objectContaining<Partial<InvariantError>>({
        code: 'INVARIANT',
        packageName: '@deepseek-ai/dsh-experimental-observation',
      }),
    )
    expect(session.seq).toBe(0)
  })
})
