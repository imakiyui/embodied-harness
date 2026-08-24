/**
 * Model-facing `locate_object` over `ctx.objectPose`.
 * @module @deepseek-ai/dsh-experimental-tool-object-pose
 */

import type { Context } from '@deepseek-ai/cordis'
import { AttachmentId } from '@deepseek-ai/dsh-attachment'
import type { ImageAttachmentRef, ImageMediaType } from '@deepseek-ai/dsh-attachment'
import { requireObjectName } from '@deepseek-ai/dsh-experimental-object-pose'
import type { ObjectPose } from '@deepseek-ai/dsh-experimental-object-pose'
import { requireSensorId } from '@deepseek-ai/dsh-experimental-observation'
import { defineTool } from '@deepseek-ai/dsh-tools'
import type { GenericCallView } from '@deepseek-ai/dsh-tools'

/** Cordis plugin name. */
export const name = 'tool-object-pose'
/** Services required to register the locate tool. */
export const inject = ['tools']

interface LoaderEntryLike {
  readonly id: string
  readonly options?: { readonly name?: string }
  readonly _initTask?: Promise<void>
  readonly fiber?: { readonly inertia?: Promise<void> }
}

interface LoaderLike {
  entries(): Iterable<LoaderEntryLike>
  locate(fiber: unknown): string | undefined
}

const POSE_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: true,
  properties: {
    x: { type: 'number', required: true },
    y: { type: 'number', required: true },
    z: { type: 'number', required: true },
    qw: { type: 'number', required: true },
    qx: { type: 'number', required: true },
    qy: { type: 'number', required: true },
    qz: { type: 'number', required: true },
  },
} as const

interface LocateObjectToolValue {
  readonly object: string
  readonly pose: ObjectPose
}

/**
 * Rebuild an optional RGB reference from tool arguments.
 * @param rgb - model-supplied attachment metadata.
 * @returns a branded reference, or undefined when omitted.
 */
export function rgbFromArgs(rgb: {
  attachmentId: string
  mediaType: ImageMediaType
  bytes: number
  width: number
  height: number
  name?: string | undefined
} | undefined): ImageAttachmentRef | undefined {
  if (rgb === undefined) return undefined
  return {
    attachmentId: AttachmentId(rgb.attachmentId),
    mediaType: rgb.mediaType,
    bytes: rgb.bytes,
    width: rgb.width,
    height: rgb.height,
    ...rgb.name === undefined ? {} : { name: rgb.name },
  }
}

const PROVIDER_NAMES = new Set([
  '@deepseek-ai/dsh-attachment-local',
  '@deepseek-ai/dsh-experimental-observation-local',
  '@deepseek-ai/dsh-experimental-captwin-bridge',
  '@deepseek-ai/dsh-experimental-observation-captwin',
  '@deepseek-ai/dsh-experimental-object-pose-captwin',
  '@deepseek-ai/dsh-experimental-object-pose-fixture',
])

/** Wait for the mounted pose and observation providers without waiting on the agent runtime. @param ctx - consumer context. */
async function settleLoaderSiblings(ctx: Context): Promise<void> {
  const loader = ctx.get('loader') as LoaderLike | undefined
  if (loader === undefined) return
  const currentId = loader.locate(ctx.fiber)
  const entries = [...loader.entries()]
  const currentIndex = currentId === undefined ? -1 : entries.findIndex(entry => entry.id === currentId)
  if (currentIndex < 0) return
  const tasks = entries.slice(0, currentIndex)
    .filter(entry => PROVIDER_NAMES.has(entry.options?.name ?? ''))
    .map(entry => entry._initTask ?? entry.fiber?.inertia)
    .filter((task): task is Promise<void> => task !== undefined)
  await Promise.allSettled(tasks)
}

/**
 * Register the model-facing locate tool after the pose provider is active.
 * @param ctx - registration scope carrying the injected provider.
 */
function register(ctx: Context): void {
  const observations = ctx.get('observations')
  if (ctx.objectPose.requiresRgb && observations === undefined) {
    throw new Error('cannot register locate_object: the RGB-consuming objectPose provider requires observations')
  }
  ctx.tools.register(defineTool({
    name: 'locate_object',
    description:
      'Locate a named object and return its pose. The same tool works in simulation and on a robot; '
      + 'only the mounted pose provider changes. An RGB-consuming provider captures a durable frame '
      + 'when rgb is omitted, without adding image content to the model request.',
    parameters: {
      object: { type: 'string', required: true, description: 'Object name to locate.' },
      sensor_id: {
        type: 'string',
        description: 'Camera to capture when rgb is omitted. Defaults to the mounted observation source.',
      },
      rgb: {
        type: 'object',
        additionalProperties: false,
        description: 'Optional RGB observation reference from inspect_rgb.',
        properties: {
          attachmentId: { type: 'string', required: true },
          mediaType: { type: 'string', required: true, enum: ['image/png', 'image/jpeg', 'image/webp', 'image/gif'] },
          bytes: { type: 'integer', required: true },
          width: { type: 'integer', required: true },
          height: { type: 'integer', required: true },
          name: { type: 'string' },
        },
      },
    },
    output: {
      schema: {
        type: 'object',
        additionalProperties: false,
        properties: {
          object: { type: 'string', required: true },
          pose: POSE_SCHEMA,
        },
      },
      render: (_args, value) => [{ type: 'text', text: JSON.stringify(value) }],
    },
    isConcurrencySafe: args => args.rgb !== undefined || !ctx.objectPose.requiresRgb,
    async execute(args, exec): Promise<LocateObjectToolValue> {
      let rgb = rgbFromArgs(args.rgb)
      if (rgb === undefined && ctx.objectPose.requiresRgb) {
        const agent = exec.agent
        if (agent === undefined) {
          throw new Error('cannot locate object without rgb: locate_object requires a calling agent session to capture a frame')
        }
        if (observations === undefined) {
          throw new Error('cannot locate object without rgb: the RGB-consuming objectPose provider requires observations')
        }
        const sensorId = requireSensorId(args.sensor_id ?? observations.defaultSensorId)
        rgb = (await observations.captureRgb(agent.session, { sensorId })).ref
      }
      const located = await ctx.objectPose.locate({
        object: requireObjectName(args.object),
        ...rgb === undefined ? {} : { rgb },
      }, exec.signal)
      return { object: located.object, pose: located.pose }
    },
    presentCall(args): GenericCallView {
      return {
        card: 'generic',
        title: `Locate ${args.object}`,
        kind: 'search',
      }
    },
  }))
}

/**
 * Require an object-pose provider at Loader startup and follow its HMR
 * lifetime thereafter.
 * @param ctx - consumer context.
 */
export async function apply(ctx: Context): Promise<void> {
  await settleLoaderSiblings(ctx)
  const objectPose = ctx.get('objectPose')
  if (objectPose === undefined) {
    throw new Error('cannot register locate_object: the objectPose provider is not mounted')
  }
  if (objectPose.requiresRgb && ctx.get('observations') === undefined) {
    throw new Error('cannot register locate_object: the RGB-consuming objectPose provider requires observations')
  }
  ctx.inject(['objectPose'], register)
}
