import { describe, expect, it } from 'vitest'
import { Context } from '@deepseek-ai/cordis'
import { AttachmentId, AttachmentStore } from '@deepseek-ai/dsh-attachment'
import type { ImageAttachmentLimits, ImageAttachmentRef, SaveImageAttachment, StoredImageAttachment } from '@deepseek-ai/dsh-attachment'
import { ObservationError, SensorId } from '@deepseek-ai/dsh-experimental-observation'
import SessionStore, { SessionId } from '@deepseek-ai/dsh-session'
import CaptwinObservationStore from '../src/index.ts'

const PNG = new Uint8Array([1, 2, 3])
const REF: ImageAttachmentRef = {
  attachmentId: AttachmentId('captwin-frame'),
  mediaType: 'image/png',
  bytes: PNG.byteLength,
  width: 1,
  height: 1,
}

class RecordingAttachments extends AttachmentStore {
  readonly imageLimits: ImageAttachmentLimits = {
    maxImageBytes: 10,
    maxImagesPerMessage: 1,
    maxMessageImageBytes: 10,
    maxImagePixels: 1,
    maxImageDimension: 1,
    mediaTypes: ['image/png'],
  }

  saved: SaveImageAttachment | undefined

  validateImage(): Promise<void> {
    return Promise.resolve()
  }

  saveImage(input: SaveImageAttachment): Promise<ImageAttachmentRef> {
    this.saved = input
    return Promise.resolve(REF)
  }

  readImage(ref: ImageAttachmentRef): Promise<StoredImageAttachment> {
    return Promise.resolve({ ref, data: PNG })
  }
}

async function setup(returnedSensor = 'wrist-rgb') {
  const ctx = new Context()
  await ctx.plugin(SessionStore)
  const attachments = new RecordingAttachments(ctx)
  ctx.provide('captwin', {
    cameraGrab: () => Promise.resolve({
      pngBase64: Buffer.from(PNG).toString('base64'),
      width: 1,
      height: 1,
      sensorId: returnedSensor,
      t: 42,
    }),
  } as never)
  await ctx.plugin(CaptwinObservationStore, { defaultSensorId: 'wrist-rgb' })
  return { ctx, attachments, session: ctx.sessions.create(SessionId('captwin-observation')) }
}

describe('Captwin observation provider', () => {
  it('persists bridge bytes and logs only the attachment reference', async () => {
    const { ctx, attachments, session } = await setup()
    const committed = await ctx.observations.captureRgb(session, { sensorId: SensorId('wrist-rgb') })
    expect(attachments.saved).toMatchObject({ data: PNG, mediaType: 'image/png', name: 'wrist-rgb-42.png' })
    expect(committed).toEqual({ sensorId: 'wrist-rgb', frameId: 'frame-1', t: 42, ref: REF })
    expect(session.events).toEqual([expect.objectContaining({ type: 'observation/committed', data: committed })])
    expect(JSON.stringify(session.events)).not.toContain(Buffer.from(PNG).toString('base64'))
  })

  it('rejects a frame attributed to another sensor', async () => {
    const { ctx, session } = await setup('head-rgb')
    await expect(ctx.observations.captureRgb(session, { sensorId: SensorId('wrist-rgb') }))
      .rejects.toBeInstanceOf(ObservationError)
  })
})
