/* oxlint-disable typescript/no-unsafe-assignment -- Vitest asymmetric matchers are typed as any. */
import { describe, expect, it } from 'vitest'
import { Context } from '@deepseek-ai/cordis'
import { AttachmentId } from '@deepseek-ai/dsh-attachment'
import type { ImageAttachmentRef, StoredImageAttachment } from '@deepseek-ai/dsh-attachment'
import ObservationStore, { FrameId } from '@deepseek-ai/dsh-experimental-observation'
import type { CaptureRgbRequest, CommitRgbInput, RgbCommitted } from '@deepseek-ai/dsh-experimental-observation'
import FixtureObjectPose from '@deepseek-ai/dsh-experimental-object-pose-fixture'
import { mountAgentLoopTestDependencies } from '@deepseek-ai/dsh-agent-loop-testkit'
import InvariantRegistry from '@deepseek-ai/dsh-invariants'
import { CallId } from '@deepseek-ai/dsh-llm'
import { SessionId } from '@deepseek-ai/dsh-session'
import type { Session } from '@deepseek-ai/dsh-session'
import * as ToolObjectPose from '../src/index.ts'
import * as ToolInvariant from '../src/invariant.ts'
import { rgbFromArgs } from '../src/index.ts'

const CUP = { x: 0.2, y: 0.4, z: 0.1, qw: 1, qx: 0, qy: 0, qz: 0 }
const RGB = {
  attachmentId: 'sha256:pose',
  mediaType: 'image/png' as const,
  bytes: 8,
  width: 1,
  height: 1,
  name: 'frame.png',
}

let calls = 0

class RecordingObservations extends ObservationStore {
  captures = 0
  reads = 0

  override commitRgb(session: Session, input: CommitRgbInput): Promise<RgbCommitted> {
    const committed: RgbCommitted = {
      sensorId: input.sensorId,
      frameId: input.frameId ?? FrameId(`frame-${this.captures}`),
      t: input.capturedAt ?? 1,
      ref: { ...RGB, attachmentId: AttachmentId(RGB.attachmentId) },
    }
    session.append('observation/committed', committed)
    return Promise.resolve(committed)
  }

  override captureRgb(session: Session, request: CaptureRgbRequest): Promise<RgbCommitted> {
    this.captures += 1
    return this.commitRgb(session, {
      sensorId: request.sensorId,
      frameId: FrameId(`frame-${this.captures}`),
      data: new Uint8Array([1]),
      mediaType: 'image/png',
    })
  }

  override readRgb(ref: ImageAttachmentRef): Promise<StoredImageAttachment> {
    this.reads += 1
    return Promise.resolve({ ref, data: new Uint8Array([1]) })
  }
}

async function setup(kind: 'sim' | 'stub') {
  const ctx = new Context()
  await mountAgentLoopTestDependencies(ctx)
  await ctx.plugin(InvariantRegistry, { enabled: true })
  await ctx.plugin(ToolInvariant)
  const observations = new RecordingObservations(ctx)
  const provider = ctx.plugin(FixtureObjectPose, {
    source: kind === 'sim' ? 'sim-gt' : 'estimator',
    objects: { cup: CUP },
  })
  await provider
  await ctx.plugin(ToolObjectPose)
  const session = ctx.sessions.create(SessionId(`pose-${kind}-${++calls}`))
  return { ctx, session, observations, provider }
}

function execute(ctx: Context, args: unknown, session?: Session) {
  return ctx.tools.execute({
    callId: CallId(`pose-${++calls}`),
    name: 'locate_object',
    arguments: args,
    signal: new AbortController().signal,
    ...session === undefined ? {} : { agent: { session } as never },
  })
}

function parsed(result: Awaited<ReturnType<typeof execute>>): unknown {
  const text = result.content.flatMap(block => block.type === 'text' ? [block.text] : []).join('')
  return JSON.parse(text)
}

