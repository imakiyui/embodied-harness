/**
 * Model-facing `inspect_rgb` over `ctx.observations`.
 * @module @deepseek-ai/dsh-experimental-tool-observation
 */

import type { Context } from '@deepseek-ai/cordis'
import { AttachmentId } from '@deepseek-ai/dsh-attachment'
import type { ImageAttachmentRef, ImageMediaType } from '@deepseek-ai/dsh-attachment'
import { requireSensorId } from '@deepseek-ai/dsh-experimental-observation'
import type { RgbCommitted } from '@deepseek-ai/dsh-experimental-observation'
import type { ContentBlock } from '@deepseek-ai/dsh-llm'
import { defineTool } from '@deepseek-ai/dsh-tools'
import type { GenericCallView, ToolExecution } from '@deepseek-ai/dsh-tools'

/** Cordis plugin name. */
export const name = 'tool-observation'
/** Services required to register the capture tool. */
export const inject = ['tools', 'observations']

const IMAGE_VALUE_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: true,
  properties: {
    attachmentId: { type: 'string', required: true },
    mediaType: { type: 'string', enum: ['image/png', 'image/jpeg', 'image/webp', 'image/gif'], required: true },
    bytes: { type: 'integer', required: true },
    width: { type: 'integer', required: true },
    height: { type: 'integer', required: true },
    name: { type: 'string' },
    originalDimensions: {
      type: 'object',
      additionalProperties: false,
      properties: {
        width: { type: 'integer', required: true },
        height: { type: 'integer', required: true },
      },
    },
  },
} as const

/** Structured `inspect_rgb` outcome. */
export interface InspectRgbValue {
  sensorId: string
  frameId: string
  t: number
  image: {
    attachmentId: string
    mediaType: ImageMediaType
    bytes: number
    width: number
    height: number
    name?: string
    originalDimensions?: { width: number; height: number }
  }
}

/**
 * Enforce the strict image-capability gate for the calling route.
 * @param ctx - plugin context used to resolve `llm`.
 * @param exec - tool execution supplying the calling agent.
 */
export async function assertImageCapableRoute(ctx: Context, exec: ToolExecution): Promise<void> {
  const routed = exec.agent?.session.requestHeader()?.config
  const provider = routed?.provider ?? exec.agent?.options.provider
  const model = routed?.model ?? exec.agent?.options.model
  const llm = ctx.get('llm')
  if (provider === undefined || model === undefined || llm === undefined) {
    throw new Error('cannot inspect RGB: the current model route could not be resolved')
  }
  const active = await llm.resolveModelInfo(provider, model, exec.signal)
  if (active.inputModalities === undefined || !active.inputModalities.includes('image')) {
    throw new Error(`cannot inspect RGB: model "${model}" does not declare image input; switch to an image-capable model or use a vision sidecar`)
  }
}

/**
 * Re-brand tool output metadata into an `ImageBlock` reference.
 * @param image - image metadata from the tool value.
 * @returns the branded attachment reference.
 */
export function imageRefFromValue(image: InspectRgbValue['image']): ImageAttachmentRef {
  return {
    attachmentId: AttachmentId(image.attachmentId),
    mediaType: image.mediaType,
    bytes: image.bytes,
    width: image.width,
    height: image.height,
    ...image.name === undefined ? {} : { name: image.name },
    ...image.originalDimensions === undefined ? {} : {
      originalDimensions: { ...image.originalDimensions },
    },
  }
}

/**
 * Project one capture into model-facing text plus an image block.
 * @param value - capture outcome.
 * @returns the two content blocks used by native dispatch.
 */
export function inspectRgbContent(value: InspectRgbValue): ContentBlock[] {
  return [
    {
      type: 'text',
      text: `captured ${value.sensorId} frame ${value.frameId} (${value.image.mediaType}, ${value.image.width}x${value.image.height})`,
    },
    { type: 'image', attachment: imageRefFromValue(value.image) },
  ]
}

/**
 * Copy a committed observation into the tool value schema.
 * @param committed - store result after persist-before-event.
 * @returns the model-facing structured value.
 */
export function inspectRgbValue(committed: RgbCommitted): InspectRgbValue {
  return {
    sensorId: committed.sensorId,
    frameId: committed.frameId,
    t: committed.t,
    image: {
      attachmentId: committed.ref.attachmentId,
      mediaType: committed.ref.mediaType,
      bytes: committed.ref.bytes,
      width: committed.ref.width,
      height: committed.ref.height,
      ...committed.ref.name === undefined ? {} : { name: committed.ref.name },
      ...committed.ref.originalDimensions === undefined ? {} : {
        originalDimensions: { ...committed.ref.originalDimensions },
      },
    },
  }
}

/**
 * Register `inspect_rgb` while `ctx.attachments` is mounted.
 * @param ctx - registration scope.
 */
export function apply(ctx: Context): void {
  ctx.inject(['attachments'], (inner) => {
    inner.tools.register(defineTool({
      name: 'inspect_rgb',
      description:
        'Capture one RGB frame from the mounted camera source, persist it as a durable attachment, '
        + 'and return the image itself. Use this instead of inventing pixel buffers. '
        + 'Requires the current model to accept image input.',
      parameters: {
        sensor_id: { type: 'string', description: 'Camera identity. Defaults to the mounted source default.' },
      },
      output: {
        schema: {
          type: 'object',
          additionalProperties: false,
          properties: {
            sensorId: { type: 'string', required: true },
            frameId: { type: 'string', required: true },
            t: { type: 'number', required: true },
            image: IMAGE_VALUE_SCHEMA,
          },
        },
        render: (_args, value) => inspectRgbContent(value),
      },
      isConcurrencySafe: () => false,
      async execute(args, exec) {
        const agent = exec.agent
        if (agent === undefined) {
          throw new Error('cannot inspect RGB: inspect_rgb requires a calling agent session')
        }
        await assertImageCapableRoute(inner, exec)
        const sensorId = requireSensorId(args.sensor_id ?? inner.observations.defaultSensorId)
        const committed = await inner.observations.captureRgb(agent.session, { sensorId })
        return inspectRgbValue(committed)
      },
      presentCall(args): GenericCallView {
        return {
          card: 'generic',
          title: `Inspect RGB ${args.sensor_id ?? 'default'}`,
          kind: 'read',
        }
      },
    }))
  })
}
