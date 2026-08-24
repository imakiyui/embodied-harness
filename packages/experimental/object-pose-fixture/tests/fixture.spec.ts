import { describe, expect, it } from 'vitest'
import { Context } from '@deepseek-ai/cordis'
import { AttachmentId } from '@deepseek-ai/dsh-attachment'
import type { ImageAttachmentRef, StoredImageAttachment } from '@deepseek-ai/dsh-attachment'
import { ObjectPoseError } from '@deepseek-ai/dsh-experimental-object-pose'
import ObservationStore from '@deepseek-ai/dsh-experimental-observation'
import type { CaptureRgbRequest, RgbCommitted } from '@deepseek-ai/dsh-experimental-observation'
import InvariantRegistry from '@deepseek-ai/dsh-invariants'
import type { Session } from '@deepseek-ai/dsh-session'
import FixtureObjectPose from '../src/index.ts'
import * as FixtureInvariant from '../src/invariant.ts'

const CUP = { x: 0.1, y: 0.2, z: 0.3, qw: 1, qx: 0, qy: 0, qz: 0 }
const RGB = {
  attachmentId: AttachmentId('sha256:rgb'),
  mediaType: 'image/png' as const,
  bytes: 8,
  width: 1,
  height: 1,
}

class RecordingObservations extends ObservationStore {
  reads = 0

  captureRgb(_session: Session, _request: CaptureRgbRequest): Promise<RgbCommitted> {
    throw new Error('fixture provider tests never capture')
  }

  override readRgb(ref: ImageAttachmentRef): Promise<StoredImageAttachment> {
    this.reads += 1
    return Promise.resolve({ ref, data: new Uint8Array([1]) })
  }
}

describe('fixture object pose', () => {
  it('returns ground truth without RGB', async () => {
    const ctx = new Context()
    await ctx.plugin(InvariantRegistry, { enabled: true })
    await ctx.plugin(FixtureInvariant)
    await ctx.plugin(FixtureObjectPose, { source: 'sim-gt', objects: { cup: CUP } })
    expect(ctx.objectPose.requiresRgb).toBe(false)
    await expect(ctx.objectPose.locate({ object: 'cup' })).resolves.toEqual({
      object: 'cup', pose: CUP, source: 'sim-gt',
    })
  })

  it('verifies RGB before returning an estimator pose', async () => {
    const ctx = new Context()
    const observations = new RecordingObservations(ctx)
    await ctx.plugin(FixtureObjectPose, { source: 'estimator', objects: { cup: CUP } })
    expect(ctx.objectPose.requiresRgb).toBe(true)
    await expect(ctx.objectPose.locate({ object: 'cup' })).rejects.toThrow(/RGB observation/)
    await expect(ctx.objectPose.locate({ object: 'cup', rgb: RGB })).resolves.toEqual({
      object: 'cup', pose: CUP, source: 'estimator',
    })
    expect(observations.reads).toBe(1)
  })

  it('requires observations only for estimator fixtures', async () => {
    const ctx = new Context()
    await ctx.plugin(FixtureObjectPose, {
      source: 'estimator',
      objects: { cup: CUP },
    })
    await expect(ctx.objectPose.locate({ object: 'cup', rgb: RGB }))
      .rejects.toThrow(/requires an observations provider/)
  })

  it('fails loud on an unknown object or invalid catalog name', async () => {
    const ctx = new Context()
    new RecordingObservations(ctx)
    const store = new FixtureObjectPose(ctx, { source: 'sim-gt' })
    await expect(store.locate({ object: 'cup' })).rejects.toBeInstanceOf(ObjectPoseError)
    const invalid = new Context()
    new RecordingObservations(invalid)
    await expect(invalid.plugin(FixtureObjectPose, {
      source: 'sim-gt',
      objects: { ' ': CUP },
    })).rejects.toBeInstanceOf(ObjectPoseError)
  })
})
