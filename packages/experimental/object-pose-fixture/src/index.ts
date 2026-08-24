/**
 * Fixture object-pose provider for ground-truth and RGB-estimator tests.
 * @module @deepseek-ai/dsh-experimental-object-pose-fixture
 */

import { Context } from '@deepseek-ai/cordis'
import z from '@deepseek-ai/schemastery'
import {
  ObjectPoseError,
  ObjectPoseResolver,
  requireObjectName,
  requirePose,
} from '@deepseek-ai/dsh-experimental-object-pose'
import type { LocateObjectRequest, LocatedObject, ObjectPose, ObjectPoseSource } from '@deepseek-ai/dsh-experimental-object-pose'
import type {} from '@deepseek-ai/dsh-experimental-observation'

const PoseSchema = z.object({
  x: z.number(),
  y: z.number(),
  z: z.number(),
  qw: z.number(),
  qx: z.number(),
  qy: z.number(),
  qz: z.number(),
})

/** Fixture pose catalog configuration. */
export interface Config {
  /** Whether entries represent privileged ground truth or RGB estimates. */
  readonly source: ObjectPoseSource
  /** Object name to fixture pose. Missing names fail loud. */
  readonly objects?: Record<string, ObjectPose>
}

/** Loader schema for the fixture pose catalog. */
export const Config: z<Config> = z.object({
  source: z.union(['sim-gt', 'estimator'] as const).required(),
  objects: z.dict(PoseSchema).default({}),
})

/** Configured fixture lookup used by keyless assembled-application tests. */
export default class FixtureObjectPose extends ObjectPoseResolver {
  static Config = Config

  readonly requiresRgb: boolean

  private readonly objects: Readonly<Record<string, ObjectPose>>
  private readonly source: ObjectPoseSource

  constructor(ctx: Context, config: Config) {
    super(ctx)
    this.source = config.source
    this.requiresRgb = config.source === 'estimator'
    const catalog: Record<string, ObjectPose> = {}
    for (const [name, pose] of Object.entries(config.objects ?? {})) {
      catalog[requireObjectName(name)] = requirePose(pose)
    }
    this.objects = catalog
  }

  /**
   * Return a fixture pose, verifying RGB for estimator entries.
   * @param request - object name and required estimator RGB reference.
   * @param signal - optional cancellation for attachment verification.
   * @returns the configured fixture pose.
   */
  async locate(request: LocateObjectRequest, signal?: AbortSignal): Promise<LocatedObject> {
    const object = requireObjectName(request.object)
    if (this.requiresRgb) {
      if (request.rgb === undefined) {
        throw new ObjectPoseError(`estimator cannot locate "${object}" without an RGB observation`, 'OBJECT_POSE_UNKNOWN')
      }
      const observations = this.ctx.get('observations')
      if (observations === undefined) throw new Error('estimator object-pose fixture requires an observations provider')
      await observations.readRgb(request.rgb, signal)
    }
    const pose = this.objects[object]
    if (pose === undefined) {
      throw new ObjectPoseError(`fixture has no ${this.source} pose for "${object}"`, 'OBJECT_POSE_UNKNOWN')
    }
    return { object, pose, source: this.source }
  }
}
