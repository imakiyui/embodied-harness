/* oxlint-disable typescript/no-unsafe-assignment -- Vitest asymmetric matchers are typed as any. */
import { mkdtemp, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { Context } from '@deepseek-ai/cordis'
import AgentLoop from '@deepseek-ai/dsh-agent-loop'
import { mountAgentLoopTestDependencies } from '@deepseek-ai/dsh-agent-loop-testkit'
import { AttachmentId, AttachmentStore } from '@deepseek-ai/dsh-attachment'
import type { ImageAttachmentLimits, ImageAttachmentRef, SaveImageAttachment, StoredImageAttachment } from '@deepseek-ai/dsh-attachment'
import ObservationStore from '@deepseek-ai/dsh-experimental-observation'
import type { CaptureRgbRequest, CommitRgbInput, RgbCommitted } from '@deepseek-ai/dsh-experimental-observation'
import LocalObservationStore from '@deepseek-ai/dsh-experimental-observation-local'
import { LlmAdapter } from '@deepseek-ai/dsh-llm'
import type { GenerateOptions, LlmModelInfo, LlmResolvedModelInfo, StreamChunk } from '@deepseek-ai/dsh-llm'
import { CallId } from '@deepseek-ai/dsh-llm'
import InvariantRegistry from '@deepseek-ai/dsh-invariants'
import { SessionId } from '@deepseek-ai/dsh-session'
import * as ToolObservation from '../src/index.ts'
import * as ToolInvariant from '../src/invariant.ts'
import { imageRefFromValue, inspectRgbContent, inspectRgbValue } from '../src/index.ts'

const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGP4z8AAAAMBAQDJ/pLvAAAAAElFTkSuQmCC', 'base64')
const REF: ImageAttachmentRef = {
  attachmentId: AttachmentId('sha256:tool-obs'),
  mediaType: 'image/png',
  bytes: 8,
  width: 1,
  height: 1,
  name: 'a.png',
}

class CatalogAdapter extends LlmAdapter {
  constructor(private readonly models: LlmModelInfo[]) {
    super()
  }

  override listModels(): Promise<readonly LlmModelInfo[]> {
    return Promise.resolve(this.models)
  }

  override resolveModel(provider: string, model: string): Promise<LlmResolvedModelInfo> {
    const resolved = this.models.find(candidate => candidate.id === model)
    return Promise.resolve({
      provider,
      id: model,
      name: resolved?.name ?? model,
      ...resolved?.inputModalities === undefined ? {} : { inputModalities: [...resolved.inputModalities] },
    })
  }

  override stream(_options: GenerateOptions): AsyncIterable<StreamChunk> {
    throw new Error('inspect_rgb tests never stream')
  }
}

class RecordingAttachments extends AttachmentStore {
  readonly imageLimits: ImageAttachmentLimits = {
    maxImageBytes: 64,
    maxImagesPerMessage: 4,
    maxMessageImageBytes: 256,
    maxImagePixels: 4,
    maxImageDimension: 4,
    mediaTypes: ['image/png'],
  }

  validateImage(): Promise<void> {
    return Promise.resolve()
  }

  saveImage(_input: SaveImageAttachment): Promise<ImageAttachmentRef> {
    return Promise.resolve(REF)
  }

  readImage(ref: ImageAttachmentRef): Promise<StoredImageAttachment> {
    return Promise.resolve({ ref, data: new Uint8Array(PNG) })
  }
}

const dirs: string[] = []
let calls = 0

afterEach(() => {
  dirs.length = 0
})

interface SetupOptions {
  attachments?: boolean
  models?: LlmModelInfo[]
  llm?: boolean
}

async function setup(options: SetupOptions = {}) {
  const ctx = new Context()
  await mountAgentLoopTestDependencies(ctx)
  await ctx.plugin(InvariantRegistry, { enabled: true })
  await ctx.plugin(ToolInvariant)
  await ctx.plugin(AgentLoop, { agents: [] })
  if (options.attachments !== false) new RecordingAttachments(ctx)
  if (options.attachments === false) {
    class SilentObservations extends ObservationStore {
      override async commitRgb(_session: never, _input: CommitRgbInput): Promise<RgbCommitted> {
        return { sensorId: 'cam' as never, frameId: 'frame-1' as never, t: 1, ref: REF }
      }

      override async captureRgb(_session: never, _request: CaptureRgbRequest): Promise<RgbCommitted> {
        return { sensorId: 'cam' as never, frameId: 'frame-1' as never, t: 1, ref: REF }
      }

      override readRgb(ref: ImageAttachmentRef): Promise<StoredImageAttachment> {
        return Promise.resolve({ ref, data: new Uint8Array(PNG) })
      }
    }
    await ctx.plugin(SilentObservations)
  } else {
    const dir = await mkdtemp(join(tmpdir(), 'dsh-tool-obs-'))
    dirs.push(dir)
    await writeFile(join(dir, 'a.png'), PNG)
    await writeFile(join(dir, 'b.png'), PNG)
    await ctx.plugin(LocalObservationStore, { fixtureDir: dir })
  }
  await ctx.plugin(ToolObservation)
  if (options.llm !== false) {
    ctx.llm.registerAdapter(['mock'], new CatalogAdapter(options.models ?? [
      { provider: 'mock', id: 'vision', name: 'vision', inputModalities: ['text', 'image'] },
      { provider: 'mock', id: 'text', name: 'text', inputModalities: ['text'] },
    ]))
  }
  const agent = ctx.agentLoop.create(SessionId(`tool-obs-${++calls}`), {
    provider: 'mock',
    model: options.models?.[0]?.id ?? 'vision',
  })
  return { ctx, agent }
}

function execute(ctx: Context, name: string, args: unknown, agent?: { session: unknown; options?: unknown }) {
  return ctx.tools.execute({
    callId: CallId(`obs-${++calls}`),
    name,
    arguments: args,
    signal: new AbortController().signal,
    ...agent === undefined ? {} : { agent: agent as never },
  })
}

describe('inspect_rgb helpers', () => {
  it('rebuilds an image block from a committed value', () => {
    const withScale = inspectRgbValue({
      sensorId: 'wrist-rgb' as never,
      frameId: 'frame-1' as never,
      t: 9,
      ref: { ...REF, originalDimensions: { width: 2, height: 2 } },
    })
    const bare = inspectRgbValue({
      sensorId: 'wrist-rgb' as never,
      frameId: 'frame-1' as never,
      t: 9,
      ref: { attachmentId: REF.attachmentId, mediaType: 'image/png', bytes: 8, width: 1, height: 1 },
    })
    expect(imageRefFromValue(withScale.image)).toMatchObject({
      attachmentId: REF.attachmentId,
      originalDimensions: { width: 2, height: 2 },
    })
    expect(imageRefFromValue(bare.image)).toEqual({
      attachmentId: REF.attachmentId,
      mediaType: 'image/png',
      bytes: 8,
      width: 1,
      height: 1,
    })
    expect(inspectRgbContent(withScale)[1]).toMatchObject({ type: 'image', attachment: { attachmentId: REF.attachmentId } })
  })
})

describe('inspect_rgb', () => {
  it('does not register without attachments', async () => {
    const { ctx } = await setup({ attachments: false })
    expect(ctx.tools.get('inspect_rgb')).toBeUndefined()
  })

  it('commits a fixture frame as an image block without base64 in the log', async () => {
    const { ctx, agent } = await setup()
    const result = await execute(ctx, 'inspect_rgb', {}, agent)
    expect(result.content.some(block => block.type === 'image')).toBe(true)
    const image = result.content.find(block => block.type === 'image')
    expect(image).toMatchObject({ type: 'image', attachment: { attachmentId: REF.attachmentId } })
    expect(JSON.stringify(agent.session.events)).not.toContain(PNG.toString('base64'))
    expect(agent.session.events.some(event => event.type === 'observation/committed')).toBe(true)
    const named = await execute(ctx, 'inspect_rgb', { sensor_id: 'wrist-rgb' }, agent)
    expect(named.content.some(block => block.type === 'image')).toBe(true)
    expect(ctx.tools.get('inspect_rgb')?.presentCall?.({})).toMatchObject({ title: 'Inspect RGB default' })
    expect(ctx.tools.get('inspect_rgb')?.presentCall?.({ sensor_id: 'wrist-rgb' })).toMatchObject({
      title: 'Inspect RGB wrist-rgb',
    })
    expect(ctx.tools.get('inspect_rgb')?.isConcurrencySafe?.({})).toBe(false)
  })

  it('refuses a text-only route and a missing agent', async () => {
    const { ctx, agent } = await setup({ models: [{ provider: 'mock', id: 'text', name: 'text', inputModalities: ['text'] }] })
    const refused = await execute(ctx, 'inspect_rgb', {}, agent)
    expect(refused.isError).toBe(true)
    expect(refused.content[0]).toMatchObject({ text: expect.stringMatching(/does not declare image input/) })
    const vision = await setup()
    const missing = await execute(vision.ctx, 'inspect_rgb', {})
    expect(missing.isError).toBe(true)
    expect(missing.content[0]).toMatchObject({ text: expect.stringMatching(/calling agent session/) })
  })

  it('refuses when the route cannot be resolved', async () => {
    const { ctx, agent } = await setup()
    const result = await execute(ctx, 'inspect_rgb', { sensor_id: 'wrist-rgb' }, {
      session: agent.session,
      options: {},
    })
    expect(result.isError).toBe(true)
    expect(result.content[0]).toMatchObject({ text: expect.stringMatching(/route could not be resolved/) })
  })
})
