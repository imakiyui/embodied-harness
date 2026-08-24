/** Privileged Captwin object-pose provider. @module @deepseek-ai/dsh-experimental-object-pose-captwin */

import type {} from '@deepseek-ai/dsh-experimental-captwin-bridge'
import {
  ObjectPoseError,
  ObjectPoseResolver,
  requireObjectName,
  requirePose,
} from '@deepseek-ai/dsh-experimental-object-pose'
import type { LocateObjectRequest, LocatedObject } from '@deepseek-ai/dsh-experimental-object-pose'

/** Captwin ground-truth pose lookup that ignores RGB. */
export default class CaptwinObjectPose extends ObjectPoseResolver {
  static inject = ['captwin']

  readonly requiresRgb = false

  /**
   * Return Captwin's privileged pose for one object.
   * @param request - object name; `rgb` is ignored.
   * @param signal - optional cancellation for the sidecar lookup.
   * @returns the ground-truth pose.
   */
  async locate(request: LocateObjectRequest, signal?: AbortSignal): Promise<LocatedObject> {
    const object = requireObjectName(request.object)
    const located = await this.ctx.captwin.locateObject(object, signal)
    if ('unknown' in located) {
      throw new ObjectPoseError(`Captwin has no ground-truth pose for ${JSON.stringify(object)}`, 'OBJECT_POSE_UNKNOWN')
    }
    return {
      object,
      pose: requirePose({
        x: located.x,
        y: located.y,
        z: located.z,
        qw: located.qw,
        qx: located.qx,
        qy: located.qy,
        qz: located.qz,
      }),
      source: 'sim-gt',
    }
  }
}
