/**
 * Service Definition for `ctx.robot`. Semantic skills only; high-rate control
 * stays inside the provider.
 * @module @deepseek-ai/dsh-experimental-robot
 */

import { Context, Service } from '@deepseek-ai/cordis'
import type { Session } from '@deepseek-ai/dsh-session'
import { RobotError } from './error.ts'
import type { GraspOutcome, GraspRequest, GraspResult, Proprioception, SkillEvent } from './types.ts'

export type { GraspOutcome, GraspRequest, GraspResult, Proprioception, SkillEvent, SkillEventKind } from './types.ts'
export { RobotError } from './error.ts'
export type { RobotErrorCode } from './error.ts'

declare module '@deepseek-ai/cordis' {
  interface Context {
    robot: RobotRuntime
  }
}

/**
 * Require a non-empty grasp target.
 * @param value - raw target name.
 * @returns the trimmed target.
 */
export function requireTarget(value: string): string {
  const trimmed = value.trim()
  if (trimmed.length === 0) {
    throw new RobotError('grasp target must be a non-empty string', 'ROBOT_INVALID_TARGET')
  }
  return trimmed
}

/** Semantic robot runtime. Implementations hide servo-rate control. */
export abstract class RobotRuntime extends Service {
  constructor(ctx: Context) {
    super(ctx, 'robot')
  }

  /**
   * Read the current joint-space snapshot.
   * @returns proprioception at this instant.
   */
  abstract proprioception(): Promise<Proprioception>

  /**
   * Run one semantic grasp and append skill events after each physical phase.
   * @param session - live session that owns the skill events.
   * @param request - object or affordance to grasp.
   * @param signal - optional cancellation; abort rejects with `ROBOT_ABORTED`.
   * @returns the semantic outcome after the skill ends.
   */
  abstract executeGrasp(session: Session, request: GraspRequest, signal?: AbortSignal): Promise<GraspResult>

  /**
   * Execute provider work while recording the canonical semantic grasp events.
   * @param session - live session that owns the skill events.
   * @param target - validated grasp target.
   * @param execute - provider operation that returns the physical outcome.
   * @returns the outcome and the events appended to the session.
   */
  protected async executeGraspWithEvents(
    session: Session,
    target: string,
    execute: () => Promise<GraspOutcome>,
  ): Promise<GraspResult> {
    const events: SkillEvent[] = [{ kind: 'started', skill: 'grasp', target }]
    session.append('skill/started', { skill: 'grasp', target })
    const outcome = await execute()
    if (outcome === 'succeeded') {
      events.push({ kind: 'contact', skill: 'grasp', target })
      session.append('skill/contact', { skill: 'grasp', target, kind: 'contact' })
    } else if (outcome === 'slip') {
      events.push({ kind: 'slip', skill: 'grasp', target })
      session.append('skill/contact', { skill: 'grasp', target, kind: 'slip' })
    }
    events.push({ kind: 'ended', skill: 'grasp', target, outcome })
    session.append('skill/ended', { skill: 'grasp', target, outcome })
    return { outcome, events }
  }
}

export default RobotRuntime
