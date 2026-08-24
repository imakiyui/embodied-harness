/**
 * Service Definition for `ctx.objectPose`. Sim ground truth and RGB estimators
 * implement the same locate contract.
 * @module @deepseek-ai/dsh-experimental-object-pose
 */

import { Context, Service } from '@deepseek-ai/cordis'
import { ObjectPoseError } from './error.ts'
import type { LocateObjectRequest, LocatedObject, ObjectPose } from './types.ts'

export type { LocateObjectRequest, LocatedObject, ObjectPose, ObjectPoseSource } from './types.ts'
export { ObjectPoseError } from './error.ts'
export type { ObjectPoseErrorCode } from './error.ts'

declare module '@deepseek-ai/cordis' {
  interface Context {
    objectPose: ObjectPoseResolver
  }
}

/**
 * Require a non-empty object name.
 * @param value - raw object name.
 * @returns the trimmed name.
 */
export function requireObjectName(value: string): string {
  const trimmed = value.trim()
  if (trimmed.length === 0) {
    throw new ObjectPoseError('object name must be a non-empty string', 'OBJECT_POSE_INVALID_OBJECT')
  }
  return trimmed
}

/**
 * Require a finite pose.
 * @param pose - candidate pose.
 * @returns the same pose after validation.
 */
export function requirePose(pose: ObjectPose): ObjectPose {
  const fields = [pose.x, pose.y, pose.z, pose.qw, pose.qx, pose.qy, pose.qz]
  if (fields.some(value => typeof value !== 'number' || !Number.isFinite(value))) {
    throw new ObjectPoseError('object pose fields must be finite numbers', 'OBJECT_POSE_INVALID_OBJECT')
  }
  return pose
}

/** Object-pose resolver. One provider is mounted per composition. */
export abstract class ObjectPoseResolver extends Service {
  constructor(ctx: Context) {
    super(ctx, 'objectPose')
  }

  /** Whether locating an object requires an RGB attachment. */
  abstract readonly requiresRgb: boolean

  /**
   * Locate one named object.
   * @param request - object name and optional RGB observation.
   * @param signal - optional cancellation for provider work.
   * @returns the pose and whether it came from simulation or an estimator.
   */
  abstract locate(request: LocateObjectRequest, signal?: AbortSignal): Promise<LocatedObject>
}

export default ObjectPoseResolver
