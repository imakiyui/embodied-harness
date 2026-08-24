/** Captwin semantic robot provider. @module @deepseek-ai/dsh-experimental-robot-captwin */

import type {} from '@deepseek-ai/dsh-experimental-captwin-bridge'
import { RobotRuntime, requireTarget } from '@deepseek-ai/dsh-experimental-robot'
import type { GraspRequest, GraspResult, Proprioception } from '@deepseek-ai/dsh-experimental-robot'
import type { Session } from '@deepseek-ai/dsh-session'

/** Robot runtime that keeps Captwin trajectories behind semantic operations. */
export default class CaptwinRobot extends RobotRuntime {
  static inject = ['captwin']

  /**
   * Read current joint positions through the bridge.
   * @returns the current joint-space sample.
   */
  async proprioception(): Promise<Proprioception> {
    return await this.ctx.captwin.proprioception()
  }

  /**
   * Run one Captwin grasp and append only semantic skill events.
   * @param session - live session that owns the skill events.
   * @param request - object or affordance to grasp.
   * @param signal - optional operation cancellation.
   * @returns the semantic outcome after Captwin finishes the trajectory.
   */
  async executeGrasp(session: Session, request: GraspRequest, signal?: AbortSignal): Promise<GraspResult> {
    const target = requireTarget(request.target)
    return this.executeGraspWithEvents(session, target, async () => {
      const result = await this.ctx.captwin.grasp(target, signal)
      return result.outcome
    })
  }
}
