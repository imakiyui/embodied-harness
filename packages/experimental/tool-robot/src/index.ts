/**
 * Model-facing `execute_grasp` and `get_proprioception` over `ctx.robot`.
 * @module @deepseek-ai/dsh-experimental-tool-robot
 */

import type { Context } from '@deepseek-ai/cordis'
import { requireTarget } from '@deepseek-ai/dsh-experimental-robot'
import type { GraspOutcome, SkillEvent } from '@deepseek-ai/dsh-experimental-robot'
import { defineTool } from '@deepseek-ai/dsh-tools'
import type { GenericCallView } from '@deepseek-ai/dsh-tools'

/** Cordis plugin name. */
export const name = 'tool-robot'
/** Services required to register the robot tools. */
export const inject = ['tools', 'robot']

const EVENT_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  properties: {
    kind: { type: 'string', required: true, enum: ['started', 'contact', 'slip', 'ended'] },
    skill: { type: 'string', required: true, enum: ['grasp'] },
    target: { type: 'string', required: true },
    outcome: { type: 'string', enum: ['succeeded', 'failed', 'slip'] },
  },
} as const

/** Structured `execute_grasp` outcome. */
export interface ExecuteGraspValue {
  outcome: GraspOutcome
  events: SkillEvent[]
}

/**
 * Register the robot tools.
 * @param ctx - registration scope.
 */
export function apply(ctx: Context): void {
  ctx.tools.register(defineTool({
    name: 'execute_grasp',
    description:
      'Run one semantic grasp on the mounted robot. The tool returns started/contact/slip/ended events only; '
      + 'it does not expose controller frequency or joint trajectories.',
    parameters: {
      target: { type: 'string', required: true, description: 'Object or affordance to grasp.' },
    },
    output: {
      schema: {
        type: 'object',
        additionalProperties: false,
        properties: {
          outcome: { type: 'string', required: true, enum: ['succeeded', 'failed', 'slip'] },
          events: { type: 'array', required: true, items: EVENT_SCHEMA },
        },
      },
      render: (_args, value) => [{ type: 'text', text: JSON.stringify(value) }],
    },
    isConcurrencySafe: () => false,
    async execute(args, exec) {
      const agent = exec.agent
      if (agent === undefined) {
        throw new Error('cannot execute grasp: execute_grasp requires a calling agent session')
      }
      const result = await ctx.robot.executeGrasp(agent.session, { target: requireTarget(args.target) }, exec.signal)
      return { outcome: result.outcome, events: [...result.events] }
    },
    presentCall(args): GenericCallView {
      return {
        card: 'generic',
        title: `Grasp ${args.target}`,
        kind: 'execute',
      }
    },
  }))

  ctx.tools.register(defineTool({
    name: 'get_proprioception',
    description: 'Read the current joint-space snapshot from the mounted robot.',
    parameters: {},
    output: {
      schema: {
        type: 'object',
        additionalProperties: false,
        properties: {
          joints: { type: 'array', required: true, items: { type: 'number' } },
          t: { type: 'number', required: true },
        },
      },
      render: (_args, value) => [{ type: 'text', text: JSON.stringify(value) }],
    },
    isConcurrencySafe: () => true,
    async execute() {
      const snapshot = await ctx.robot.proprioception()
      return { joints: [...snapshot.joints], t: snapshot.t }
    },
    presentCall(): GenericCallView {
      return {
        card: 'generic',
        title: 'Read proprioception',
        kind: 'read',
      }
    },
  }))
}
