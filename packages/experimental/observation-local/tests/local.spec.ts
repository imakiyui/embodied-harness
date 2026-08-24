import { mkdir, mkdtemp, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { Context } from '@deepseek-ai/cordis'
import { AttachmentId, AttachmentStore } from '@deepseek-ai/dsh-attachment'
import type { ImageAttachmentLimits, ImageAttachmentRef, SaveImageAttachment, StoredImageAttachment } from '@deepseek-ai/dsh-attachment'
import { FrameId, ObservationError, SensorId } from '@deepseek-ai/dsh-experimental-observation'
import InvariantRegistry from '@deepseek-ai/dsh-invariants'
import SessionStore, { SessionId } from '@deepseek-ai/dsh-session'
import LocalObservationStore, { fixtureMediaType } from '../src/index.ts'
import * as LocalInvariant from '../src/invariant.ts'

const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGP4z8AAAAMBAQDJ/pLvAAAAAElFTkSuQmCC', 'base64')

const REF: ImageAttachmentRef = {
  attachmentId: AttachmentId('sha256:local'),
  mediaType: 'image/png',
  bytes: PNG.byteLength,
  width: 1,
  height: 1,
  name: 'frame.png',
}

class RecordingAttachments extends AttachmentStore {
  readonly imageLimits: ImageAttachmentLimits = {
    maxImageBytes: PNG.byteLength,
    maxImagesPerMessage: 4,
    maxMessageImageBytes: PNG.byteLength * 4,
    maxImagePixels: 4,
    maxImageDimension: 4,
    mediaTypes: ['image/png'],
  }

  order: string[] = []
  last: SaveImageAttachment | undefined

  validateImage(): Promise<void> {
    return Promise.resolve()
  }

  saveImage(input: SaveImageAttachment): Promise<ImageAttachmentRef> {
    this.order.push('save')
    this.last = input
    return Promise.resolve({
      ...REF,
      ...input.name === undefined ? {} : { name: input.name },
    })
  }

  readImage(ref: ImageAttachmentRef): Promise<StoredImageAttachment> {
    this.order.push('read')
    return Promise.resolve({ ref, data: new Uint8Array(PNG) })
  }
}

const dirs: string[] = []

afterEach(async () => {
  dirs.length = 0
})

async function fixtureDir(files: Record<string, Buffer>): Promise<string> {
  const dir = await mkdtemp(join(tmpdir(), 'dsh-obs-fix-'))
  dirs.push(dir)
  for (const [name, bytes] of Object.entries(files)) {
    await writeFile(join(dir, name), bytes)
  }
  return dir
}

async function setup(config: ConstructorParameters<typeof LocalObservationStore>[1] = {}) {
  const ctx = new Context()
  await ctx.plugin(SessionStore)
  await ctx.plugin(InvariantRegistry, { enabled: true })
  await ctx.plugin(LocalInvariant)
  const attachments = new RecordingAttachments(ctx)
  ctx.on('session/event', () => {
    attachments.order.push('event')
  })
  await ctx.plugin(LocalObservationStore, config)
  const session = ctx.sessions.create(SessionId('obs-local'))
  return { ctx, session, attachments }
}

describe('fixtureMediaType', () => {
  it('maps raster extensions and ignores others', () => {
    expect(fixtureMediaType('a.PNG')).toBe('image/png')
    expect(fixtureMediaType('a.jpg')).toBe('image/jpeg')
    expect(fixtureMediaType('a.jpeg')).toBe('image/jpeg')
    expect(fixtureMediaType('a.webp')).toBe('image/webp')
    expect(fixtureMediaType('a.gif')).toBe('image/gif')
    expect(fixtureMediaType('a.txt')).toBeUndefined()
  })
})

describe('local observation provider', () => {
  it('persists RGB before appending the session event and rereads the ref', async () => {
    const { ctx, session, attachments } = await setup()
    const committed = await ctx.observations.commitRgb(session, {
      sensorId: SensorId('wrist-rgb'),
      data: new Uint8Array(PNG),
      mediaType: 'image/png',
      name: 'wrist.png',
    })
    expect(attachments.order).toEqual(['save', 'event'])
    expect(committed.ref.attachmentId).toBe(REF.attachmentId)
    expect(JSON.stringify(session.events)).not.toContain(Buffer.from(PNG).toString('base64'))
    expect(session.events[0]).toMatchObject({ type: 'observation/committed', data: committed })
    await expect(ctx.observations.readRgb(committed.ref)).resolves.toMatchObject({ ref: committed.ref })
    expect(ctx.observations.listRgb(session)).toEqual([committed])
  })

  it('keeps one attachment reference readable from a forked session', async () => {
    const { ctx, session } = await setup()
    session.append('turn/start', { turn: 1 })
    session.append('turn/end', { turn: 1, reason: { kind: 'completed' } })
    const committed = await ctx.observations.commitRgb(session, {
      sensorId: SensorId('wrist-rgb'),
      data: new Uint8Array(PNG),
      mediaType: 'image/png',
    })

    const child = ctx.sessions.fork(session, undefined, SessionId('obs-local-child'))

    expect(ctx.observations.listRgb(child)).toEqual([committed])
    await expect(ctx.observations.readRgb(ctx.observations.listRgb(child)[0]!.ref))
      .resolves.toMatchObject({ ref: committed.ref })
  })

  it('captures sorted fixture frames and fails when they are exhausted', async () => {
    const dir = await fixtureDir({ 'b.png': PNG, 'a.png': PNG, 'notes.txt': Buffer.from('x') })
    const { ctx, session } = await setup({ fixtureDir: dir })
    expect(ctx.observations.defaultSensorId).toBe('wrist-rgb')
    const first = await ctx.observations.captureRgb(session, { sensorId: SensorId('wrist-rgb') })
    const second = await ctx.observations.captureRgb(session, { sensorId: SensorId('wrist-rgb') })
    expect(first.frameId).toBe('frame-1')
    expect(second.frameId).toBe('frame-2')
    expect(first.ref.name).toBe('a.png')
    expect(second.ref.name).toBe('b.png')
    await expect(ctx.observations.captureRgb(session, { sensorId: SensorId('wrist-rgb') }))
      .rejects.toMatchObject({ code: 'OBSERVATION_SOURCE_EXHAUSTED' })
  })

  it('defaults the sensor id when config omits it', async () => {
    const ctx = new Context()
    await ctx.plugin(SessionStore)
    new RecordingAttachments(ctx)
    const store = new LocalObservationStore(ctx, {})
    expect(store.defaultSensorId).toBe('wrist-rgb')
  })

  it('rejects an empty default sensor at load', async () => {
    const ctx = new Context()
    await ctx.plugin(SessionStore)
    new RecordingAttachments(ctx)
    await expect(ctx.plugin(LocalObservationStore, { defaultSensorId: '  ' }))
      .rejects.toBeInstanceOf(ObservationError)
  })

  it('fails loud without a fixture source or when the directory has no rasters', async () => {
    const { ctx, session } = await setup()
    await expect(ctx.observations.captureRgb(session, { sensorId: SensorId('wrist-rgb') }))
      .rejects.toBeInstanceOf(ObservationError)
    const empty = await mkdtemp(join(tmpdir(), 'dsh-obs-empty-'))
    await mkdir(empty, { recursive: true })
    const again = await setup({ fixtureDir: empty })
    await expect(again.ctx.observations.captureRgb(again.session, { sensorId: SensorId('cam') }))
      .rejects.toMatchObject({ code: 'OBSERVATION_NO_SOURCE' })
  })

  it('rejects an empty caller-supplied frame id', async () => {
    const { ctx, session } = await setup()
    await expect(ctx.observations.commitRgb(session, {
      sensorId: SensorId('cam'),
      frameId: FrameId('  '),
      data: new Uint8Array(PNG),
      mediaType: 'image/png',
    })).rejects.toMatchObject({ code: 'OBSERVATION_INVALID_FRAME' })
  })

  it('uses a supplied frame id and capturedAt', async () => {
    const { ctx, session } = await setup()
    const committed = await ctx.observations.commitRgb(session, {
      sensorId: SensorId('cam'),
      frameId: FrameId('manual-1'),
      capturedAt: 42,
      data: new Uint8Array(PNG),
      mediaType: 'image/png',
    })
    expect(committed).toMatchObject({ frameId: 'manual-1', t: 42 })
  })
})