describe('rgbFromArgs', () => {
  it('rebuilds a branded reference or omits it', () => {
    expect(rgbFromArgs(undefined)).toBeUndefined()
    expect(rgbFromArgs(RGB)).toEqual({
      attachmentId: AttachmentId(RGB.attachmentId),
      mediaType: 'image/png',
      bytes: 8,
      width: 1,
      height: 1,
      name: 'frame.png',
    })
    expect(rgbFromArgs({ ...RGB, name: undefined })).toMatchObject({ attachmentId: RGB.attachmentId })
  })
})

describe('locate_object substitution', () => {
  it('keeps the same tool across simulator and estimator providers', async () => {
    const sim = await setup('sim')
    const stub = await setup('stub')
    expect(parsed(await execute(sim.ctx, { object: 'cup' }, sim.session))).toEqual({
      object: 'cup',
      pose: CUP,
    })
    expect(parsed(await execute(stub.ctx, { object: 'cup' }, stub.session))).toEqual({
      object: 'cup',
      pose: CUP,
    })
    expect(sim.ctx.tools.get('locate_object')?.presentCall?.({ object: 'cup' })).toMatchObject({ title: 'Locate cup' })
    expect(sim.ctx.tools.get('locate_object')?.isConcurrencySafe?.({ object: 'cup' })).toBe(true)
    expect(sim.ctx.tools.get('locate_object')?.isConcurrencySafe?.({ object: 'cup', rgb: RGB })).toBe(true)
    expect(sim.observations.captures).toBe(0)
    expect(stub.observations.captures).toBe(1)
    expect(stub.observations.reads).toBe(1)
    expect(stub.session.events.some(event => event.type === 'observation/committed')).toBe(true)
  })

  it('fails loud when the provider catalog has no object', async () => {
    const { ctx, session } = await setup('sim')
    const missing = await execute(ctx, { object: 'mug' }, session)
    expect(missing.isError).toBe(true)
    expect(missing.content[0]).toMatchObject({ text: expect.stringMatching(/sim-gt pose/) })
  })

  it('fails loud when the pose provider is missing', async () => {
    const ctx = new Context()
    await mountAgentLoopTestDependencies(ctx)
    new RecordingObservations(ctx)
    await expect(ctx.plugin(ToolObjectPose)).rejects.toThrow(/objectPose provider is not mounted/)
  })

  it('mounts ground-truth lookup without an observation provider', async () => {
    const ctx = new Context()
    await mountAgentLoopTestDependencies(ctx)
    await ctx.plugin(FixtureObjectPose, { source: 'sim-gt', objects: { cup: CUP } })
    await ctx.plugin(ToolObjectPose)
    expect(parsed(await execute(ctx, { object: 'cup' }))).toEqual({ object: 'cup', pose: CUP })
  })

  it('rejects an RGB-consuming provider without observations', async () => {
    const ctx = new Context()
    await mountAgentLoopTestDependencies(ctx)
    await ctx.plugin(FixtureObjectPose, { source: 'estimator', objects: { cup: CUP } })
    await expect(ctx.plugin(ToolObjectPose)).rejects.toThrow(/requires observations/)
  })

  it('follows pose-provider disposal and replacement', async () => {
    const mounted = await setup('sim')
    expect(mounted.ctx.tools.get('locate_object')).toBeDefined()

    await mounted.provider.dispose()
    expect(mounted.ctx.tools.get('locate_object')).toBeUndefined()

    const replacement = mounted.ctx.plugin(FixtureObjectPose, { source: 'sim-gt', objects: { cup: CUP } })
    await replacement
    expect(mounted.ctx.tools.get('locate_object')).toBeDefined()
  })

  it('requires a calling session only for RGB-consuming providers', async () => {
    const sim = await setup('sim')
    expect(parsed(await execute(sim.ctx, { object: 'cup' }))).toEqual({ object: 'cup', pose: CUP })
    const { ctx } = await setup('stub')
    const missing = await execute(ctx, { object: 'cup' })
    expect(missing.isError).toBe(true)
    expect(missing.content[0]).toMatchObject({ text: expect.stringMatching(/calling agent session/) })
    expect(parsed(await execute(ctx, { object: 'cup', rgb: RGB }))).toEqual({ object: 'cup', pose: CUP })
  })
})
