/**
 * Mock robot provider: configurable internal steps, no servo-rate events.
 * @module @deepseek-ai/dsh-experimental-robot-mock
 */

import { setTimeout as delay } from 'node:timers/promises'
import { Context } from '@deepseek-ai/cordis'
import z from '@deepseek-ai/schemastery'
import { RobotError, RobotRuntime, requireTarget } from '@deepseek-ai/dsh-experimental-robot'
import type { GraspOutcome, GraspRequest, GraspResult, Proprioception } from '@deepseek-ai/dsh-experimental-robot'
import type { Session } from '@deepseek-ai/dsh-session'

/** Mock robot configuration. */
export interface Config {
  /** Joint positions reported by `proprioception`. */
  readonly joints?: number[]
  /** Hidden controller iterations; changing this does not change the tool schema. */
  readonly internalSteps?: number
  /** Delay in milliseconds between hidden iterations. */
  readonly stepDelayMs?: number
  /** Semantic outcome after hidden work. */
  readonly outcome?: GraspOutcome
}

/** Loader schema for the mock robot. */
export const Config: z<Config> = z.object({
  joints: z.array(z.number()).default([0, 0, 0, 0, 0, 0]),
  internalSteps: z.number().step(1).min(1).default(3),
  stepDelayMs: z.number().min(0).default(0),
  outcome: z.union(['succeeded', 'failed', 'slip'] as const).default('succeeded'),
})

/**
 * Validate one positive safe-integer deployment limit.
 * @param name - field name.
 * @param value - candidate.
 * @returns the validated integer.
 */
function positiveLimit(name: string, value: number): number {
  if (!Number.isSafeInteger(value) || value < 1) {
    throw new RobotError(`${name} must be a positive safe integer`, 'ROBOT_INVALID_TARGET')
  }
  return value
}

/** Identify the AbortError emitted by `node:timers/promises` for a cancelled delay. */
function isTimersAbortError(error: unknown): boolean {
  return error instanceof Error && error.name === 'AbortError'
}

/** In-process robot that emits only semantic skill events. */
export default class MockRobot extends RobotRuntime {
  static Config = Config

  private readonly joints: readonly number[]
  private readonly internalSteps: number
  private readonly stepDelayMs: number
  private readonly outcome: GraspOutcome

  constructor(ctx: Context, config: Config = {}) {
    super(ctx)
    this.joints = config.joints ?? [0, 0, 0, 0, 0, 0]
    this.internalSteps = positiveLimit('internalSteps', config.internalSteps ?? 3)
    this.stepDelayMs = config.stepDelayMs ?? 0
    if (this.stepDelayMs < 0 || !Number.isFinite(this.stepDelayMs)) {
      throw new RobotError('stepDelayMs must be a non-negative finite number', 'ROBOT_INVALID_TARGET')
    }
    this.outcome = config.outcome ?? 'succeeded'
  }

  /**
   * Read the configured joint snapshot.
   * @returns proprioception at this instant.
   */
  async proprioception(): Promise<Proprioception> {
    return await Promise.resolve({ joints: [...this.joints], t: Date.now() })
  }

  /**
   * Run hidden iterations, then publish semantic skill events.
   * @param session - live session that owns the skill events.
   * @param request - object or affordance to grasp.
   * @param signal - optional cancellation; cancellation before completion rejects with
   *   `ROBOT_ABORTED`, including a `timers/promises` delay abort.
   * @returns the configured semantic outcome.
   */
  async executeGrasp(session: Session, request: GraspRequest, signal?: AbortSignal): Promise<GraspResult> {
    const target = requireTarget(request.target)
    return this.executeGraspWithEvents(session, target, async () => {
      for (let step = 0; step < this.internalSteps; step += 1) {
        if (signal?.aborted) {
          throw new RobotError('grasp aborted before the skill ended', 'ROBOT_ABORTED')
        }
        if (this.stepDelayMs > 0) {
          try {
            await delay(this.stepDelayMs, undefined, { signal })
          } catch (error: unknown) {
            if (isTimersAbortError(error)) {
              throw new RobotError('grasp aborted before the skill ended', 'ROBOT_ABORTED')
            }
            throw error
          }
        }
      }
      return this.outcome
    })
  }
}
