/** Package-owned invariant companion for the robot capability definition. */

import type { Context } from '@deepseek-ai/cordis'
import type { InvariantFailure, InvariantInstaller } from '@deepseek-ai/dsh-invariants'
import type { Session, SessionEvent } from '@deepseek-ai/dsh-session'

const PACKAGE_NAME = '@deepseek-ai/dsh-experimental-robot'

const SKILL_TYPES = new Set(['skill/started', 'skill/contact', 'skill/ended'])

/** Cordis companion plugin name. */
export const name = 'robot-invariant'
/** Invariant registry required by the companion. */
export const inject = ['invariants']

/**
 * Reject a skill event that cannot name a semantic grasp.
 * @param event - candidate session event.
 */
function assertSkillEvent(event: SessionEvent): void {
  const data = event.data as { skill?: unknown; target?: unknown; outcome?: unknown; kind?: unknown }
  if (data.skill !== 'grasp') {
    throw new Error(`${event.type} skill must be "grasp"`)
  }
  if (typeof data.target !== 'string' || data.target.trim().length === 0) {
    throw new Error(`${event.type} target must be a non-empty string`)
  }
  if (event.type === 'skill/contact' && data.kind !== 'contact' && data.kind !== 'slip') {
    throw new Error('skill/contact kind must be contact or slip')
  }
  if (event.type === 'skill/ended' && data.outcome !== 'succeeded' && data.outcome !== 'failed' && data.outcome !== 'slip') {
    throw new Error('skill/ended outcome must be succeeded, failed, or slip')
  }
}

/** Validate candidate skill events against required semantic fields. */
const install: InvariantInstaller = Object.assign((ctx: Context, fail: InvariantFailure) => {
  ctx.on('internal/dispatch', (_mode, eventName, args) => {
    if (eventName !== 'session/event') return
    const [, event] = args as [Session, SessionEvent]
    if (!SKILL_TYPES.has(event.type)) return
    try {
      assertSkillEvent(event)
    } catch (error: unknown) {
      /* v8 ignore next -- assertSkillEvent throws Error instances. */
      const message = error instanceof Error ? error.message : String(error)
      fail(`session event ${event.seq} violates the skill stream: ${message}`)
    }
  }, { global: true })
}, { inject: ['sessions'] })

/**
 * Register the robot invariant companion.
 * @param ctx - Cordis context carrying the invariant service.
 * @returns the installed registration's disposer after setup succeeds.
 */
export const apply = (ctx: Context): Promise<() => void> =>
  Promise.resolve(ctx.invariants.register(PACKAGE_NAME, install))
